# -*- coding: utf-8 -*-
"""Standalone Vietnamese & Bilingual TTS (VieNeu-TTS v3 Turbo 48kHz default / Edge-TTS / Fake)
+ Acoustic Consistency Quality Guard + Transparent Mastering + Procedural SFX + BGM/Silence Drop mixer.

Key VieNeu v3 Turbo engineering (aligned with editVideoTool production tuning):
  1. Native bilingual <en>...</en> & emotion cue preservation (never forces English words into Vietnamese syllables).
  2. Tight, consistent sampling (temperature=0.62, top_k=15, top_p=0.86, repetition_penalty=1.15) to prevent
     random 3-4 semitone pitch jumps and vocal register swings across scenes.
  3. Acoustic Consistency Guard: fast (~25ms) F0 pitch, speaking rate (syl/s), spectral centroid, and
     trailing-babble check against a running EMA narrator anchor profile with automatic retry.
  4. Native 48kHz audio pipeline, natural vocal tail preservation (-48 dB trim + cosine ramp),
     per-scene active-speech RMS leveling, and transparent EQ + linear peak-safe mastering
     (zero double-tanh distortion, zero single-pass loudnorm pumping).
"""
from __future__ import annotations

import asyncio
import difflib
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import tempfile
import unicodedata
from math import gcd
from pathlib import Path
from typing import Any

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, resample_poly, sosfilt

from _common import NHAC_DIR, PHAT_AM_PATH, log

# Native VieNeu-TTS v3 Turbo & YouTube/broadcast standard audio sample rate
SR = 48000
FF = os.environ.get("FFMPEG", "ffmpeg")

# Tight VieNeu v3 Turbo consistency sweet spot (prevents random pitch/timbre drift)
DEFAULT_TEMPERATURE = 0.62
DEFAULT_TOP_K = 15
DEFAULT_TOP_P = 0.86
DEFAULT_REPETITION_PENALTY = 1.15
DEFAULT_MAX_CHARS = 265

# Transparent mastering presets applied cleanly to the voiceover bus (no dynamic loudnorm pumping)
MASTERING_EQ_FILTERS: dict[str, tuple[str, float]] = {
    # (ffmpeg_af_chain, target_active_rms_dbfs)
    "natural": ("highpass=f=65", -18.0),
    "storytelling": (
        "highpass=f=70,"
        "equalizer=f=180:t=q:w=1.0:g=1.0,"
        "equalizer=f=7500:t=q:w=1.8:g=-1.2",
        -17.8,
    ),
    "short_punchy": (
        "highpass=f=85,"
        "equalizer=f=200:t=q:w=1.0:g=1.0,"
        "equalizer=f=3500:t=q:w=1.6:g=0.9,"
        "equalizer=f=7200:t=q:w=2.0:g=-1.5,"
        "acompressor=threshold=-15dB:ratio=1.8:attack=20:release=180:makeup=0.8",
        -16.5,
    ),
    "raw": ("highpass=f=55", -18.0),
    "none": ("", 0.0),
}

GIONG_NAM = [
    "Hải Đăng", "Thiện Minh", "Quốc Tuấn", "Phạm Tuyên", "Xuân Vĩnh",
    "Thanh Bình", "Minh Đức", "Thiền Tâm Đức", "Adam bựa",
    "Quang Sơn", "Thái Sơn", "Minh Triết", "Đức Trí", "Adam",
]
GIONG_NU = [
    "Ngọc Huyền", "Đoan Trang", "Trúc Ly", "Ngọc Linh", "Quỳnh Anh", "Mai Anh",
    "Thùy Dung", "Ngọc Trân", "Thục Đoan", "Mỹ Duyên", "Kim Thanh",
]
# Legacy VieNeu 3.6 preset names mapped to closest VieNeu 3.8.7 equivalents
LEGACY_VOICE_ALIASES = {
    "Minh Quân": "Thiện Minh",
    "Mạnh Dũng": "Hải Đăng",
    "Anh Khôi": "Quốc Tuấn",
}
_SO = {
    "một": "1", "hai": "2", "ba": "3", "bốn": "4", "năm": "5",
    "sáu": "6", "bảy": "7", "tám": "8", "chín": "9", "mười": "10",
}

# Tags protected during normalization & lexicon substitution
_PROTECTED_TAG_RE = re.compile(
    r"(<en>.*?</en>|\[(?:cười|cuoi|chuckle|thở dài|tho dai|sigh|hắng giọng|hang giong|clear throat)\]|<\|emotion_\d+\|>)",
    re.IGNORECASE | re.DOTALL,
)
_NATIVE_CUE_RE = re.compile(
    r"\[(?:cười|cuoi|chuckle|thở dài|tho dai|sigh|hắng giọng|hang giong|clear throat)\]|<\|emotion_\d+\|>",
    re.IGNORECASE,
)
_EN_TAG_RE = re.compile(r"</?en>", re.IGNORECASE)
_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")


# ---------------- Bilingual Pronunciation Map & Normalizer ----------------

def load_phat_am(
    extra_path: str | Path | None = None,
) -> tuple[re.Pattern | None, dict[str, str], re.Pattern | None, dict[str, str], list[tuple[re.Pattern, str]]]:
    """Load pronunciation map: returns (rx_cs, mp_cs, rx_ci, mp_ci, regex_rules)."""
    mp_cs: dict[str, str] = {}
    mp_ci: dict[str, str] = {}
    regex_rules: list[tuple[re.Pattern, str]] = []

    def _merge(fp: Path) -> None:
        if not fp.is_file():
            return
        try:
            data = json.loads(fp.read_text(encoding="utf-8"))
        except Exception:
            return
        if not isinstance(data, dict):
            return
        # Support both our schema (_case_sensitive / _regex / top-level) and editVideoTool schema (replacements / regexReplacements)
        cs_block = data.get("_case_sensitive")
        if isinstance(cs_block, dict):
            for k, v in cs_block.items():
                if isinstance(k, str) and isinstance(v, str) and k.strip() and v.strip():
                    mp_cs[k.strip()] = v.strip()

        repl_block = data.get("replacements")
        if isinstance(repl_block, dict):
            for k, v in repl_block.items():
                if isinstance(k, str) and isinstance(v, str) and k.strip() and v.strip():
                    ks = k.strip()
                    if ks.isupper() and len(ks) <= 4:
                        mp_cs[ks] = v.strip()
                    else:
                        mp_ci[ks.lower()] = v.strip()

        for rx_key in ("_regex", "regexReplacements"):
            rx_list = data.get(rx_key)
            if isinstance(rx_list, list):
                for item in rx_list:
                    if not isinstance(item, dict) or not item.get("pattern"):
                        continue
                    flags = re.IGNORECASE if "i" in str(item.get("flags", "")).lower() else 0
                    try:
                        regex_rules.append((re.compile(str(item["pattern"]), flags), str(item.get("replacement", ""))))
                    except re.error:
                        continue

        for k, v in data.items():
            if k.startswith("_") or k in ("description", "rules", "replacements", "regexReplacements"):
                continue
            if isinstance(k, str) and isinstance(v, str) and k.strip() and v.strip():
                mp_ci[k.strip().lower()] = v.strip()

    _merge(PHAT_AM_PATH)
    if extra_path:
        _merge(Path(extra_path))

    bd_l = r"(?<![\w\u00C0-\u1EF9])"
    bd_r = r"(?![\w\u00C0-\u1EF9])"
    rx_cs = (
        re.compile(bd_l + "(" + "|".join(re.escape(k) for k in sorted(mp_cs, key=len, reverse=True)) + ")" + bd_r)
        if mp_cs else None
    )
    rx_ci = (
        re.compile(bd_l + "(" + "|".join(re.escape(k) for k in sorted(mp_ci, key=len, reverse=True)) + ")" + bd_r, re.I)
        if mp_ci else None
    )
    return rx_cs, mp_cs, rx_ci, mp_ci, regex_rules


def _protect_tags(text: str) -> tuple[str, list[str]]:
    tokens: list[str] = []

    def _repl(match: re.Match) -> str:
        idx = len(tokens)
        tokens.append(match.group(0))
        return f"\uE000TAG{idx}\uE001"

    return _PROTECTED_TAG_RE.sub(_repl, text), tokens


def _restore_tags(text: str, tokens: list[str]) -> str:
    for idx, tok in enumerate(tokens):
        text = text.replace(f"\uE000TAG{idx}\uE001", tok)
    return text


