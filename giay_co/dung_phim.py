# -*- coding: utf-8 -*-
"""Dựng phim Sổ tay vẽ tay (VOX Paper Cutout / Ảnh chân thực / Màu nước) từ kịch bản.
Cách chạy:  python giay_co/dung_phim.py job.json out
job.json = {
  "id": "...", "script": "...", "khung": "ngang"|"doc"|"ca_hai",
  "phong_cach": "vox"|"chan_that"|"mau_nuoc",
  "giong": "Hải Đăng", "nhac": "nhe_nhang", "nhac_vol": 28, "phude": false,
  "mastering": "storytelling"|"natural"|"short_punchy"|"raw"|"none",
  "speed": 1.0, "temperature": 0.62, "quality_guard": true
}
FAKE_TTS=1: thử nhanh không cần giọng đọc."""
import base64
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import time
import unicodedata
from math import gcd

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, resample_poly, sosfilt

HERE = os.path.dirname(os.path.abspath(__file__))
GOC = os.path.dirname(HERE)

# Native VieNeu-TTS v3 Turbo 48kHz audio pipeline
SR = 48000
FPS = 30
FF = os.environ.get('FFMPEG', 'ffmpeg')

DEFAULT_TEMPERATURE = 0.62
DEFAULT_TOP_K = 15
DEFAULT_TOP_P = 0.86
DEFAULT_REPETITION_PENALTY = 1.15
DEFAULT_MAX_CHARS = 265

LEGACY_VOICE_ALIASES = {
    'Minh Quân': 'Thiện Minh',
    'Mạnh Dũng': 'Hải Đăng',
    'Anh Khôi': 'Quốc Tuấn',
}

MASTERING_EQ_FILTERS = {
    'natural': ('highpass=f=65', -18.0),
    'storytelling': (
        'highpass=f=70,'
        'equalizer=f=180:t=q:w=1.0:g=1.0,'
        'equalizer=f=7500:t=q:w=1.8:g=-1.2',
        -17.8,
    ),
    'short_punchy': (
        'highpass=f=85,'
        'equalizer=f=200:t=q:w=1.0:g=1.0,'
        'equalizer=f=3500:t=q:w=1.6:g=0.9,'
        'equalizer=f=7200:t=q:w=2.0:g=-1.5,'
        'acompressor=threshold=-15dB:ratio=1.8:attack=20:release=180:makeup=0.8',
        -16.5,
    ),
    'raw': ('highpass=f=55', -18.0),
    'none': ('', 0.0),
}

_PROTECTED_TAG_RE = re.compile(
    r'(<en>.*?</en>|\[(?:cười|cuoi|chuckle|thở dài|tho dai|sigh|hắng giọng|hang giong|clear throat)\]|<\|emotion_\d+\|>)',
    re.IGNORECASE | re.DOTALL,
)
_NATIVE_CUE_RE = re.compile(
    r'\[(?:cười|cuoi|chuckle|thở dài|tho dai|sigh|hắng giọng|hang giong|clear throat)\]|<\|emotion_\d+\|>',
    re.IGNORECASE,
)
_EN_TAG_RE = re.compile(r'</?en>', re.IGNORECASE)
_SENTENCE_SPLIT_RE = re.compile(r'(?<=[.!?])\s+')
_UNIT_REGEX_RULES = [
    (re.compile(r'\b(\d+)\s*h\b', re.I), r'\1 giờ'),
    (re.compile(r'(?:\bgấp\s+)?\b(\d+)\s*x\b', re.I), r'gấp \1 lần'),
    (re.compile(r'\b(\d+)\s*k\b', re.I), r'\1 nghìn'),
    (re.compile(r'\b(\d+)\s*tr\b', re.I), r'\1 triệu'),
]


def log(*a):
    print(*a, flush=True)


# ---------------- chuẩn hóa song ngữ Anh-Việt (<en>...</en>) ----------------
def load_phat_am():
    mp_cs = {}
    mp_ci = {}
    fp = os.path.join(GOC, 'engine', 'phat_am.json')
    try:
        data = json.load(open(fp, encoding='utf-8'))
    except Exception:
        data = {}
    if isinstance(data, dict):
        if isinstance(data.get('_case_sensitive'), dict):
            for k, v in data['_case_sensitive'].items():
                if isinstance(k, str) and isinstance(v, str) and k.strip() and v.strip():
                    mp_cs[k.strip()] = v.strip()
        for k, v in data.items():
            if not isinstance(k, str) or not isinstance(v, str) or k.startswith('_'):
                continue
            ks, vs = k.strip(), v.strip()
            if not ks or not vs:
                continue
            if ks.isupper() and len(ks) <= 4:
                mp_cs[ks] = vs
            else:
                mp_ci[ks.lower()] = vs
    bd_l = r'(?<![\w\u00C0-\u1EF9])'
    bd_r = r'(?![\w\u00C0-\u1EF9])'
    rx_cs = re.compile(bd_l + '(' + '|'.join(re.escape(k) for k in sorted(mp_cs, key=len, reverse=True)) + ')' + bd_r) if mp_cs else None
    rx_ci = re.compile(bd_l + '(' + '|'.join(re.escape(k) for k in sorted(mp_ci, key=len, reverse=True)) + ')' + bd_r, re.I) if mp_ci else None
    return rx_cs, mp_cs, rx_ci, mp_ci


