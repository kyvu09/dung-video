# -*- coding: utf-8 -*-
"""Standalone end-to-end video renderer for Sổ tay vẽ tay (VOX / Documentary / Watercolor).

Usage:
  python scripts/render.py script.txt -o out/my_video
  python scripts/render.py script.txt -o out/my_video --tts edge --khung ngang --style vox
  python scripts/render.py script.txt -o out/my_video --tts vieneu --voice "Hải Đăng"
  python scripts/render.py script.txt -o out/my_video --tts fake --fps 15   # fast dry run
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

from _common import (
    configure_utf8,
    load_anh_map,
    log,
    open_canvas_page,
    read_script_input,
    slugify,
)
from tts_audio import DEFAULT_TEMPERATURE, FF, SR, mix_audio, nhip_cau, synthesize_lines


def _write_post_markdown(out_dir: Path, title: str, post: dict) -> Path:
    md_path = out_dir / "bai_dang.md"
    lines = [
        f"# Bài đăng & SEO — {title}",
        "",
        "## YouTube",
        "```text",
        (post.get("yt") or "").strip(),
        "```",
        "",
        "## TikTok",
        "```text",
        (post.get("tt") or "").strip(),
        "```",
        "",
        "## Facebook",
        "```text",
        (post.get("fb") or "").strip(),
        "```",
        "",
        "## Bình luận ghim",
        f"> {(post.get('ghim') or '').strip()}",
        "",
    ]
    md_path.write_text("\n".join(lines), encoding="utf-8")
    return md_path


def render_video(
    script_path: str | Path,
    out_dir: str | Path,
    tts_engine: str = "vieneu",
    voice_override: str | None = None,
    rate: str = "+0%",
    khung_override: str | None = None,
    style_override: str | None = None,
    nhac_override: str | None = None,
    nhac_vol: float | None = None,
    phude_override: bool | None = None,
    fps: int = 30,
    extra_dirs: list[str] | None = None,
    use_whisper: bool = False,
    so_luot: int = 1,
    temperature: float = DEFAULT_TEMPERATURE,
    speed: float = 1.0,
    mastering: str = "storytelling",
    ref_audio: str | Path | None = None,
    quality_guard: bool = True,
    extra_phat_am: str | Path | None = None,
    allow_missing: bool = False,
    keep_temp: bool = False,
) -> dict:
    from playwright.sync_api import sync_playwright

    if not shutil.which(FF):
        raise RuntimeError(f"FFmpeg executable '{FF}' not found on PATH.")

    t0 = time.time()
    script_text, job = read_script_input(script_path)
    out = Path(out_dir).resolve()
    out.mkdir(parents=True, exist_ok=True)
    work = out / "_tam"
    work.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        b, pg, loi_js = open_canvas_page(p)
        try:
            kb = pg.evaluate(
                """s => {
                  window.kb = GC.parse(s);
                  return {
                    ten: kb.ten,
                    khung: kb.khung,
                    phong_cach: kb.phong_cach,
                    giong: kb.giong,
                    nhac: kb.nhac,
                    phude: kb.phude,
                    anh: Object.keys(kb.anh || {}),
                    bao: kb.bao || [],
                    loi: GC.loiCua(kb),
                  };
                }""",
                script_text,
            )
            if not kb["loi"]:
                raise RuntimeError("Kịch bản chưa có cảnh nào. Mỗi cảnh phải bắt đầu bằng '--- CẢNH: ...'.")

            anh_urls, missing_assets = load_anh_map(kb["anh"], extra_dirs)
            if missing_assets and not allow_missing:
                raise RuntimeError(
                    f"Thiếu {len(missing_assets)} ảnh minh họa: {', '.join('@' + m for m in missing_assets)}. "
                    "Hãy chạy scripts/tim_anh.py hoặc tạo ảnh + scripts/matte.py trước khi render (hoặc dùng --allow-missing)."
                )
            if missing_assets:
                log(f"CẢNH BÁO: đang render với {len(missing_assets)} ảnh thiếu: {', '.join(missing_assets)}")

            chosen_voice = voice_override or job.get("giong") or kb["giong"] or "Hải Đăng"
            for l in kb["loi"]:
                l["giong"] = chosen_voice

            log(
                f"Sổ tay vẽ tay: {kb['ten']} — {len(kb['loi'])} cảnh "
                f"(TTS: {tts_engine}, giọng: {Path(ref_audio).name if ref_audio else chosen_voice}, mastering: {mastering})"
            )
            giong, kt = synthesize_lines(
                kb["loi"],
                work,
                engine=tts_engine,
                rate=rate,
                use_whisper=use_whisper,
                so_luot=so_luot,
                extra_phat_am=extra_phat_am,
                temperature=temperature,
                speed=speed,
                ref_audio=ref_audio,
                quality_guard=quality_guard,
            )
            log(f"Giọng đọc xong sau {time.time() - t0:.1f}s")

            durs = [round(len(x) / SR, 3) for x in giong]
            nhips = [nhip_cau(x) for x in giong]
            tl = pg.evaluate(
                """([d, nh]) => {
                  window.tl = GC.build(window.kb, d, nh);
                  return { T: tl.T, noi: tl.noi, am: tl.am, lang: tl.lang };
                }""",
                [durs, nhips],
            )

            nhac = nhac_override if nhac_override is not None else (job.get("nhac") if job.get("nhac") is not None else (kb["nhac"] or "nhe_nhang"))
            vol = float(nhac_vol if nhac_vol is not None else job.get("nhac_vol", 28))
            phude = phude_override if phude_override is not None else (bool(job["phude"]) if "phude" in job else bool(kb["phude"]))
            phong_cach = style_override or job.get("phong_cach") or kb.get("phong_cach") or "vox"
            khung = khung_override or job.get("khung") or kb["khung"] or "ngang"

            tieng_wav = mix_audio(tl, giong, nhac, vol, work, mastering=mastering)
            log(f"Trộn âm thanh (Mastering '{mastering}' + SFX + BGM '{nhac}' + Silence Drop) xong sau {time.time() - t0:.1f}s")

            pg.evaluate(
                """async ([urls, phude, phongCach]) => {
                  window.IMGS = {};
                  await Promise.all(Object.entries(urls).map(([id, src]) => new Promise(ok => {
                    const im = new Image();
                    im.onload = () => { window.IMGS[id] = im; ok(); };
                    im.onerror = ok;
                    im.src = src;
                  })));
                  window.G = document.getElementById('c').getContext('2d', { alpha: false });
                  window.PHUDE = phude;
                  window.PHONG_CACH = phongCach;
                  window.KH = t => {
                    GC.draw(window.G, window.tl, t, { imgs: window.IMGS, phude: window.PHUDE, phong_cach: window.PHONG_CACH });
                    return document.getElementById('c').toDataURL('image/jpeg', 0.92);
                  };
                }""",
                [anh_urls, phude, phong_cach],
            )

            slug = slugify(kb["ten"])
            if khung == "ngang":
                ban = [(f"{slug}_ngang_16x9.mp4", 1)]
            elif khung == "doc":
                ban = [(f"{slug}_doc_9x16.mp4", 0)]
            else:
                ban = [(f"{slug}_ngang_16x9.mp4", 1), (f"{slug}_doc_9x16.mp4", 0)]

            total_frames = max(1, int(tl["T"] * fps))
            for ten_f, is_wide in ban:
                pg.evaluate(
                    "w => { const c = document.getElementById('c'); c.width = w ? 1920 : 1080; c.height = w ? 1080 : 1920; }",
                    is_wide,
                )
                vid_tmp = work / ten_f
                ff = subprocess.Popen(
                    [
                        FF, "-v", "error", "-y",
                        "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(fps), "-i", "-",
                        "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
                        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                        "-c:v", "libx264", "-crf", "19", "-preset", "veryfast",
                        str(vid_tmp),
                    ],
                    stdin=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                )
                assert ff.stdin is not None
                for i in range(0, total_frames, 10):
                    frames = pg.evaluate(
                        f"([a, b]) => {{ const r = []; for (let i = a; i < b; i++) r.push(KH(i / {fps})); return r; }}",
                        [i, min(total_frames, i + 10)],
                    )
                    for u in frames:
                        ff.stdin.write(base64.b64decode(u.split(",", 1)[1]))
                    if i % 300 == 0 or i + 10 >= total_frames:
                        log(f"  khung {'16:9' if is_wide else '9:16'} {min(total_frames, i + 10)}/{total_frames} ({time.time() - t0:.0f}s)")
                ff.stdin.close()
                err_out = ff.stderr.read().decode("utf-8", errors="replace") if ff.stderr else ""
                rc = ff.wait()
                if rc != 0:
                    raise RuntimeError(f"FFmpeg video encode failed (rc={rc}): {err_out[:300]}")

            bia_ngang = 1 if ban[0][1] == 1 else 0
            bia = pg.evaluate(
                """ng => {
                  const c = document.getElementById('c');
                  c.width = ng ? 1920 : 1080; c.height = ng ? 1080 : 1920;
                  GC.bia(c.getContext('2d', { alpha: false }), window.tl, { imgs: window.IMGS, phong_cach: window.PHONG_CACH });
                  return c.toDataURL('image/jpeg', 0.92);
                }""",
                bia_ngang,
            )
            bia_path = out / "bia.jpg"
            bia_path.write_bytes(base64.b64decode(bia.split(",", 1)[1]))

            post_copy = pg.evaluate("k => GC.baiDang(window.kb, k)", khung)
        finally:
            b.close()

        if loi_js:
            raise RuntimeError("Lỗi vẽ Canvas: " + loi_js[0])

    aac_path = work / "tieng.m4a"
    subprocess.run(
        [FF, "-v", "error", "-y", "-i", str(tieng_wav), "-ar", str(SR), "-c:a", "aac", "-b:a", "192k", str(aac_path)],
        check=True,
    )
    output_videos: list[str] = []
    for ten_f, _ in ban:
        final_mp4 = out / ten_f
        subprocess.run(
            [FF, "-v", "error", "-y", "-i", str(work / ten_f), "-i", str(aac_path), "-map", "0:v", "-map", "1:a", "-c", "copy", "-shortest", "-movflags", "+faststart", str(final_mp4)],
            check=True,
        )
        output_videos.append(str(final_mp4))

    md_path = _write_post_markdown(out, kb["ten"], post_copy)
    kt_path = out / "kiem_tra_giong.json"
    kt_path.write_text(json.dumps(kt, ensure_ascii=False, indent=2), encoding="utf-8")

    info = {
        "ok": True,
        "loai": "so_tay_ve_tay",
        "title": kb["ten"],
        "seconds": round(float(tl["T"]), 1),
        "fps": fps,
        "khung": khung,
        "phong_cach": phong_cach,
        "tts_engine": tts_engine,
        "giong": chosen_voice,
        "nhac": nhac,
        "phude": phude,
        "videos": output_videos,
        "bia": str(bia_path),
        "bai_dang": str(md_path),
        "missing_assets": missing_assets,
        "canh_bao": kb["bao"],
        "doc_chua_ro": [k for k in kt if k.get("diem", 1) < 0.8],
        "render_seconds": round(time.time() - t0, 1),
    }
    (out / "info.json").write_text(json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8")

    if not keep_temp:
        shutil.rmtree(work, ignore_errors=True)

    return info


def main() -> int:
    configure_utf8()
    ap = argparse.ArgumentParser(description="Render a Sổ tay vẽ tay video from a .txt script or job.json.")
    ap.add_argument("script", help="Path to .txt script or job.json")
    ap.add_argument("-o", "--out", required=True, help="Output folder for MP4, bia.jpg, bai_dang.md, info.json")
    ap.add_argument("--tts", choices=["vieneu", "edge", "fake"], default="vieneu", help="TTS engine (default: vieneu)")
    ap.add_argument("--voice", default=None, help="Voice preset (default: 'Hải Đăng'; e.g. 'Thiện Minh', 'Ngọc Huyền')")
    ap.add_argument("--ref-audio", default=None, help="Optional 4-8s reference WAV/MP3 for VieNeu voice cloning")
    ap.add_argument("--temperature", type=float, default=DEFAULT_TEMPERATURE, help=f"VieNeu sampling temperature (default: {DEFAULT_TEMPERATURE})")
    ap.add_argument("--speed", type=float, default=1.0, help="VieNeu speech speed multiplier via clean WSOLA atempo (default: 1.0)")
    ap.add_argument("--mastering", choices=["natural", "storytelling", "short_punchy", "raw", "none"], default="storytelling", help="Transparent vocal mastering preset (default: storytelling)")
    ap.add_argument("--so-luot", type=int, default=1, help="VieNeu Best-of-N clean takes per line (default: 1; Acoustic Guard auto-retries outliers up to 3x)")
    ap.add_argument("--no-quality-guard", action="store_true", help="Disable Acoustic Consistency Guard (F0 pitch/pace/timbre lock)")
    ap.add_argument("--whisper", action="store_true", help="Enable optional Whisper tie-breaking (slow on CPU; Acoustic Guard is on by default)")
    ap.add_argument("--no-whisper", action="store_true", help="Explicitly disable Whisper (already off by default)")
    ap.add_argument("--phat-am", default=None, help="Optional extra JSON pronunciation dictionary")
    ap.add_argument("--rate", default="+0%", help="Edge-TTS speaking rate (e.g. '+5%%', '-5%%')")
    ap.add_argument("--khung", choices=["ngang", "doc", "ca_hai"], default=None, help="Override aspect ratio")
    ap.add_argument("--style", choices=["vox", "chan_that", "mau_nuoc"], default=None, help="Override visual style")
    ap.add_argument("--nhac", default=None, help="BGM track (nhe_nhang|tram_lang|tuoi_sang|tat|path/to/file)")
    ap.add_argument("--nhac-vol", type=float, default=None, help="BGM volume 0-100 (default: 28)")
    ap.add_argument("--phude", dest="phude", action="store_true", default=None, help="Enable bottom subtitles")
    ap.add_argument("--no-phude", dest="phude", action="store_false", help="Disable bottom subtitles")
    ap.add_argument("--fps", type=int, default=30, help="Frames per second (default: 30)")
    ap.add_argument("--assets-dir", action="append", default=[], help="Extra asset folder searched before engine/anh")
    ap.add_argument("--allow-missing", action="store_true", help="Render even if some @assets are missing")
    ap.add_argument("--keep-temp", action="store_true", help="Keep intermediate _tam/ folder")
    args = ap.parse_args()

    try:
        info = render_video(
            args.script,
            args.out,
            tts_engine=args.tts,
            voice_override=args.voice,
            rate=args.rate,
            khung_override=args.khung,
            style_override=args.style,
            nhac_override=args.nhac,
            nhac_vol=args.nhac_vol,
            phude_override=args.phude,
            fps=args.fps,
            extra_dirs=args.assets_dir,
            use_whisper=bool(args.whisper and not args.no_whisper),
            so_luot=args.so_luot,
            temperature=args.temperature,
            speed=args.speed,
            mastering=args.mastering,
            ref_audio=args.ref_audio,
            quality_guard=not args.no_quality_guard,
            extra_phat_am=args.phat_am,
            allow_missing=args.allow_missing,
            keep_temp=args.keep_temp,
        )
    except Exception as exc:
        import traceback
        traceback.print_exc()
        err_info = {"ok": False, "loai": "so_tay_ve_tay", "error": str(exc)}
        out = Path(args.out)
        out.mkdir(parents=True, exist_ok=True)
        (out / "info.json").write_text(json.dumps(err_info, ensure_ascii=False, indent=2), encoding="utf-8")
        log(json.dumps(err_info, ensure_ascii=False))
        return 1

    log(json.dumps(info, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