def strip_tts_tags(text: str) -> str:
    """Strip <en>...</en> and inline emotion cues for clean display / Edge-TTS / Whisper comparison."""
    s = _EN_TAG_RE.sub("", str(text or ""))
    s = _NATIVE_CUE_RE.sub("", s)
    return re.sub(r"\s+", " ", s).strip()


def clean_text_for_tts(
    text: str,
    phat_am_tuple=None,
    keep_en_tags: bool = True,
) -> str:
    """Normalize Vietnamese + bilingual English text while preserving <en>...</en> and emotion cues."""
    t = str(text or "").replace("\u00A0", " ")
    t, saved = _protect_tags(t)

    if phat_am_tuple:
        if len(phat_am_tuple) == 5:
            rx_cs, mp_cs, rx_ci, mp_ci, regex_rules = phat_am_tuple
        else:
            rx_cs, mp_cs, rx_ci, mp_ci = phat_am_tuple
            regex_rules = []

        # 1. Regex rules (24h -> 24 giờ, 5x -> gấp 5 lần, 10k -> 10 nghìn, 5tr -> 5 triệu)
        for pat, repl in regex_rules:
            t = pat.sub(repl, t)

        # 2. Longest multi-word case-insensitive phrases first (e.g. "The Diary Of A CEO")
        if rx_ci:
            multi_ci = {k: v for k, v in mp_ci.items() if " " in k}
            if multi_ci:
                bd_l = r"(?<![\w\u00C0-\u1EF9])"
                bd_r = r"(?![\w\u00C0-\u1EF9])"
                rx_multi = re.compile(
                    bd_l + "(" + "|".join(re.escape(k) for k in sorted(multi_ci, key=len, reverse=True)) + ")" + bd_r,
                    re.I,
                )
                t = rx_multi.sub(lambda m: multi_ci.get(m.group(1).lower(), m.group(1)), t)
                # Re-protect any <en>...</en> spans just inserted so inner acronyms aren't double-wrapped
                t = _restore_tags(t, saved)
                t, saved = _protect_tags(t)

        # 3. Exact-case acronyms (AI, CEO, UFO, UAP, DNA, IQ, EQ, ...)
        if rx_cs:
            t = rx_cs.sub(lambda m: mp_cs.get(m.group(1), m.group(1)), t)
            t = _restore_tags(t, saved)
            t, saved = _protect_tags(t)

        # 4. Single-word case-insensitive entries (YouTube, TikTok, SpaceX, chip, ...)
        if rx_ci:
            t = rx_ci.sub(lambda m: mp_ci.get(m.group(1).lower(), m.group(1)), t)
            t = _restore_tags(t, saved)
            t, saved = _protect_tags(t)

    # Number / punctuation normalization (safe around protected placeholders)
    t = re.sub(r"(\d)\.(\d{3})(?!\d)", r"\1\2", t)
    t = re.sub(r"(\d)\.(\d{3})(?!\d)", r"\1\2", t)
    t = re.sub(r"(\d)\s*%", r"\1 phần trăm", t)
    t = re.sub(r"(\d)\s*[–-]\s*(\d)", r"\1 đến \2", t)
    t = t.replace("…", ", ").replace("...", ", ")
    t = re.sub(r"\s*[–—]\s*", ", ", t)
    t = t.replace("&", " và ")
    t = re.sub(r'["“”\[\]{}<>#|_~^@*()==]', " ", t)
    t = _restore_tags(t, saved)
    t = re.sub(r"\s*,\s*([.!?])", r"\1", t)
    t = re.sub(r"(\s*,\s*){2,}", ", ", t)
    t = re.sub(r"\s+", " ", t).strip(" ,")
    if not keep_en_tags:
        t = strip_tts_tags(t)
    return t


def find_foreign_words(text: str, phat_am_tuple=None) -> list[str]:
    """Flag ONLY unmapped ALL-CAPS acronyms (e.g. NSA, HDMI) or CamelCase tokens (e.g. iPhone, FastAPI)
    that sea-g2p might misread inside Vietnamese sentences.
    Normal English words (Michio Kaku, Albert Einstein, telomere, Big Bang, robot) are spoken natively
    by VieNeu v3 Turbo's bilingual sea-g2p and are NOT flagged."""
    cleaned = clean_text_for_tts(text, phat_am_tuple, keep_en_tags=True)
    # Remove spans already explicitly wrapped in <en>...</en> or emotion tags
    without_en = _PROTECTED_TAG_RE.sub(" ", cleaned)
    flagged: list[str] = []
    seen: set[str] = set()
    for raw_tok in re.findall(r"[A-Za-zÀ-ỹ0-9]+", without_en):
        if raw_tok in seen or not raw_tok.isascii():
            continue
        # 1. Unmapped ALL-CAPS acronym (2-6 uppercase letters, optionally with digits like B2B / H2O)
        if len(raw_tok) >= 2 and raw_tok.isupper() and any(ch.isalpha() for ch in raw_tok):
            flagged.append(raw_tok)
            seen.add(raw_tok)
            continue
        # 2. CamelCase brand/tech token with internal uppercase letter (e.g. iPhone, ChatGPT, SpaceX)
        if len(raw_tok) >= 3 and any(ch.islower() for ch in raw_tok) and any(ch.isupper() for ch in raw_tok[1:]):
            flagged.append(raw_tok)
            seen.add(raw_tok)
    return flagged


def _tron(s: str) -> str:
    s = unicodedata.normalize("NFC", s.lower())
    s = re.sub(r"[^\w\s]", " ", s)
    return " ".join(s.split())


def _so_chu(s: str) -> str:
    return " ".join(_SO.get(w, w) for w in s.split())


def resolve_vieneu_voice(tts, wanted: str) -> str:
    """Resolve voice name (all 25 VieNeu 3.8.7 presets supported; legacy aliases auto-mapped)."""
    wanted = (wanted or "").strip()
    if not wanted or wanted.lower() in ("default", "auto"):
        wanted = "Hải Đăng"
    for old_name, new_name in LEGACY_VOICE_ALIASES.items():
        if wanted.lower() == old_name.lower():
            wanted = new_name
            break

    items = list(tts.list_preset_voices())
    pairs = []
    for it in items:
        if isinstance(it, (list, tuple)) and len(it) >= 2:
            pairs.append((str(it[0]), str(it[1])))
        else:
            pairs.append((str(it), str(it)))
    ids = [vid for _, vid in pairs]
    if wanted in ids:
        return wanted
    for label, vid in pairs:
        if wanted == label or wanted.lower() == vid.lower():
            return vid
    found = [vid for vid in ids if vid and vid.lower() in wanted.lower()]
    if found:
        return max(found, key=len)
    for label, vid in pairs:
        if label and (wanted.lower() in label.lower() or label.lower() in wanted.lower()):
            return vid
    return next((vid for _, vid in pairs if "hải đăng" in vid.lower() or "thiện minh" in vid.lower()), ids[0])


def map_edge_voice(voice_name: str) -> str:
    v = (voice_name or "").strip()
    if not v:
        return "vi-VN-NamMinhNeural"
    if "Neural" in v or v.startswith("vi-VN-"):
        return v
    low = v.lower()
    if any(f.lower() in low for f in GIONG_NU) or any(w in low for w in ("nu", "nữ", "hoaimy", "female")):
        return "vi-VN-HoaiMyNeural"
    return "vi-VN-NamMinhNeural"


# ---------------- Acoustic Profile, Tail Preservation & Quality Guard ----------------