def _protect_tags(text):
    tokens = []
    def _repl(m):
        idx = len(tokens)
        tokens.append(m.group(0))
        return f'\uE000TAG{idx}\uE001'
    return _PROTECTED_TAG_RE.sub(_repl, text), tokens


def _restore_tags(text, tokens):
    for idx, tok in enumerate(tokens):
        text = text.replace(f'\uE000TAG{idx}\uE001', tok)
    return text


def strip_tts_tags(text):
    s = _EN_TAG_RE.sub('', str(text or ''))
    s = _NATIVE_CUE_RE.sub('', s)
    return re.sub(r'\s+', ' ', s).strip()


def clean_text_for_tts(text, pa_tuple):
    rx_cs, mp_cs, rx_ci, mp_ci = pa_tuple
    t = str(text or '').replace('\u00A0', ' ')
    t, saved = _protect_tags(t)
    for pat, repl in _UNIT_REGEX_RULES:
        t = pat.sub(repl, t)
    if rx_ci:
        multi_ci = {k: v for k, v in mp_ci.items() if ' ' in k}
        if multi_ci:
            bd_l = r'(?<![\w\u00C0-\u1EF9])'
            bd_r = r'(?![\w\u00C0-\u1EF9])'
            rx_m = re.compile(bd_l + '(' + '|'.join(re.escape(k) for k in sorted(multi_ci, key=len, reverse=True)) + ')' + bd_r, re.I)
            t = rx_m.sub(lambda m: multi_ci.get(m.group(1).lower(), m.group(1)), t)
            t = _restore_tags(t, saved)
            t, saved = _protect_tags(t)
    if rx_cs:
        t = rx_cs.sub(lambda m: mp_cs.get(m.group(1), m.group(1)), t)
        t = _restore_tags(t, saved)
        t, saved = _protect_tags(t)
    if rx_ci:
        t = rx_ci.sub(lambda m: mp_ci.get(m.group(1).lower(), m.group(1)), t)
        t = _restore_tags(t, saved)
        t, saved = _protect_tags(t)

    t = re.sub(r'(\d)\.(\d{3})(?!\d)', r'\1\2', t)
    t = re.sub(r'(\d)\.(\d{3})(?!\d)', r'\1\2', t)
    t = re.sub(r'(\d)\s*%', r'\1 phần trăm', t)
    t = re.sub(r'(\d)\s*[–-]\s*(\d)', r'\1 đến \2', t)
    t = t.replace('…', ', ').replace('...', ', ')
    t = re.sub(r'\s*[–—]\s*', ', ', t)
    t = t.replace('&', ' và ')
    t = re.sub(r'["“”\[\]{}<>#|_~^@*()==]', ' ', t)
    t = _restore_tags(t, saved)
    t = re.sub(r'\s*,\s*([.!?])', r'\1', t)
    t = re.sub(r'(\s*,\s*){2,}', ', ', t)
    return re.sub(r'\s+', ' ', t).strip(' ,')


# ---------------- VieNeu-TTS v3 Turbo 48kHz + Acoustic Consistency Guard ----------------
def _write_wav_pcm16(path, wav, sr=SR):
    arr = np.clip(np.asarray(wav, dtype=np.float32).reshape(-1), -0.999, 0.999)
    try:
        import soundfile as sf
        sf.write(path, arr, sr, subtype='PCM_16')
    except Exception:
        wavfile.write(path, sr, np.clip(arr * 32767.0, -32767, 32767).astype(np.int16))


def _read_wav_float(path):
    try:
        import soundfile as sf
        data, sr = sf.read(path, dtype='float32', always_2d=False)
        if getattr(data, 'ndim', 1) > 1:
            data = data.mean(axis=1)
        return np.asarray(data, dtype=np.float32), int(sr)
    except Exception:
        r, x = wavfile.read(path)
        scale = 32768.0 if x.dtype == np.int16 else 2147483648.0 if x.dtype == np.int32 else 1.0
        x = x.astype(np.float32) / scale
        if x.ndim > 1:
            x = x.mean(1)
        return x, int(r)


def _resample(x, orig_sr, target_sr=SR):
    x = np.asarray(x, dtype=np.float32).reshape(-1)
    if orig_sr == target_sr or x.size == 0:
        return x
    try:
        import soxr
        return soxr.resample(x, orig_sr, target_sr).astype(np.float32)
    except Exception:
        k = gcd(orig_sr, target_sr)
        return resample_poly(x, target_sr // k, orig_sr // k).astype(np.float32)


def resolve_vieneu_voice(tts, wanted):
    wanted = (wanted or '').strip()
    if not wanted or wanted.lower() in ('default', 'auto'):
        wanted = 'Hải Đăng'
    for old_n, new_n in LEGACY_VOICE_ALIASES.items():
        if wanted.lower() == old_n.lower():
            wanted = new_n
            break
    items = list(tts.list_preset_voices())
    pairs = [(str(it[0]), str(it[1])) if isinstance(it, (list, tuple)) and len(it) >= 2 else (str(it), str(it)) for it in items]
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
    return next((vid for _, vid in pairs if 'hải đăng' in vid.lower() or 'thiện minh' in vid.lower()), ids[0])


def count_vietnamese_syllables(text):
    clean = strip_tts_tags(text)
    words = re.findall(r'[A-Za-zÀ-ỹ0-9]+', clean)
    total = 0
    for w in words:
        if w.isascii() and len(w) > 4:
            total += max(1, len(re.findall(r'[aeiouy]+', w.lower())))
        else:
            total += 1
    return max(1, total)


def measure_edge_silence(wav, sr=SR, thresh_db=-46.0):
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
    return int(above[0]) * win, n_samp - (int(above[-1]) + 1) * win


def trim_excess_dead_air(wav, sr=SR, thresh_db=-48.0, max_lead_s=0.04, max_tail_s=0.10, fade_s=0.010):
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


def measure_active_speech_rms(wav, sr=SR, floor_linear=0.012):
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


def measure_acoustic_profile(wav, sr=SR):
    wav = np.asarray(wav, dtype=np.float32).reshape(-1)
    if wav.size < int(0.18 * sr):
        return None
    active_rms = measure_active_speech_rms(wav, sr=sr)
    if active_rms < 1e-5:
        return None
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
                voiced_f0 = f0[:m][e16[:m] > e_thr]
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
        'f0_med': round(f0_med, 2),
        'active_rms': round(active_rms, 6),
        'centroid': round(cent_med, 1),
        'active_dur': round(active_dur, 3),
    }


def _update_anchor(anchor, prof, sps):
    if not prof:
        return anchor
    if anchor is None:
        return {'f0_med': prof.get('f0_med', 0.0), 'centroid': prof.get('centroid', 0.0), 'sps': round(float(sps), 3)}
    out = dict(anchor)
    if prof.get('f0_med', 0.0) > 0:
        out['f0_med'] = round(0.85 * out['f0_med'] + 0.15 * prof['f0_med'], 2) if out.get('f0_med', 0.0) > 0 else prof['f0_med']
    if prof.get('centroid', 0.0) > 0:
        out['centroid'] = round(0.85 * out['centroid'] + 0.15 * prof['centroid'], 1) if out.get('centroid', 0.0) > 0 else prof['centroid']
    if sps > 0:
        out['sps'] = round(0.85 * out['sps'] + 0.15 * sps, 3) if out.get('sps', 0.0) > 0 else round(sps, 3)
    return out


def _has_trailing_babble(wav, sr, text):
    if _NATIVE_CUE_RE.search(text or ''):
        return False
    sents = [s for s in _SENTENCE_SPLIT_RE.split(strip_tts_tags(text or '')) if s.strip()]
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
            if (i - run_start) >= 21 and (run_start / float(n_win)) >= 0.60 and 0.06 <= ((n_win - i) * 0.02) <= 0.85:
                return True
            run_start = -1
    return False


def evaluate_take_quality(wav, sr, text, anchor=None):
    wav = np.asarray(wav, dtype=np.float32).reshape(-1)
    if wav.size < int(0.12 * sr) or float(np.max(np.abs(wav))) < 1e-4:
        return True, 99.0, 'empty_or_silent', None, 0.0
    prof = measure_acoustic_profile(wav, sr=sr)
    if prof is None:
        return True, 99.0, 'unmeasurable', None, 0.0
    syl = count_vietnamese_syllables(text)
    cue_count = len(_NATIVE_CUE_RE.findall(text or ''))
    n_sents = max(1, len([s for s in _SENTENCE_SPLIT_RE.split(strip_tts_tags(text or '')) if s.strip()]))
    eff_dur = max(0.15, prof['active_dur'] - cue_count * 0.55 - (n_sents - 1) * 0.32)
    sps = syl / eff_dur
    if _has_trailing_babble(wav, sr, text):
        return True, 14.0, 'trailing_babble_island', prof, sps

    ideal_sps = anchor.get('sps') if anchor and anchor.get('sps', 0) > 0 else 4.5
    rate_dist = abs(sps - ideal_sps)
    has_pause = any(ch in (text or '') for ch in (',', ';', ':')) or n_sents >= 2
    min_sps = 1.8 if syl <= 4 else (2.3 if has_pause else 2.7)
    max_sps = 8.5 if syl <= 4 else 7.3
    if sps < min_sps:
        return True, rate_dist + 6.0, f'too_slow ({sps:.2f} syl/s)', prof, sps
    if sps > max_sps:
        return True, rate_dist + 6.0, f'too_fast ({sps:.2f} syl/s)', prof, sps

    f0_semi = sps_rel = cent_rel = 0.0
    if anchor:
        a_f0, a_sps, a_cent = float(anchor.get('f0_med') or 0.0), float(anchor.get('sps') or 0.0), float(anchor.get('centroid') or 0.0)
        if a_f0 > 0 and prof['f0_med'] > 0:
            f0_semi = abs(12.0 * math.log2(prof['f0_med'] / a_f0))
        if a_sps > 0:
            sps_rel = abs(sps - a_sps) / a_sps
        if a_cent > 0 and prof['centroid'] > 0:
            cent_rel = abs(prof['centroid'] - a_cent) / a_cent

    score = (f0_semi * 2.2) + (sps_rel * 4.0) + (cent_rel * 2.0) + (rate_dist * 0.35)
    if anchor:
        if f0_semi > 1.40:
            return True, score + 3.0, f'pitch_shift ({f0_semi:.2f} st)', prof, sps
        if sps_rel > 0.24:
            return True, score + 2.5, f'pace_shift ({int(sps_rel * 100)}%)', prof, sps
        if cent_rel > 0.28:
            return True, score + 2.0, f'timbre_shift ({int(cent_rel * 100)}%)', prof, sps
    return False, score, 'ok', prof, sps