def _resample(x: np.ndarray, orig_sr: int, target_sr: int = SR) -> np.ndarray:
    x = np.asarray(x, dtype=np.float32).reshape(-1)
    if orig_sr == target_sr or x.size == 0:
        return x
    try:
        import soxr
        return soxr.resample(x, orig_sr, target_sr).astype(np.float32)
    except Exception:
        k = gcd(orig_sr, target_sr)
        return resample_poly(x, target_sr // k, orig_sr // k).astype(np.float32)


def _read_wav_float(wav_path: str | Path) -> tuple[np.ndarray, int]:
    try:
        import soundfile as sf
        data, sr = sf.read(str(wav_path), dtype="float32", always_2d=False)
        if getattr(data, "ndim", 1) > 1:
            data = data.mean(axis=1)
        return np.asarray(data, dtype=np.float32), int(sr)
    except Exception:
        r, x = wavfile.read(str(wav_path))
        scale = 32768.0 if x.dtype == np.int16 else 2147483648.0 if x.dtype == np.int32 else 1.0
        x = x.astype(np.float32) / scale
        if x.ndim > 1:
            x = x.mean(1)
        return x, int(r)


def _write_wav_pcm16(wav_path: str | Path, wav: np.ndarray, sr: int = SR) -> None:
    arr = np.clip(np.asarray(wav, dtype=np.float32).reshape(-1), -0.999, 0.999)
    try:
        import soundfile as sf
        sf.write(str(wav_path), arr, sr, subtype="PCM_16")
    except Exception:
        wavfile.write(str(wav_path), sr, np.clip(arr * 32767.0, -32767, 32767).astype(np.int16))


def co_tieng(wav_path: str | Path) -> bool:
    try:
        x, r = _read_wav_float(wav_path)
        return len(x) > r * 0.12 and float(np.abs(x).max()) > 0.002
    except Exception:
        return False


def count_vietnamese_syllables(text: str) -> int:
    clean = strip_tts_tags(text)
    words = re.findall(r"[A-Za-zÀ-ỹ0-9]+", clean)
    total = 0
    for w in words:
        if w.isascii() and len(w) > 4:
            vowels = re.findall(r"[aeiouy]+", w.lower())
            total += max(1, len(vowels))
        else:
            total += 1
    return max(1, total)


def measure_edge_silence(wav: np.ndarray, sr: int = SR, thresh_db: float = -46.0) -> tuple[int, int]:
    """Measure (lead_samples, tail_samples) of silence below thresh_db."""
    wav = np.asarray(wav, dtype=np.float32).reshape(-1)
    n_samp = int(wav.size)
    win = max(1, int(0.01 * sr))
    n_win = n_samp // win
    if n_win == 0:
        return n_samp, 0
    env = np.abs(wav[: n_win * win]).reshape(n_win, win).mean(axis=1)
    above = np.flatnonzero(env > 10.0 ** (thresh_db / 20.0))
    if not above.size:
        return n_samp, 0
    lead = int(above[0]) * win
    tail = n_samp - (int(above[-1]) + 1) * win
    return lead, tail


def trim_excess_dead_air(
    wav: np.ndarray,
    sr: int = SR,
    thresh_db: float = -48.0,
    max_lead_s: float = 0.04,
    max_tail_s: float = 0.10,
    fade_s: float = 0.010,
) -> np.ndarray:
    """Preserve 100% of natural vocal attack and decay tails; only trim dead silence below -48 dB."""
    wav = np.asarray(wav, dtype=np.float32).reshape(-1)
    if wav.size == 0:
        return wav
    lead, tail = measure_edge_silence(wav, sr=sr, thresh_db=thresh_db)
    if lead == wav.size:
        return wav
    max_lead = int(max_lead_s * sr)
    max_tail = int(max_tail_s * sr)
    start = max(0, lead - max_lead) if lead > max_lead else 0
    end = wav.size - (tail - max_tail) if tail > max_tail else wav.size
    if end <= start:
        return wav
    out = np.array(wav[start:end], dtype=np.float32, copy=True)
    n_fade = min(int(fade_s * sr), out.size // 6)
    if n_fade > 0:
        ramp = (0.5 - 0.5 * np.cos(np.linspace(0.0, np.pi, n_fade))).astype(np.float32)
        out[:n_fade] *= ramp
        out[-n_fade:] *= ramp[::-1]
    return out


def measure_active_speech_rms(wav: np.ndarray, sr: int = SR, floor_linear: float = 0.012) -> float:
    """Measure RMS strictly on active voiced speech frames (> -38 dBFS)."""
    wav = np.asarray(wav, dtype=np.float32).reshape(-1)
    if wav.size == 0:
        return 0.0
    win = max(1, int(0.02 * sr))
    n_win = wav.size // win
    if n_win > 0:
        frames = wav[: n_win * win].reshape(n_win, win)
        f_rms = np.sqrt(np.mean(frames ** 2, axis=1))
        active = f_rms[f_rms > floor_linear]
        if active.size >= 3:
            return float(np.sqrt(np.mean(active ** 2)))
    return float(np.sqrt(np.mean(wav ** 2)))


def measure_acoustic_profile(wav: np.ndarray, sr: int = SR) -> dict[str, float] | None:
    """Fast (~25ms) extraction of vocal signature: median F0 pitch, active RMS, spectral centroid, duration."""
    wav = np.asarray(wav, dtype=np.float32).reshape(-1)
    if wav.size < int(0.18 * sr):
        return None
    active_rms = measure_active_speech_rms(wav, sr=sr)
    if active_rms < 1e-5:
        return None
    active_rms_db = 20.0 * math.log10(max(1e-7, active_rms))
    lead, tail = measure_edge_silence(wav, sr=sr, thresh_db=-42.0)
    active_dur = max(0.15, (wav.size - lead - tail) / float(sr))

    f0_med = 0.0
    cent_med = 0.0
    try:
        import librosa
        decim = max(1, int(round(sr / 16000.0)))
        y16 = wav[::decim]
        sr16 = sr // decim
        if y16.size >= 1024:
            e16 = librosa.feature.rms(y=y16, frame_length=1024, hop_length=256)[0]
            f0 = librosa.yin(y16, fmin=65, fmax=380, sr=sr16, frame_length=1024, hop_length=256)
            m = min(len(f0), len(e16))
            if m > 0:
                e_thr = max(0.012, float(np.percentile(e16[:m], 35)))
                voiced_mask = e16[:m] > e_thr
                voiced_f0 = f0[:m][voiced_mask]
                voiced_f0 = voiced_f0[(voiced_f0 > 70.0) & (voiced_f0 < 360.0)]
                if voiced_f0.size >= 4:
                    f0_med = float(np.median(voiced_f0))
                cent = librosa.feature.spectral_centroid(y=y16, sr=sr16, n_fft=1024, hop_length=256)[0]
                m2 = min(len(cent), len(e16))
                vc = cent[:m2][e16[:m2] > e_thr]
                if vc.size >= 4:
                    cent_med = float(np.median(vc))
    except Exception:
        pass

    return {
        "f0_med": round(f0_med, 2),
        "active_rms": round(active_rms, 6),
        "active_rms_db": round(active_rms_db, 2),
        "centroid": round(cent_med, 1),
        "active_dur": round(active_dur, 3),
    }


def _update_anchor_profile(
    anchor: dict[str, float] | None,
    prof: dict[str, float] | None,
    sps: float,
) -> dict[str, float] | None:
    """Maintain a drift-free EMA narrator anchor profile across scenes."""
    if not prof:
        return anchor
    if anchor is None:
        return {
            "f0_med": prof.get("f0_med", 0.0),
            "centroid": prof.get("centroid", 0.0),
            "sps": round(float(sps), 3),
        }
    out = dict(anchor)
    if prof.get("f0_med", 0.0) > 0:
        out["f0_med"] = round(0.85 * out["f0_med"] + 0.15 * prof["f0_med"], 2) if out.get("f0_med", 0.0) > 0 else prof["f0_med"]
    if prof.get("centroid", 0.0) > 0:
        out["centroid"] = round(0.85 * out["centroid"] + 0.15 * prof["centroid"], 1) if out.get("centroid", 0.0) > 0 else prof["centroid"]
    if sps > 0:
        out["sps"] = round(0.85 * out["sps"] + 0.15 * sps, 3) if out.get("sps", 0.0) > 0 else round(sps, 3)
    return out


def _has_trailing_babble_island(wav: np.ndarray, sr: int, text: str) -> bool:
    """Detect AR TTS EOS-miss trailing mumble: >= 0.42s silence near end followed by short stray burst."""
    if _NATIVE_CUE_RE.search(text or ""):
        return False
    sents = [s for s in _SENTENCE_SPLIT_RE.split(strip_tts_tags(text or "")) if s.strip()]
    if len(sents) >= 2:
        return False
    lead, tail = measure_edge_silence(wav, sr=sr, thresh_db=-40.0)
    end = wav.size - tail
    if end <= lead:
        return False
    active = wav[lead:end]
    win = max(1, int(0.02 * sr))
    n_win = active.size // win
    if n_win < 35:
        return False
    env = np.abs(active[: n_win * win]).reshape(n_win, win).mean(axis=1)
    silent = env < (10.0 ** (-40.0 / 20.0))
    run_start = -1
    for i, is_sil in enumerate(silent):
        if is_sil:
            if run_start == -1:
                run_start = i
        elif run_start != -1:
            gap_len = i - run_start
            tail_burst_s = (n_win - i) * 0.02
            pos_ratio = run_start / float(n_win)
            if gap_len >= 21 and pos_ratio >= 0.60 and 0.06 <= tail_burst_s <= 0.85:
                return True
            run_start = -1
    return False


def evaluate_take_quality(
    wav: np.ndarray,
    sr: int,
    text: str,
    anchor_profile: dict[str, float] | None = None,
) -> tuple[bool, float, str, dict[str, float] | None, float]:
    """Evaluate speech integrity (babble/clip/rate) AND acoustic consistency (F0 pitch, pace, timbre)."""
    wav = np.asarray(wav, dtype=np.float32).reshape(-1)
    if wav.size < int(0.12 * sr):
        return True, 99.0, "empty_or_too_short", None, 0.0
    if float(np.max(np.abs(wav))) < 1e-4:
        return True, 99.0, "silent_output", None, 0.0

    prof = measure_acoustic_profile(wav, sr=sr)
    if prof is None:
        return True, 99.0, "unmeasurable_audio", None, 0.0

    syl = count_vietnamese_syllables(text)
    cue_count = len(_NATIVE_CUE_RE.findall(text or ""))
    n_sents = max(1, len([s for s in _SENTENCE_SPLIT_RE.split(strip_tts_tags(text or "")) if s.strip()]))
    eff_dur = max(0.15, prof["active_dur"] - cue_count * 0.55 - (n_sents - 1) * 0.32)
    syl_per_sec = syl / eff_dur

    if _has_trailing_babble_island(wav, sr, text):
        return True, 14.0, "trailing_babble_island", prof, syl_per_sec

    ideal_sps = anchor_profile.get("sps") if anchor_profile and anchor_profile.get("sps", 0) > 0 else 4.5
    rate_dist = abs(syl_per_sec - ideal_sps)
    has_internal_pause = any(ch in (text or "") for ch in (",", ";", ":")) or n_sents >= 2
    min_sps = 1.8 if syl <= 4 else (2.3 if has_internal_pause else 2.7)
    max_sps = 8.5 if syl <= 4 else 7.3

    if syl_per_sec < min_sps:
        return True, rate_dist + 6.0, f"too_slow_or_babble ({syl_per_sec:.2f} syl/s)", prof, syl_per_sec
    if syl_per_sec > max_sps:
        return True, rate_dist + 6.0, f"too_fast_or_clipped ({syl_per_sec:.2f} syl/s)", prof, syl_per_sec

    f0_semi = sps_rel = cent_rel = 0.0
    if anchor_profile:
        a_f0 = float(anchor_profile.get("f0_med") or 0.0)
        a_sps = float(anchor_profile.get("sps") or 0.0)
        a_cent = float(anchor_profile.get("centroid") or 0.0)
        if a_f0 > 0 and prof["f0_med"] > 0:
            f0_semi = abs(12.0 * math.log2(prof["f0_med"] / a_f0))
        if a_sps > 0:
            sps_rel = abs(syl_per_sec - a_sps) / a_sps
        if a_cent > 0 and prof["centroid"] > 0:
            cent_rel = abs(prof["centroid"] - a_cent) / a_cent

    composite_score = (f0_semi * 2.2) + (sps_rel * 4.0) + (cent_rel * 2.0) + (rate_dist * 0.35)
    if anchor_profile:
        if f0_semi > 1.40:
            return True, composite_score + 3.0, f"pitch_shift ({f0_semi:.2f} st)", prof, syl_per_sec
        if sps_rel > 0.24:
            return True, composite_score + 2.5, f"pace_shift ({int(sps_rel * 100)}%)", prof, syl_per_sec
        if cent_rel > 0.28:
            return True, composite_score + 2.0, f"timbre_shift ({int(cent_rel * 100)}%)", prof, syl_per_sec

    return False, composite_score, "ok", prof, syl_per_sec


def apply_gain_transparent(wav: np.ndarray, gain_db: float) -> np.ndarray:
    """Linear gain with transparent soft knee ONLY on rare peaks > 0.90 (never distorts normal speech)."""
    if wav.size == 0 or abs(gain_db) < 0.05:
        return wav.astype(np.float32, copy=False)
    lin = 10.0 ** (float(gain_db) / 20.0)
    out = wav.astype(np.float32) * lin
    peak = float(np.max(np.abs(out)))
    if peak > 0.92:
        out = np.where(
            np.abs(out) > 0.88,
            np.sign(out) * (0.88 + 0.08 * np.tanh((np.abs(out) - 0.88) / 0.14)),
            out,
        )
    return out.astype(np.float32)


def _build_atempo_chain(rate: float) -> str:
    parts: list[str] = []
    r = float(rate)
    while r > 2.0:
        parts.append("atempo=2.0")
        r /= 2.0
    while r < 0.5:
        parts.append("atempo=0.5")
        r /= 0.5
    if abs(r - 1.0) > 1e-4:
        parts.append(f"atempo={r:.4f}")
    return ",".join(parts) if parts else "anull"


def apply_time_stretch(wav: np.ndarray, sr: int, rate: float) -> np.ndarray:
    """Clean WSOLA speech tempo adjustment via FFmpeg atempo (untouched when rate ~= 1.0)."""
    rate = float(rate)
    if abs(rate - 1.0) < 0.025 or wav.size == 0:
        return wav
    rate = max(0.75, min(1.35, rate))
    in_tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    out_tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    in_path, out_path = in_tmp.name, out_tmp.name
    in_tmp.close()
    out_tmp.close()
    try:
        _write_wav_pcm16(in_path, wav, sr)
        subprocess.run(
            [FF, "-y", "-v", "error", "-i", in_path, "-af", _build_atempo_chain(rate),
             "-ar", str(sr), "-ac", "1", "-c:a", "pcm_s16le", out_path],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
        )
        stretched, _ = _read_wav_float(out_path)
        return stretched
    except Exception:
        return wav
    finally:
        for p in (in_path, out_path):
            if os.path.exists(p):
                try:
                    os.remove(p)
                except Exception:
                    pass


def _level_scene_clips(clips: list[np.ndarray], sr: int = SR, target_rms: float = 0.13) -> list[np.ndarray]:
    """Smooth per-scene active-speech RMS leveling (85% pull toward median, then clean linear target)."""
    if not clips:
        return []
    rms_vals = [measure_active_speech_rms(c, sr=sr) for c in clips]
    valid = [r for r in rms_vals if r > 1e-5]
    if not valid:
        return clips
    median_rms = float(np.median(valid))
    base_gain_db = 20.0 * math.log10(max(0.25, min(4.0, target_rms / median_rms)))

    out: list[np.ndarray] = []
    for c, r in zip(clips, rms_vals):
        level_db = 0.0
        if r > 1e-5:
            ratio = max(0.66, min(1.50, median_rms / r))
            smooth_gain = math.exp(0.85 * math.log(ratio))
            level_db = 20.0 * math.log10(smooth_gain)
        out.append(apply_gain_transparent(c, level_db + base_gain_db))
    return out


def _apply_voice_mastering(vo: np.ndarray, work: Path, preset: str = "storytelling") -> np.ndarray:
    """Apply transparent vocal mastering (gentle EQ + pure linear active-speech loudness normalization)."""
    preset_key = (preset or "storytelling").strip().lower()
    if preset_key not in MASTERING_EQ_FILTERS:
        preset_key = "storytelling"
    af_chain, target_rms_db = MASTERING_EQ_FILTERS[preset_key]
    if preset_key == "none" or not af_chain or vo.size == 0:
        return vo

    in_p = work / "_vo_raw.wav"
    out_p = work / "_vo_master.wav"
    _write_wav_pcm16(in_p, vo, SR)
    res = subprocess.run(
        [FF, "-y", "-v", "error", "-i", str(in_p), "-af", af_chain,
         "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(out_p)],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    if res.returncode != 0 or not out_p.is_file():
        return vo
    mastered, _ = _read_wav_float(out_p)
    if target_rms_db < 0 and mastered.size > 0:
        speech_rms = measure_active_speech_rms(mastered, sr=SR)
        if speech_rms > 1e-6:
            target_rms = 10.0 ** (target_rms_db / 20.0)
            gain = target_rms / speech_rms
            peak = float(np.max(np.abs(mastered)))
            max_peak = 10.0 ** (-1.5 / 20.0)
            if peak * gain > max_peak:
                gain = max_peak / max(1e-7, peak)
            gain = min(gain, 4.0)
            mastered = np.clip(mastered * gain, -0.96, 0.96).astype(np.float32)
    # Match original buffer length cleanly
    if mastered.size > vo.size:
        mastered = mastered[: vo.size]
    elif mastered.size < vo.size:
        mastered = np.pad(mastered, (0, vo.size - mastered.size))
    return mastered


def doc_wav(wav_path: str | Path) -> np.ndarray:
    """Load WAV, resample to 48kHz mono float32, and preserve natural vocal tails (no harsh tanh)."""
    x, r = _read_wav_float(wav_path)
    if r != SR:
        x = _resample(x, r, SR)
    if x.size < int(0.05 * SR) or float(np.abs(x).max()) < 1e-4:
        return np.zeros(max(x.size, SR), dtype=np.float32)
    return trim_excess_dead_air(x, sr=SR)


def nhip_cau(x: np.ndarray) -> list[float]:
    """50fps smoothed RMS envelope normalized 0..1 — matches may_ve.js computeBeats()."""
    hop = SR // 50
    k = len(x) // hop
    if k < 5:
        return []
    e = np.sqrt((x[: k * hop].reshape(k, hop) ** 2).mean(1))
    e = np.convolve(e, np.ones(3) / 3.0, "same")
    mx = float(e.max())
    if mx < 1e-4:
        return []
    norm = np.clip(e / mx, 0.0, 1.0)
    return [round(float(v), 3) for v in norm]


# ---------------- Reference Voice Cloning Cache ----------------

def _ensure_ref_wav(audio_path: str | Path) -> tuple[str, bool]:
    p = str(audio_path)
    try:
        import soundfile as sf
        with sf.SoundFile(p):
            return p, False
    except Exception:
        pass
    tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    tmp.close()
    subprocess.run(
        [FF, "-y", "-v", "error", "-i", p, "-vn", "-acodec", "pcm_s16le", "-ar", "48000", "-ac", "1", tmp.name],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
    )
    return tmp.name, True


def _encode_ref_audio_cached(tts: Any, ref_audio: str | Path) -> dict[str, Any]:
    ref_p = Path(ref_audio).resolve()
    cache_p = ref_p.with_suffix(".vieneu_ref.npz")
    if cache_p.is_file() and cache_p.stat().st_mtime >= ref_p.stat().st_mtime:
        try:
            data = np.load(str(cache_p), allow_pickle=False)
            emb = data["speaker_emb"].astype(np.float32)
            codes = data["codes"].astype(np.int64) if "codes" in data and data["codes"].size > 0 else None
            return {"speaker_emb": emb, "codes": codes}
        except Exception:
            pass
    clean_p, is_tmp = _ensure_ref_wav(ref_p)
    try:
        emb, codes = tts.encode_reference(clean_p, denoise=True)
        emb = np.asarray(emb, dtype=np.float32)
        codes_arr = np.asarray(codes, dtype=np.int64) if codes is not None else np.zeros((0,), dtype=np.int64)
        try:
            np.savez_compressed(str(cache_p), speaker_emb=emb, codes=codes_arr)
        except Exception:
            pass
        return {"speaker_emb": emb, "codes": codes_arr if codes_arr.size > 0 else None}
    finally:
        if is_tmp and os.path.exists(clean_p):
            try:
                os.remove(clean_p)
            except Exception:
                pass


# ---------------- Edge-TTS Fallback (Batched + Per-Line Cache) ----------------

def _align_sentence_boundaries(scenes_text: list[str], bounds: list[tuple[float, float, str]]) -> list[tuple[float, float]] | None:
    if not bounds or len(bounds) < len(scenes_text):
        return None
    norm_scenes = [_tron(t) for t in scenes_text]
    norm_bounds = [_tron(b[2]) for b in bounds]
    spans: list[tuple[float, float]] = []
    bi = 0
    for si, target in enumerate(norm_scenes):
        if bi >= len(bounds):
            return None
        t_start = bounds[bi][0]
        acc = ""
        last_end = bounds[bi][1]
        while bi < len(bounds):
            piece = norm_bounds[bi]
            acc = (acc + " " + piece).strip() if acc else piece
            last_end = bounds[bi][1]
            bi += 1
            if acc == target or (len(acc) >= len(target) * 0.92 and difflib.SequenceMatcher(None, acc, target).ratio() >= 0.88):
                break
            if (len(bounds) - bi) < (len(norm_scenes) - si - 1):
                break
        spans.append((t_start, last_end))
    if len(spans) != len(scenes_text):
        return None
    clean: list[tuple[float, float]] = []
    for i, (s, e) in enumerate(spans):
        nxt = spans[i + 1][0] if i + 1 < len(spans) else (e + 0.10)
        c_start = max(0.0, s - 0.02)
        c_end = min(nxt, e + 0.04)
        if c_end - c_start < 0.15:
            return None
        clean.append((c_start, c_end))
    return clean


def _synth_edge_tts(
    loi: list[dict],
    work: Path,
    rate: str = "+0%",
    phat_am_tuple=None,
) -> tuple[list[np.ndarray], list[dict]]:
    import edge_tts

    pa = phat_am_tuple or load_phat_am()
    results: dict[int, tuple[np.ndarray, dict]] = {}
    pending: list[tuple[int, str, str, str, Path]] = []

    for idx, item in enumerate(loi):
        # Edge-TTS natively speaks English words and does NOT accept <en> tags
        chu = clean_text_for_tts(item.get("loi", ""), pa, keep_en_tags=False)
        ev = map_edge_voice(item.get("giong", "Hải Đăng"))
        if not chu:
            results[idx] = (np.zeros(int(SR * 1.2), dtype=np.float32), {"cau": "", "nghe": "", "diem": 1.0, "engine": f"edge:{ev}"})
            continue
        sig = hashlib.sha1(f"edge_v2|{ev}|{rate}|{chu}".encode("utf-8")).hexdigest()[:8]
        wav_p = work / f"e{idx:03d}_{sig}.wav"
        if wav_p.is_file() and co_tieng(wav_p):
            log(f"  [edge:cache] {idx + 1}/{len(loi)} {ev}: {chu[:55]}")
            results[idx] = (doc_wav(wav_p), {"cau": item.get("loi", ""), "nghe": chu, "diem": 1.0, "engine": f"edge:{ev}"})
        else:
            pending.append((idx, item.get("loi", ""), chu, ev, wav_p))

    async def _stream_with_retry(
        text: str, voice: str, boundary: str, label: str, max_attempts: int = 6,
    ) -> tuple[bytes, list[tuple[float, float, str]]]:
        last_err = None
        for attempt in range(max_attempts):
            try:
                comm = edge_tts.Communicate(text, voice=voice, rate=rate, boundary=boundary)
                audio = bytearray()
                bounds: list[tuple[float, float, str]] = []
                async for chunk in comm.stream():
                    ctype = chunk.get("type")
                    if ctype == "audio":
                        audio.extend(chunk["data"])
                    elif ctype == "SentenceBoundary":
                        t0 = chunk["offset"] / 1e7
                        t1 = (chunk["offset"] + chunk["duration"]) / 1e7
                        bounds.append((t0, t1, str(chunk.get("text") or "")))
                if len(audio) > 500:
                    return bytes(audio), bounds
                raise RuntimeError("Empty audio response")
            except Exception as exc:
                last_err = exc
                wait_s = min(12.0, 2.0 * (attempt + 1))
                log(f"  [edge:retry {attempt + 1}/{max_attempts}] {label} waiting {wait_s:.1f}s ({str(exc)[:80]})")
                await asyncio.sleep(wait_s)
        raise RuntimeError(f"Edge-TTS failed for {label}: {last_err}")

    def _decode_mp3_pcm(mp3_bytes: bytes, tmp_prefix: str) -> np.ndarray:
        mp3_p = work / f"{tmp_prefix}.mp3"
        wav_p = work / f"{tmp_prefix}.wav"
        mp3_p.write_bytes(mp3_bytes)
        subprocess.run(
            [FF, "-v", "error", "-y", "-i", str(mp3_p), "-ac", "1", "-ar", str(SR), str(wav_p)],
            check=True,
        )
        x, _ = _read_wav_float(wav_p)
        return x

    async def _run_batches():
        batches: list[list[tuple[int, str, str, str, Path]]] = []
        for entry in pending:
            if not batches or batches[-1][0][3] != entry[3] or len(batches[-1]) >= 8:
                batches.append([entry])
            else:
                batches[-1].append(entry)

        for bi, batch in enumerate(batches):
            ev = batch[0][3]
            if len(batch) == 1:
                idx, raw_loi, chu, _, wav_p = batch[0]
                mp3_bytes, _ = await _stream_with_retry(chu, ev, "WordBoundary", f"line {idx + 1}")
                pcm = trim_excess_dead_air(_decode_mp3_pcm(mp3_bytes, f"single_{idx:03d}"), sr=SR)
                _write_wav_pcm16(wav_p, pcm, SR)
                results[idx] = (pcm, {"cau": raw_loi, "nghe": chu, "diem": 1.0, "engine": f"edge:{ev}"})
                log(f"  [edge] {idx + 1}/{len(loi)} {ev}: {chu[:55]}")
                continue

            prepped = [c if c[-1] in ".!?" else (c + ".") for _, _, c, _, _ in batch]
            joined = "\n\n".join(prepped)
            label = f"batch {bi + 1}/{len(batches)} (lines {batch[0][0] + 1}-{batch[-1][0] + 1})"
            mp3_bytes = b""
            spans = None
            try:
                mp3_bytes, bounds = await _stream_with_retry(joined, ev, "SentenceBoundary", label, max_attempts=3)
                spans = _align_sentence_boundaries(prepped, bounds)
            except Exception as batch_exc:
                log(f"  [edge] {label} failed ({str(batch_exc)[:90]}), falling back per-line")
            if spans is not None and mp3_bytes:
                full_pcm = _decode_mp3_pcm(mp3_bytes, f"batch_{bi:02d}")
                for (idx, raw_loi, chu, _, wav_p), (t0, t1) in zip(batch, spans):
                    s0 = max(0, int(t0 * SR))
                    s1 = min(len(full_pcm), int(t1 * SR))
                    clip = trim_excess_dead_air(full_pcm[s0:s1], sr=SR)
                    _write_wav_pcm16(wav_p, clip, SR)
                    results[idx] = (clip, {"cau": raw_loi, "nghe": chu, "diem": 1.0, "engine": f"edge:{ev}"})
                    log(f"  [edge:batch] {idx + 1}/{len(loi)} ({len(clip) / SR:.2f}s): {chu[:50]}")
            else:
                if mp3_bytes and spans is None:
                    log(f"  [edge] {label} boundary mismatch, falling back per-line")
                for idx, raw_loi, chu, _, wav_p in batch:
                    mp3_one, _ = await _stream_with_retry(chu, ev, "WordBoundary", f"line {idx + 1}", max_attempts=6)
                    pcm = trim_excess_dead_air(_decode_mp3_pcm(mp3_one, f"single_{idx:03d}"), sr=SR)
                    _write_wav_pcm16(wav_p, pcm, SR)
                    results[idx] = (pcm, {"cau": raw_loi, "nghe": chu, "diem": 1.0, "engine": f"edge:{ev}"})
                    log(f"  [edge] {idx + 1}/{len(loi)} ({len(pcm) / SR:.2f}s) {ev}: {chu[:55]}")
                    await asyncio.sleep(0.8)
            if bi + 1 < len(batches):
                await asyncio.sleep(0.6)

    if pending:
        try:
            asyncio.get_running_loop()
            has_loop = True
        except RuntimeError:
            has_loop = False
        if has_loop:
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
                pool.submit(asyncio.run, _run_batches()).result()
        else:
            asyncio.run(_run_batches())

    ordered = [results[i] for i in range(len(loi))]
    clips = _level_scene_clips([r[0] for r in ordered], sr=SR)
    return clips, [r[1] for r in ordered]


# ---------------- VieNeu-TTS v3 Turbo (48kHz Bilingual + Acoustic Consistency Guard) ----------------

def _synth_vieneu(
    loi: list[dict],
    work: Path,
    temperature: float = DEFAULT_TEMPERATURE,
    top_k: int = DEFAULT_TOP_K,
    top_p: float = DEFAULT_TOP_P,
    repetition_penalty: float = DEFAULT_REPETITION_PENALTY,
    speed: float = 1.0,
    ref_audio: str | Path | None = None,
    quality_guard: bool = True,
    best_of: int = 1,
    use_whisper: bool = False,
    whisper_model: str = "small",
    phat_am_tuple=None,
) -> tuple[list[np.ndarray], list[dict]]:
    from vieneu import Vieneu

    pa = phat_am_tuple or load_phat_am()
    base_temp = max(0.50, min(0.85, float(temperature)))
    best_of_n = max(1, min(4, int(best_of or 1)))
    eff_speed = max(0.75, min(1.35, float(speed or 1.0)))
    ref_tag = ""
    if ref_audio and Path(ref_audio).is_file():
        rp = Path(ref_audio).resolve()
        ref_tag = f"ref:{rp.name}:{int(rp.stat().st_mtime)}"

    results: dict[int, tuple[np.ndarray, dict]] = {}
    pending: list[tuple[int, str, str, str, Path, Path]] = []
    anchor_profile: dict[str, float] | None = None

    for i, item in enumerate(loi):
        raw_loi = item.get("loi", "")
        chu = clean_text_for_tts(raw_loi, pa, keep_en_tags=True)
        wanted_v = ref_tag or (item.get("giong") or "Hải Đăng")
        if not chu:
            results[i] = (
                np.zeros(int(SR * 1.2), dtype=np.float32),
                {"cau": raw_loi, "doc": "", "diem": 1.0, "mat_tieng": False, "engine": f"vieneu:{wanted_v}"},
            )
            continue
        sig_str = f"vieneu_v3_bilingual|{wanted_v}|t{base_temp:.2f}|k{top_k}|p{top_p:.2f}|s{eff_speed:.2f}|{chu}"
        sig = hashlib.sha1(sig_str.encode("utf-8")).hexdigest()[:10]
        best_wav = work / f"vb{i:03d}_{sig}.wav"
        best_meta = work / f"vb{i:03d}_{sig}.json"
        if best_wav.is_file() and co_tieng(best_wav):
            clip = doc_wav(best_wav)
            meta: dict[str, Any] = {}
            if best_meta.is_file():
                try:
                    meta = json.loads(best_meta.read_text(encoding="utf-8"))
                except Exception:
                    meta = {}
            if not meta:
                meta = {"cau": raw_loi, "doc": chu, "diem": 1.0, "mat_tieng": False, "engine": f"vieneu:{wanted_v}"}
            # Seed anchor profile from cached takes so subsequent uncached lines match seamlessly
            prof = measure_acoustic_profile(clip, sr=SR)
            if prof:
                syl = count_vietnamese_syllables(chu)
                anchor_profile = _update_anchor_profile(anchor_profile, prof, syl / max(0.15, prof["active_dur"]))
            log(f"  [vieneu:cache] {i + 1}/{len(loi)} {wanted_v}: {chu[:60]}")
            results[i] = (clip, meta)
        else:
            pending.append((i, raw_loi, chu, item.get("giong") or "Hải Đăng", best_wav, best_meta))

    if pending:
        log(
            f"Đang tải VieNeu-TTS v3 Turbo (48kHz song ngữ, temp={base_temp:.2f}, "
            f"guard={'ON' if quality_guard else 'OFF'}) cho {len(pending)} câu..."
        )
        precision = os.environ.get("VIENEU_PRECISION", "fp32")
        try:
            tts = Vieneu(precision=precision) if precision in ("fp32", "int8") else Vieneu(precision="fp32")
        except TypeError:
            tts = Vieneu()

        voice_payload_cache: dict[str, Any] = {}
        ref_payload = None
        if ref_audio and Path(ref_audio).is_file():
            log(f"  Đang mã hóa giọng mẫu clone: {Path(ref_audio).name}")
            ref_payload = _encode_ref_audio_cached(tts, ref_audio)

        whisper_mdl = None
        if use_whisper:
            try:
                from faster_whisper import WhisperModel
                log(f"Đang tải Whisper ({whisper_model}) theo yêu cầu --whisper...")
                whisper_mdl = WhisperModel(whisper_model, device="cpu", compute_type="int8")
            except Exception as e:
                log("Không tải được faster-whisper, dùng Acoustic Consistency Guard:", e)

        max_attempts = max(best_of_n, 3 if quality_guard else 1)

        for i, raw_loi, chu, req_voice, best_wav, best_meta in pending:
            if ref_payload is not None:
                voice_arg: Any = ref_payload
                voice_label = f"Clone({Path(ref_audio).name})"
            else:
                if req_voice not in voice_payload_cache:
                    voice_payload_cache[req_voice] = resolve_vieneu_voice(tts, req_voice)
                voice_arg = voice_payload_cache[req_voice]
                voice_label = str(voice_arg)

            candidates: list[tuple[bool, float, np.ndarray, str, dict[str, float] | None, float]] = []
            cur_temp = base_temp

            for attempt in range(max_attempts):
                try:
                    raw_wav = tts.infer(
                        text=chu,
                        voice=voice_arg,
                        temperature=cur_temp,
                        top_k=int(top_k),
                        top_p=float(top_p),
                        repetition_penalty=float(repetition_penalty),
                        max_chars=DEFAULT_MAX_CHARS,
                    )
                    wav = np.asarray(raw_wav, dtype=np.float32).reshape(-1)
                except Exception as e:
                    log(f"  [vieneu:err] câu {i + 1} lần {attempt + 1}: {e}")
                    cur_temp = max(0.52, round(cur_temp - 0.04, 3))
                    continue

                is_suspect, dist, reason, prof, sps = evaluate_take_quality(
                    wav, SR, chu, anchor_profile=anchor_profile
                )
                candidates.append((is_suspect, dist, wav, reason, prof, sps))
                good_count = sum(1 for c in candidates if not c[0])
                if good_count >= best_of_n:
                    break
                if is_suspect:
                    cur_temp = max(0.52, round(cur_temp - 0.04, 3))

            if not candidates:
                n_sil = int(SR * max(1.0, len(chu.split()) / 4.0))
                best_clip = np.zeros(n_sil, dtype=np.float32)
                meta = {
                    "cau": raw_loi, "doc": chu, "nghe": "", "diem": 0.0,
                    "mat_tieng": True, "quality_reason": "synthesis_failed",
                    "engine": f"vieneu:{voice_label}",
                }
            else:
                # Optional Whisper tie-break ONLY if explicitly enabled via --whisper
                nghe_txt = ""
                whisper_score = 1.0
                if whisper_mdl is not None and len(candidates) > 1:
                    scored = []
                    ref_plain = _so_chu(_tron(strip_tts_tags(chu)))
                    for cand in candidates:
                        a16 = _resample(cand[2], SR, 16000)
                        try:
                            segs, _ = whisper_mdl.transcribe(
                                np.concatenate([np.zeros(4800, np.float32), a16, np.zeros(4800, np.float32)]),
                                language="vi", beam_size=3,
                            )
                            nt = " ".join(s.text for s in segs).strip()
                            w_sim = difflib.SequenceMatcher(None, ref_plain, _so_chu(_tron(nt))).ratio()
                        except Exception:
                            nt, w_sim = "", 1.0
                        scored.append((cand[0], cand[1] - w_sim * 2.0, cand, nt, w_sim))
                    scored.sort(key=lambda x: (x[0], x[1]))
                    _, _, chosen, nghe_txt, whisper_score = scored[0]
                else:
                    candidates.sort(key=lambda item: (item[0], item[1]))
                    chosen = candidates[0]

                best_suspect, best_dist, best_raw, best_reason, best_prof, best_sps = chosen
                anchor_profile = _update_anchor_profile(anchor_profile, best_prof, best_sps)

                best_clip = trim_excess_dead_air(best_raw, sr=SR)
                if abs(eff_speed - 1.0) >= 0.025:
                    best_clip = apply_time_stretch(best_clip, sr=SR, rate=eff_speed)

                _write_wav_pcm16(best_wav, best_clip, SR)
                qa_score = round(whisper_score if whisper_mdl is not None else (0.72 if best_suspect else 1.0), 2)
                meta = {
                    "cau": raw_loi,
                    "doc": chu,
                    "nghe": nghe_txt,
                    "diem": qa_score,
                    "mat_tieng": False,
                    "attempts": len(candidates),
                    "suspect": best_suspect,
                    "quality_reason": best_reason,
                    "sps": round(best_sps, 2),
                    "f0_hz": best_prof.get("f0_med", 0.0) if best_prof else 0.0,
                    "centroid_hz": best_prof.get("centroid", 0.0) if best_prof else 0.0,
                    "engine": f"vieneu:{voice_label}",
                }
                best_meta.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
                retry_tag = f" [retry={len(candidates)}:{best_reason}]" if len(candidates) > 1 or best_suspect else ""
                f0_val = best_prof.get("f0_med", 0.0) if best_prof else 0.0
                f0_tag = f", F0={f0_val:.0f}Hz" if f0_val > 0 else ""
                log(
                    f"  [vieneu] {i + 1}/{len(loi)} {voice_label} "
                    f"({len(best_clip) / SR:.2f}s, {best_sps:.1f} syl/s{f0_tag}){retry_tag}: {chu[:55]}"
                )

            results[i] = (best_clip, meta)

    ordered = [results[i] for i in range(len(loi))]
    clips = _level_scene_clips([r[0] for r in ordered], sr=SR)
    return clips, [r[1] for r in ordered]


def synthesize_lines(
    loi: list[dict],
    work_dir: str | Path,
    engine: str = "vieneu",
    rate: str = "+0%",
    use_whisper: bool = False,
    whisper_model: str = "small",
    so_luot: int = 1,
    extra_phat_am: str | Path | None = None,
    temperature: float = DEFAULT_TEMPERATURE,
    speed: float = 1.0,
    ref_audio: str | Path | None = None,
    quality_guard: bool = True,
) -> tuple[list[np.ndarray], list[dict]]:
    work = Path(work_dir)
    work.mkdir(parents=True, exist_ok=True)
    eng = (engine or "vieneu").lower()
    pa = load_phat_am(extra_phat_am)

    if os.environ.get("FAKE_TTS") == "1" or eng == "fake":
        ra, kt = [], []
        for l in loi:
            wc = len(str(l.get("loi", "")).split())
            n = int(SR * max(1.0, wc / 4.2))
            t = np.arange(n, dtype=np.float32) / SR
            wav = (np.sin(2 * np.pi * 170 * t) * 0.12 * np.abs(np.sin(t * 13))).astype(np.float32)
            ra.append(wav)
            kt.append({"cau": l.get("loi", ""), "nghe": "", "diem": 1.0, "engine": "fake"})
        return ra, kt
    if eng == "vieneu":
        return _synth_vieneu(
            loi,
            work,
            temperature=temperature,
            speed=speed,
            ref_audio=ref_audio,
            quality_guard=quality_guard,
            best_of=int(os.environ.get("SO_LUOT", str(so_luot))),
            use_whisper=use_whisper,
            whisper_model=os.environ.get("WHISPER", whisper_model),
            phat_am_tuple=pa,
        )
    if eng == "edge":
        return _synth_edge_tts(loi, work, rate=rate, phat_am_tuple=pa)
    raise ValueError(f"Unknown TTS engine '{engine}'. Choose from: vieneu, edge, fake.")


# ---------------- Procedural SFX (Stay Growth / VOX Editorial, 48kHz) ----------------

def _pink(n: int, seed: int = 11) -> np.ndarray:
    rng = np.random.default_rng(seed)
    x = rng.standard_normal(n).astype(np.float64)
    X = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(n, d=1.0 / SR)
    X /= (np.maximum(freqs, 40.0) ** 0.72)
    y = np.fft.irfft(X, n=n)
    return (y / (np.std(y) + 1e-9)).astype(np.float32)


def sfx_type(k: int = 0) -> np.ndarray:
    n = int(0.028 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(100 + k * 17)
    x = rng.standard_normal(n).astype(np.float32)
    nyq = SR * 0.5
    lo = (1600.0 + (k % 4) * 260.0) / nyq
    hi = min(0.92, (5600.0 + (k % 3) * 450.0) / nyq)
    snap = sosfilt(butter(2, [lo, hi], btype="band", output="sos"), x).astype(np.float32)
    snap /= (np.abs(snap).max() + 1e-6)
    thump = np.sin(2 * np.pi * (310.0 + (k % 3) * 35.0) * t) * np.exp(-t * 280.0)
    env = np.minimum(1.0, t / 0.0015) * np.exp(-t * 145.0)
    y = (snap * 0.75 + thump * 0.35) * env
    return (y / (np.abs(y).max() + 1e-6) * 0.20).astype(np.float32)


def sfx_pop(k: int = 0) -> np.ndarray:
    n = int(0.072 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f0 = 330.0 + (k % 3) * 32.0
    f1 = 760.0 + (k % 3) * 48.0
    phase = 2 * np.pi * (f0 * t + 0.5 * (f1 - f0) * (t ** 2) / 0.072)
    atk = np.minimum(1.0, t / 0.003)
    body = np.sin(phase) * np.exp(-t * 52.0) * atk
    return (body / (np.abs(body).max() + 1e-6) * 0.22).astype(np.float32)


def sfx_draw() -> np.ndarray:
    n = int(0.24 * SR)
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    air = _pink(n, seed=53)
    nyq = SR * 0.5
    y = sosfilt(butter(2, [750.0 / nyq, 3600.0 / nyq], btype="band", output="sos"), air).astype(np.float32)
    env = (np.maximum(0.0, t) ** 0.9) * (np.maximum(0.0, 1.0 - t) ** 1.8)
    env /= (env.max() + 1e-9)
    y = y * env
    return (y / (np.abs(y).max() + 1e-6) * 0.15).astype(np.float32)


def sfx_whoosh() -> np.ndarray:
    n = int(0.26 * SR)
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    air = _pink(n, seed=31)
    nyq = SR * 0.5
    air = sosfilt(butter(2, 180.0 / nyq, btype="high", output="sos"), air).astype(np.float32)
    win_len = int(0.024 * SR)
    hop = win_len // 4
    win = np.hanning(win_len).astype(np.float32)
    out = np.zeros(n, dtype=np.float32)
    wsum = np.zeros(n, dtype=np.float32)
    env = (np.maximum(0.0, np.sin(np.pi * t)) ** 1.6).astype(np.float32)
    for start in range(0, n, hop):
        end = min(n, start + win_len)
        seg = air[start:end]
        if len(seg) < 16:
            continue
        u = (start + 0.5 * len(seg)) / n
        fc = 260.0 + 1500.0 * (float(env[min(n - 1, int(u * n))]) ** 1.2)
        flt = sosfilt(butter(1, min(0.92, fc / nyq), btype="low", output="sos"), seg).astype(np.float32)
        w = win[:len(seg)]
        out[start:end] += flt * w
        wsum[start:end] += w
    out /= np.maximum(wsum, 1e-6)
    y = out * env
    return (y / (np.abs(y).max() + 1e-6) * 0.12).astype(np.float32)


def sfx_marker(k: int = 0) -> np.ndarray:
    n = int(0.19 * SR)
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    air = _pink(n, seed=71 + k * 13)
    nyq = SR * 0.5
    lo = (1150.0 + (k % 3) * 140.0) / nyq
    hi = min(0.92, (3450.0 + (k % 2) * 320.0) / nyq)
    stroke = sosfilt(butter(2, [lo, hi], btype="band", output="sos"), air).astype(np.float32)
    grit = sosfilt(butter(2, [1950.0 / nyq, 2450.0 / nyq], btype="band", output="sos"), air).astype(np.float32)
    env = (np.maximum(0.0, t) ** 0.55) * (np.maximum(0.0, 1.0 - t) ** 1.35)
    env /= (env.max() + 1e-9)
    y = (stroke * 0.78 + grit * 0.28) * env
    return (y / (np.abs(y).max() + 1e-6) * 0.16).astype(np.float32)


def sfx_impact() -> np.ndarray:
    n = int(0.28 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    freq = 46.0 + 82.0 * np.exp(-t * 24.0)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    sub = np.sin(phase) * np.minimum(1.0, t / 0.004) * np.exp(-t * 14.5)
    thud_noise = _pink(n, seed=97)
    nyq = SR * 0.5
    thud = sosfilt(butter(2, 340.0 / nyq, btype="low", output="sos"), thud_noise).astype(np.float32)
    thud *= np.minimum(1.0, t / 0.003) * np.exp(-t * 32.0)
    y = sub * 0.85 + thud * 0.32
    return (y / (np.abs(y).max() + 1e-6) * 0.28).astype(np.float32)


def _boxcar(x: np.ndarray, k: int) -> np.ndarray:
    k = max(1, int(k))
    if k <= 1 or len(x) == 0:
        return x.astype(np.float32, copy=True)
    pl = k // 2
    pr = k - 1 - pl
    xp = np.pad(x.astype(np.float64), (pl, pr), mode="edge")
    cs = np.concatenate([[0.0], np.cumsum(xp)])
    return ((cs[k:] - cs[:-k]) / k).astype(np.float32)


def mix_audio(
    tl: dict,
    giong: list[np.ndarray],
    nhac: str,
    vol: float,
    work_dir: str | Path,
    mastering: str = "storytelling",
) -> Path:
    """Assemble voiceover (with transparent broadcast EQ + linear RMS normalization), procedural SFX,
    and smoothly ducked BGM + Silence Drop into a clean 48kHz WAV (no harsh tanh distortion)."""
    work = Path(work_dir)
    n_samples = int(tl["T"] * SR)
    vo = np.zeros(n_samples + SR * 4, dtype=np.float32)
    fx = np.zeros(n_samples + SR * 4, dtype=np.float32)
    for q, x in zip(tl["noi"], giong):
        i = int(q["t"] * SR)
        m = min(len(x), len(vo) - i)
        if m > 0:
            vo[i: i + m] += x[:m]

    # Transparent vocal mastering on the voice bus BEFORE mixing BGM/SFX
    vo = _apply_voice_mastering(vo, work, preset=mastering)

    tk = pk = mk = 0
    for a in tl["am"]:
        ten = a["ten"]
        if ten == "type":
            snd = sfx_type(tk); tk += 1
        elif ten == "pop":
            snd = sfx_pop(pk); pk += 1
        elif ten == "draw":
            snd = sfx_draw()
        elif ten == "whoosh":
            snd = sfx_whoosh()
        elif ten == "marker":
            snd = sfx_marker(mk); mk += 1
        elif ten == "impact":
            snd = sfx_impact()
        else:
            continue
        i = max(0, int(a["t"] * SR))
        m = min(len(snd), len(fx) - i)
        if m > 0:
            fx[i: i + m] += snd[:m] * float(a.get("to", 1.0))

    mu = np.zeros_like(vo)
    if nhac and nhac != "tat":
        music_file = next(
            (NHAC_DIR / f"{nhac}{ext}" for ext in (".m4a", ".mp3", ".wav") if (NHAC_DIR / f"{nhac}{ext}").is_file()),
            None,
        )
        if music_file is None and Path(nhac).is_file():
            music_file = Path(nhac)
        if music_file:
            raw = subprocess.run(
                [FF, "-v", "error", "-i", str(music_file), "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
                capture_output=True,
                check=True,
            ).stdout
            m_arr = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
            if len(m_arr) >= SR:
                m_arr = m_arr / (np.sqrt((m_arr ** 2).mean()) + 1e-9) * 0.085 * 10 ** ((-18.0 + (vol - 50.0) * 0.24) / 20.0)
                mu = np.tile(m_arr, len(mu) // len(m_arr) + 1)[:len(mu)]
                env = np.sqrt(np.maximum(0.0, _boxcar(vo ** 2, int(0.05 * SR))))
                duck = np.clip(_boxcar(np.clip(env / 0.035, 0.0, 1.0), int(0.35 * SR)) * 1.6, 0.0, 1.0)
                mu *= (1.0 - 0.58 * duck)
                for drop in (tl.get("lang") or []):
                    d0 = max(0, int(float(drop.get("t0", 0)) * SR))
                    d1 = min(len(mu), int(float(drop.get("t1", 0)) * SR))
                    if d1 <= d0:
                        continue
                    fade_out = min(int(0.075 * SR), max(1, d0))
                    if fade_out > 1:
                        mu[d0 - fade_out: d0] *= np.linspace(1.0, 0.0, fade_out, dtype=np.float32)
                    mu[d0:d1] = 0.0
                    fade_in = min(int(0.65 * SR), len(mu) - d1)
                    if fade_in > 1:
                        mu[d1: d1 + fade_in] *= np.linspace(0.0, 1.0, fade_in, dtype=np.float32)
                fi = min(SR, len(mu) // 4)
                if fi > 1:
                    mu[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)

    # Clean linear bus mix (mastered voice at unity, subtle SFX & ducked BGM underneath)
    y = (vo + fx * 0.72 + mu)[:n_samples]
    fo = min(int(0.6 * SR), len(y) // 4)
    if fo > 1:
        y[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)

    # Transparent peak limiter ONLY on rare transients above 0.90 (linear everywhere else!)
    peak = float(np.abs(y).max())
    if peak > 0.92:
        y = np.where(
            np.abs(y) > 0.88,
            np.sign(y) * (0.88 + 0.08 * np.tanh((np.abs(y) - 0.88) / 0.16)),
            y,
        ).astype(np.float32)

    wav_path = work / "tieng.wav"
    _write_wav_pcm16(wav_path, y, SR)
    return wav_path