def apply_gain_transparent(wav, gain_db):
    if wav.size == 0 or abs(gain_db) < 0.05:
        return wav.astype(np.float32, copy=False)
    out = wav.astype(np.float32) * (10.0 ** (float(gain_db) / 20.0))
    if float(np.max(np.abs(out))) > 0.92:
        out = np.where(np.abs(out) > 0.88, np.sign(out) * (0.88 + 0.08 * np.tanh((np.abs(out) - 0.88) / 0.14)), out)
    return out.astype(np.float32)


def apply_time_stretch(wav, sr, rate):
    rate = float(rate)
    if abs(rate - 1.0) < 0.025 or wav.size == 0:
        return wav
    rate = max(0.75, min(1.35, rate))
    in_tmp = tempfile.NamedTemporaryFile(suffix='.wav', delete=False)
    out_tmp = tempfile.NamedTemporaryFile(suffix='.wav', delete=False)
    in_p, out_p = in_tmp.name, out_tmp.name
    in_tmp.close()
    out_tmp.close()
    try:
        _write_wav_pcm16(in_p, wav, sr)
        subprocess.run([FF, '-y', '-v', 'error', '-i', in_p, '-af', f'atempo={rate:.4f}',
                        '-ar', str(sr), '-ac', '1', '-c:a', 'pcm_s16le', out_p],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
        stretched, _ = _read_wav_float(out_p)
        return stretched
    except Exception:
        return wav
    finally:
        for p in (in_p, out_p):
            if os.path.exists(p):
                try:
                    os.remove(p)
                except Exception:
                    pass


def level_scene_clips(clips, sr=SR, target_rms=0.13):
    if not clips:
        return []
    rms_vals = [measure_active_speech_rms(c, sr=sr) for c in clips]
    valid = [r for r in rms_vals if r > 1e-5]
    if not valid:
        return clips
    median_rms = float(np.median(valid))
    base_db = 20.0 * math.log10(max(0.25, min(4.0, target_rms / median_rms)))
    out = []
    for c, r in zip(clips, rms_vals):
        lvl_db = 0.0
        if r > 1e-5:
            ratio = max(0.66, min(1.50, median_rms / r))
            lvl_db = 20.0 * math.log10(math.exp(0.85 * math.log(ratio)))
        out.append(apply_gain_transparent(c, lvl_db + base_db))
    return out


def apply_voice_mastering(vo, work, preset='storytelling'):
    key = (preset or 'storytelling').strip().lower()
    if key not in MASTERING_EQ_FILTERS:
        key = 'storytelling'
    af_chain, target_rms_db = MASTERING_EQ_FILTERS[key]
    if key == 'none' or not af_chain or vo.size == 0:
        return vo
    in_p = os.path.join(work, '_vo_raw.wav')
    out_p = os.path.join(work, '_vo_master.wav')
    _write_wav_pcm16(in_p, vo, SR)
    res = subprocess.run([FF, '-y', '-v', 'error', '-i', in_p, '-af', af_chain,
                          '-ar', str(SR), '-ac', '1', '-c:a', 'pcm_s16le', out_p],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if res.returncode != 0 or not os.path.exists(out_p):
        return vo
    mastered, _ = _read_wav_float(out_p)
    if target_rms_db < 0 and mastered.size > 0:
        speech_rms = measure_active_speech_rms(mastered, sr=SR)
        if speech_rms > 1e-6:
            gain = (10.0 ** (target_rms_db / 20.0)) / speech_rms
            peak = float(np.max(np.abs(mastered)))
            max_peak = 10.0 ** (-1.5 / 20.0)
            if peak * gain > max_peak:
                gain = max_peak / max(1e-7, peak)
            mastered = np.clip(mastered * min(gain, 4.0), -0.96, 0.96).astype(np.float32)
    if mastered.size > vo.size:
        mastered = mastered[: vo.size]
    elif mastered.size < vo.size:
        mastered = np.pad(mastered, (0, vo.size - mastered.size))
    return mastered


def nhip_cau(x):
    """50fps smoothed RMS envelope 0..1 — khớp chuẩn may_ve.js computeBeats()."""
    hop = SR // 50
    k = len(x) // hop
    if k < 5:
        return []
    e = np.sqrt((x[: k * hop].reshape(k, hop) ** 2).mean(1))
    e = np.convolve(e, np.ones(3) / 3.0, 'same')
    mx = float(e.max())
    if mx < 1e-4:
        return []
    return [round(float(v), 3) for v in np.clip(e / mx, 0.0, 1.0)]


def doc_giong_vieneu(loi, work, temperature=DEFAULT_TEMPERATURE, speed=1.0, quality_guard=True):
    """Tổng hợp giọng đọc VieNeu v3 Turbo 48kHz song ngữ + Acoustic Consistency Guard."""
    if os.environ.get('FAKE_TTS'):
        ra, kt = [], []
        for l in loi:
            n = int(SR * max(0.8, len(str(l.get('loi', '')).split()) / 4.4))
            t = np.arange(n, dtype=np.float32) / SR
            ra.append((np.sin(2 * np.pi * 170 * t) * 0.12 * np.abs(np.sin(t * 13))).astype(np.float32))
            kt.append({'cau': l.get('loi', ''), 'nghe': '', 'diem': 1.0, 'engine': 'fake'})
        return ra, kt

    from vieneu import Vieneu
    pa = load_phat_am()
    base_temp = max(0.50, min(0.85, float(temperature or DEFAULT_TEMPERATURE)))
    eff_speed = max(0.75, min(1.35, float(speed or 1.0)))
    max_attempts = 3 if quality_guard else 1

    log(f'Đang tải VieNeu-TTS v3 Turbo (48kHz song ngữ, temp={base_temp:.2f}, guard={"ON" if quality_guard else "OFF"})...')
    precision = os.environ.get('VIENEU_PRECISION', 'fp32')
    try:
        tts = Vieneu(precision=precision) if precision in ('fp32', 'int8') else Vieneu(precision='fp32')
    except TypeError:
        tts = Vieneu()

    voice_cache = {}
    anchor = None
    clips = []
    kt = []

    for i, item in enumerate(loi):
        raw_loi = item.get('loi', '')
        chu = clean_text_for_tts(raw_loi, pa)
        req_v = item.get('giong') or 'Hải Đăng'
        if req_v not in voice_cache:
            voice_cache[req_v] = resolve_vieneu_voice(tts, req_v)
        g = voice_cache[req_v]

        if not chu:
            clips.append(np.zeros(int(SR * 1.0), dtype=np.float32))
            kt.append({'cau': raw_loi, 'doc': '', 'diem': 1.0, 'mat_tieng': False, 'engine': f'vieneu:{g}'})
            continue

        candidates = []
        cur_temp = base_temp
        for attempt in range(max_attempts):
            try:
                wav = tts.infer(
                    text=chu,
                    voice=g,
                    temperature=cur_temp,
                    top_k=DEFAULT_TOP_K,
                    top_p=DEFAULT_TOP_P,
                    repetition_penalty=DEFAULT_REPETITION_PENALTY,
                    max_chars=DEFAULT_MAX_CHARS,
                )
                wav = np.asarray(wav, dtype=np.float32).reshape(-1)
            except Exception as e:
                log(f'  lỗi giọng câu {i + 1} lần {attempt + 1}: {e}')
                cur_temp = max(0.52, round(cur_temp - 0.04, 3))
                continue
            is_suspect, dist, reason, prof, sps = evaluate_take_quality(wav, SR, chu, anchor=anchor)
            candidates.append((is_suspect, dist, wav, reason, prof, sps))
            if not is_suspect:
                break
            cur_temp = max(0.52, round(cur_temp - 0.04, 3))

        if not candidates:
            n_sil = int(SR * max(1.0, len(chu.split()) / 4.0))
            clip = np.zeros(n_sil, dtype=np.float32)
            kt.append({'cau': raw_loi, 'doc': chu, 'diem': 0.0, 'mat_tieng': True, 'engine': f'vieneu:{g}'})
            log(f'  BỎ QUA câu {i + 1} không đọc được: {chu[:55]}')
        else:
            candidates.sort(key=lambda x: (x[0], x[1]))
            best_suspect, _, best_wav, best_reason, best_prof, best_sps = candidates[0]
            anchor = _update_anchor(anchor, best_prof, best_sps)
            clip = trim_excess_dead_air(best_wav, sr=SR)
            if abs(eff_speed - 1.0) >= 0.025:
                clip = apply_time_stretch(clip, SR, eff_speed)
            f0_val = best_prof.get('f0_med', 0.0) if best_prof else 0.0
            f0_tag = f', F0={f0_val:.0f}Hz' if f0_val > 0 else ''
            retry_tag = f' [retry={len(candidates)}:{best_reason}]' if len(candidates) > 1 or best_suspect else ''
            log(f'  giọng {i + 1}/{len(loi)} {g} ({len(clip) / SR:.2f}s, {best_sps:.1f} syl/s{f0_tag}){retry_tag}: {chu[:55]}')
            kt.append({
                'cau': raw_loi,
                'doc': chu,
                'nghe': '',
                'diem': 0.72 if best_suspect else 1.0,
                'mat_tieng': False,
                'attempts': len(candidates),
                'quality_reason': best_reason,
                'sps': round(best_sps, 2),
                'f0_hz': f0_val,
                'engine': f'vieneu:{g}',
            })
        clips.append(clip)

    return level_scene_clips(clips, sr=SR), kt


# ---------------- hiệu ứng âm thanh chuẩn Stay Growth / VOX (48kHz) ----------------
def _pink(n, seed=11):
    rng = np.random.default_rng(seed)
    x = rng.standard_normal(n).astype(np.float64)
    X = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(n, d=1.0 / SR)
    X /= (np.maximum(freqs, 40.0) ** 0.72)
    y = np.fft.irfft(X, n=n)
    return (y / (np.std(y) + 1e-9)).astype(np.float32)


def sfx_type(k=0):
    n = int(0.028 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(100 + k * 17)
    x = rng.standard_normal(n).astype(np.float32)
    nyq = SR * 0.5
    lo = (1600.0 + (k % 4) * 260.0) / nyq
    hi = min(0.92, (5600.0 + (k % 3) * 450.0) / nyq)
    snap = sosfilt(butter(2, [lo, hi], btype='band', output='sos'), x).astype(np.float32)
    snap /= (np.abs(snap).max() + 1e-6)
    thump = np.sin(2 * np.pi * (310.0 + (k % 3) * 35.0) * t) * np.exp(-t * 280.0)
    env = np.minimum(1.0, t / 0.0015) * np.exp(-t * 145.0)
    y = (snap * 0.75 + thump * 0.35) * env
    return (y / (np.abs(y).max() + 1e-6) * 0.20).astype(np.float32)


def sfx_pop(k=0):
    n = int(0.072 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f0 = 330.0 + (k % 3) * 32.0
    f1 = 760.0 + (k % 3) * 48.0
    phase = 2 * np.pi * (f0 * t + 0.5 * (f1 - f0) * (t ** 2) / 0.072)
    atk = np.minimum(1.0, t / 0.003)
    body = np.sin(phase) * np.exp(-t * 52.0) * atk
    return (body / (np.abs(body).max() + 1e-6) * 0.22).astype(np.float32)


def sfx_draw():
    n = int(0.24 * SR)
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    air = _pink(n, seed=53)
    nyq = SR * 0.5
    y = sosfilt(butter(2, [750.0 / nyq, 3600.0 / nyq], btype='band', output='sos'), air).astype(np.float32)
    env = (np.maximum(0.0, t) ** 0.9) * (np.maximum(0.0, 1.0 - t) ** 1.8)
    env /= (env.max() + 1e-9)
    y = y * env
    return (y / (np.abs(y).max() + 1e-6) * 0.15).astype(np.float32)


def sfx_whoosh():
    n = int(0.26 * SR)
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    air = _pink(n, seed=31)
    nyq = SR * 0.5
    air = sosfilt(butter(2, 180.0 / nyq, btype='high', output='sos'), air).astype(np.float32)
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
        flt = sosfilt(butter(1, min(0.92, fc / nyq), btype='low', output='sos'), seg).astype(np.float32)
        w = win[:len(seg)]
        out[start:end] += flt * w
        wsum[start:end] += w
    out /= np.maximum(wsum, 1e-6)
    y = out * env
    return (y / (np.abs(y).max() + 1e-6) * 0.12).astype(np.float32)


def sfx_marker(k=0):
    n = int(0.19 * SR)
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    air = _pink(n, seed=71 + k * 13)
    nyq = SR * 0.5
    lo = (1150.0 + (k % 3) * 140.0) / nyq
    hi = min(0.92, (3450.0 + (k % 2) * 320.0) / nyq)
    stroke = sosfilt(butter(2, [lo, hi], btype='band', output='sos'), air).astype(np.float32)
    grit = sosfilt(butter(2, [1950.0 / nyq, 2450.0 / nyq], btype='band', output='sos'), air).astype(np.float32)
    env = (np.maximum(0.0, t) ** 0.55) * (np.maximum(0.0, 1.0 - t) ** 1.35)
    env /= (env.max() + 1e-9)
    y = (stroke * 0.78 + grit * 0.28) * env
    return (y / (np.abs(y).max() + 1e-6) * 0.16).astype(np.float32)


def sfx_impact():
    n = int(0.28 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    freq = 46.0 + 82.0 * np.exp(-t * 24.0)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    sub = np.sin(phase) * np.minimum(1.0, t / 0.004) * np.exp(-t * 14.5)
    thud_noise = _pink(n, seed=97)
    nyq = SR * 0.5
    thud = sosfilt(butter(2, 340.0 / nyq, btype='low', output='sos'), thud_noise).astype(np.float32)
    thud *= np.minimum(1.0, t / 0.003) * np.exp(-t * 32.0)
    y = sub * 0.85 + thud * 0.32
    return (y / (np.abs(y).max() + 1e-6) * 0.28).astype(np.float32)


def _boxcar(x, k):
    k = max(1, int(k))
    if k <= 1 or len(x) == 0:
        return x.astype(np.float32, copy=True)
    pl = k // 2
    pr = k - 1 - pl
    xp = np.pad(x.astype(np.float64), (pl, pr), mode='edge')
    cs = np.concatenate([[0.0], np.cumsum(xp)])
    return ((cs[k:] - cs[:-k]) / k).astype(np.float32)


def tron_tieng(tl, giong, nhac, vol, work, mastering='storytelling'):
    N = int(tl['T'] * SR)
    vo = np.zeros(N + SR * 4, dtype=np.float32)
    fx = np.zeros(N + SR * 4, dtype=np.float32)
    for q, x in zip(tl['noi'], giong):
        i = int(q['t'] * SR)
        m = min(len(x), len(vo) - i)
        if m > 0:
            vo[i:i + m] += x[:m]

    vo = apply_voice_mastering(vo, work, preset=mastering)

    tk = pk = mk = 0
    for a in tl['am']:
        ten = a['ten']
        if ten == 'type':
            snd = sfx_type(tk); tk += 1
        elif ten == 'pop':
            snd = sfx_pop(pk); pk += 1
        elif ten == 'draw':
            snd = sfx_draw()
        elif ten == 'whoosh':
            snd = sfx_whoosh()
        elif ten == 'marker':
            snd = sfx_marker(mk); mk += 1
        elif ten == 'impact':
            snd = sfx_impact()
        else:
            continue
        i = max(0, int(a['t'] * SR))
        m = min(len(snd), len(fx) - i)
        if m > 0:
            fx[i:i + m] += snd[:m] * float(a.get('to', 1.0))

    mu = np.zeros_like(vo)
    if nhac and nhac != 'tat':
        f = next((os.path.join(GOC, 'engine', 'assets', 'nhac', nhac + e)
                  for e in ('.m4a', '.mp3', '.wav')
                  if os.path.exists(os.path.join(GOC, 'engine', 'assets', 'nhac', nhac + e))), None)
        if f:
            raw = subprocess.run([FF, '-v', 'error', '-i', f, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
            m_arr = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
            if len(m_arr) >= SR:
                m_arr = m_arr / (np.sqrt((m_arr ** 2).mean()) + 1e-9) * 0.085 * 10 ** ((-18.0 + (vol - 50) * 0.24) / 20.0)
                mu = np.tile(m_arr, len(mu) // len(m_arr) + 1)[:len(mu)]
                env = np.sqrt(np.maximum(0.0, _boxcar(vo ** 2, int(0.05 * SR))))
                duck = np.clip(_boxcar(np.clip(env / 0.035, 0, 1), int(0.35 * SR)) * 1.6, 0, 1)
                mu *= (1.0 - 0.58 * duck)
                for drop in (tl.get('lang') or []):
                    d0 = max(0, int(float(drop.get('t0', 0)) * SR))
                    d1 = min(len(mu), int(float(drop.get('t1', 0)) * SR))
                    if d1 <= d0:
                        continue
                    fade_out = min(int(0.075 * SR), max(1, d0))
                    if fade_out > 1:
                        mu[d0 - fade_out:d0] *= np.linspace(1.0, 0.0, fade_out, dtype=np.float32)
                    mu[d0:d1] = 0.0
                    fade_in = min(int(0.65 * SR), len(mu) - d1)
                    if fade_in > 1:
                        mu[d1:d1 + fade_in] *= np.linspace(0.0, 1.0, fade_in, dtype=np.float32)
                fi = min(SR, len(mu) // 4)
                if fi > 1:
                    mu[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)

    y = (vo + fx * 0.72 + mu)[:N]
    fo = min(int(0.6 * SR), len(y) // 4)
    if fo > 0:
        y[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)
    if float(np.abs(y).max()) > 0.92:
        y = np.where(np.abs(y) > 0.88, np.sign(y) * (0.88 + 0.08 * np.tanh((np.abs(y) - 0.88) / 0.16)), y).astype(np.float32)
    p = os.path.join(work, 'tieng.wav')
    _write_wav_pcm16(p, y, SR)
    return p


# ---------------- dựng hình bằng Playwright + FFmpeg ----------------
def mo_trang(p):
    args = ['--allow-file-access-from-files', '--force-color-profile=srgb']
    try:
        b = p.chromium.launch(args=args)
    except Exception:
        b = p.chromium.launch(args=args, channel='chrome')
    pg = b.new_page()
    loi = []
    pg.on('pageerror', lambda e: loi.append(str(e)))
    pg.goto('file://' + os.path.join(HERE, 'dung.html'))
    pg.evaluate("Promise.all([500,700,800,900].map(w=>document.fonts.load(w+' 40px \"GC Chu\"','Ắ')).concat([document.fonts.load('40px \"GC Tay\"','Ắ')]))")
    return b, pg, loi


def load_anh_map(anh_ids):
    """Đọc ảnh riêng trong giay_co/anh/<id>.(jpg|png|webp) thành data URL để Canvas vẽ trực tiếp."""
    anh_dir = os.path.join(HERE, 'anh')
    out = {}
    if not os.path.isdir(anh_dir):
        return out
    for aid in anh_ids:
        for ext in ('.jpg', '.jpeg', '.png', '.webp'):
            fp = os.path.join(anh_dir, aid + ext)
            if os.path.exists(fp):
                mime = 'image/png' if ext == '.png' else 'image/webp' if ext == '.webp' else 'image/jpeg'
                b64 = base64.b64encode(open(fp, 'rb').read()).decode('ascii')
                out[aid] = f'data:{mime};base64,{b64}'
                break
    return out


def dung(job, out):
    from playwright.sync_api import sync_playwright
    t0 = time.time()
    os.makedirs(out, exist_ok=True)
    work = os.path.join(out, '_tam')
    os.makedirs(work, exist_ok=True)

    with sync_playwright() as p:
        b, pg, loi_js = mo_trang(p)
        kb = pg.evaluate('s=>{window.kb=GC.parse(s);return {ten:kb.ten,khung:kb.khung,phong_cach:kb.phong_cach,giong:kb.giong,nhac:kb.nhac,phude:kb.phude,anh:Object.keys(kb.anh||{}),bao:kb.bao,loi:GC.loiCua(kb)}}', job['script'])
        if not kb['loi']:
            raise RuntimeError('Kịch bản chưa có cảnh nào. Mỗi cảnh bắt đầu bằng "--- CẢNH: ...".')
        chosen_voice = job.get('giong') or kb.get('giong') or 'Hải Đăng'
        for l in kb['loi']:
            l['giong'] = chosen_voice
        mastering = job.get('mastering') or 'storytelling'
        speed = float(job.get('speed') or 1.0)
        temperature = float(job.get('temperature') or DEFAULT_TEMPERATURE)
        quality_guard = bool(job.get('quality_guard', True))

        log(f"Sổ tay vẽ tay: {kb['ten']} – {len(kb['loi'])} cảnh (giọng: {chosen_voice}, mastering: {mastering}, speed: {speed:.2f}x)")
        giong, kt = doc_giong_vieneu(
            kb['loi'], work,
            temperature=temperature, speed=speed, quality_guard=quality_guard,
        )
        log(f'Giọng xong sau {time.time() - t0:.0f}s')

        tl = pg.evaluate('([d,nh])=>{window.tl=GC.build(kb,d,nh);return {T:tl.T,noi:tl.noi,am:tl.am,lang:tl.lang}}',
                         [[round(len(x) / SR, 3) for x in giong], [nhip_cau(x) for x in giong]])
        nhac = job.get('nhac') if job.get('nhac') is not None else (kb['nhac'] or 'nhe_nhang')
        vol = float(job.get('nhac_vol', 28))
        phude = bool(job['phude']) if 'phude' in job else bool(kb['phude'])
        phong_cach = job.get('phong_cach') or kb.get('phong_cach') or 'vox'
        tieng_f = tron_tieng(tl, giong, nhac, vol, work, mastering=mastering)

        anh_urls = load_anh_map(kb['anh'])
        pg.evaluate("""async ([urls, phude, phongCach]) => {
          window.IMGS = {};
          await Promise.all(Object.entries(urls).map(([id, src]) => new Promise(ok => {
            const im = new Image(); im.onload = () => { window.IMGS[id] = im; ok(); }; im.onerror = ok; im.src = src;
          })));
          window.G = document.getElementById('c').getContext('2d', { alpha: false });
          window.PHUDE = phude;
          window.PHONG_CACH = phongCach;
          window.KH = t => { GC.draw(G, tl, t, { imgs: window.IMGS, phude: window.PHUDE, phong_cach: window.PHONG_CACH }); return document.getElementById('c').toDataURL('image/jpeg', 0.92); };
        }""", [anh_urls, phude, phong_cach])

        khung = job.get('khung') or kb['khung'] or 'ngang'
        if khung == 'ngang':
            ban = [('video.mp4', 1)]
        elif khung == 'doc':
            ban = [('video.mp4', 0)]
        else:
            ban = [('video.mp4', 1), ('video_doc.mp4', 0)]

        n = int(tl['T'] * FPS)
        for ten_f, ng in ban:
            pg.evaluate('n=>{const c=document.getElementById("c");c.width=n?1920:1080;c.height=n?1080:1920}', ng)
            ff = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(FPS),
                                   '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
                                   '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                                   '-c:v', 'libx264', '-crf', '19', '-preset', 'veryfast', os.path.join(work, ten_f)], stdin=subprocess.PIPE)
            for i in range(0, n, 10):
                frames = pg.evaluate('([a,b])=>{const r=[];for(let i=a;i<b;i++)r.push(KH(i/%d));return r}' % FPS, [i, min(n, i + 10)])
                for u in frames:
                    ff.stdin.write(base64.b64decode(u.split(',')[1]))
                if i % 600 == 0:
                    log(f'  hình {"ngang" if ng else "dọc"} {i}/{n} ({time.time() - t0:.0f}s)')
            ff.stdin.close()
            assert ff.wait() == 0, 'ffmpeg lỗi'

        bia_ngang = 1 if ban[0][1] == 1 else 0
        bia = pg.evaluate('ng=>{const c=document.getElementById("c");c.width=ng?1920:1080;c.height=ng?1080:1920;GC.bia(c.getContext("2d"),tl,{imgs:window.IMGS,phong_cach:window.PHONG_CACH});return c.toDataURL("image/jpeg",0.92)}', bia_ngang)
        open(os.path.join(out, 'bia.jpg'), 'wb').write(base64.b64decode(bia.split(',')[1]))
        b.close()
        if loi_js:
            raise RuntimeError('Lỗi vẽ: ' + loi_js[0])

    aac = os.path.join(work, 'tieng.m4a')
    subprocess.run([FF, '-v', 'error', '-y', '-i', tieng_f, '-ar', str(SR), '-c:a', 'aac', '-b:a', '192k', aac], check=True)
    for ten_f, _ in ban:
        subprocess.run([FF, '-v', 'error', '-y', '-i', os.path.join(work, ten_f), '-i', aac, '-map', '0:v', '-map', '1:a', '-c', 'copy', '-shortest', '-movflags', '+faststart', os.path.join(out, ten_f)], check=True)

    ten = re.sub(r'[^a-z0-9]+', '_', unicodedata.normalize('NFD', kb['ten'].lower().replace('đ', 'd')).encode('ascii', 'ignore').decode()).strip('_')[:50].strip('_') or 'giay_co'
    info = {
        'ok': True, 'loai': 'giay_co', 'title': kb['ten'], 'seconds': round(tl['T'], 1),
        'file': ten + ('_ngang_16x9.mp4' if ban[0][1] == 1 else '.mp4'),
        'file_doc': ten + '_doc_9x16.mp4' if len(ban) > 1 else '',
        'khung': khung, 'phude': phude, 'giong': chosen_voice, 'mastering': mastering,
        'script': job['script'], 'canh_bao': kb['bao'],
        'doc_chua_ro': [k for k in kt if k.get('diem', 1) < 0.8],
        'phut_dung': round((time.time() - t0) / 60, 1),
    }
    json.dump(kt, open(os.path.join(out, 'kiem_tra_giong.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return info


if __name__ == '__main__':
    job = json.load(open(sys.argv[1], encoding='utf-8'))
    out = sys.argv[2]
    os.makedirs(out, exist_ok=True)
    try:
        info = dung(job, out)
    except Exception as e:
        import traceback
        traceback.print_exc()
        info = {'ok': False, 'loai': 'giay_co', 'error': str(e)[:400]}
    json.dump(info, open(os.path.join(out, 'info.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    log(json.dumps({k: v for k, v in info.items() if k != 'script'}, ensure_ascii=False))
    sys.exit(0 if info['ok'] else 1)
