# -*- coding: utf-8 -*-
"""Fast visual QA: render 1 peak keyframe per scene + thumbnail + labeled contact_sheet.jpg.

Completes in ~2-3 seconds without running TTS or FFmpeg so the Agent can inspect
every scene via read_file before committing to a full 30fps render.

Usage:
  python scripts/preview.py my_script.txt -o out/preview
  python scripts/preview.py my_script.txt -o out/preview --khung doc --style vox
"""
from __future__ import annotations

import argparse
import base64
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from _common import (
    FONTS_DIR,
    configure_utf8,
    load_anh_map,
    log,
    open_canvas_page,
    read_script_input,
)


def _load_label_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    fp = FONTS_DIR / "Montserrat.ttf"
    if fp.is_file():
        try:
            return ImageFont.truetype(str(fp), size)
        except Exception:
            pass
    return ImageFont.load_default()


def build_contact_sheet(
    scene_paths: list[tuple[int, str, Path]],
    out_path: Path,
    is_portrait: bool,
) -> Path:
    if not scene_paths:
        return out_path
    cols = 4 if is_portrait else 3
    rows = math.ceil(len(scene_paths) / cols)
    tile_w = 360 if is_portrait else 560
    tile_h = round(tile_w * (16 / 9 if is_portrait else 9 / 16))
    label_h = 34
    pad = 16

    sheet_w = pad + cols * (tile_w + pad)
    sheet_h = pad + rows * (tile_h + label_h + pad)
    sheet = Image.new("RGB", (sheet_w, sheet_h), (242, 236, 224))
    draw = ImageDraw.Draw(sheet)
    font = _load_label_font(18)

    for idx, (scene_num, kieu, img_path) in enumerate(scene_paths):
        r, c = divmod(idx, cols)
        x = pad + c * (tile_w + pad)
        y = pad + r * (tile_h + label_h + pad)

        # Header strip
        draw.rectangle([x, y, x + tile_w, y + label_h], fill=(36, 48, 60))
        draw.text((x + 10, y + 6), f"#{scene_num:02d}  {kieu}", fill=(255, 255, 255), font=font)

        im = Image.open(img_path).convert("RGB").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        sheet.paste(im, (x, y + label_h))
        draw.rectangle([x, y, x + tile_w, y + label_h + tile_h], outline=(196, 186, 168), width=2)

    sheet.save(out_path, format="JPEG", quality=88)
    return out_path


def render_preview(
    script_path: str | Path,
    out_dir: str | Path,
    khung_override: str | None = None,
    style_override: str | None = None,
    phude_override: bool | None = None,
    extra_dirs: list[str] | None = None,
) -> dict:
    from playwright.sync_api import sync_playwright

    script_text, job = read_script_input(script_path)
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        b, pg, js_errs = open_canvas_page(p)
        try:
            kb = pg.evaluate(
                """s => {
                  window.kb = GC.parse(s);
                  window.tl = GC.build(window.kb);
                  return {
                    ten: kb.ten,
                    khung: kb.khung,
                    phong_cach: kb.phong_cach,
                    phude: kb.phude,
                    anh: Object.keys(kb.anh || {}),
                    bao: kb.bao || [],
                    T: tl.T,
                    canh: tl.canh.map((c, i) => ({
                      idx: i + 1,
                      kieu: c.kieu === 'tranh' && c.items && c.items.mode ? ('tranh_' + c.items.mode) : c.kieu,
                      t0: c.t0,
                      t1: c.t1,
                      dur: c.dur,
                    })),
                  };
                }""",
                script_text,
            )
            if not kb["canh"]:
                raise RuntimeError("Script has 0 scenes. Each scene must start with '--- CẢNH: ...'.")

            anh_urls, missing = load_anh_map(kb["anh"], extra_dirs)
            khung = khung_override or job.get("khung") or kb["khung"] or "ngang"
            is_portrait = (khung == "doc")
            style = style_override or job.get("phong_cach") or kb.get("phong_cach") or "vox"
            phude = phude_override if phude_override is not None else bool(job.get("phude", kb["phude"]))
            w, h = (1080, 1920) if is_portrait else (1920, 1080)

            pg.evaluate(
                """async ([urls, w, h, phude, style]) => {
                  window.IMGS = {};
                  await Promise.all(Object.entries(urls).map(([id, src]) => new Promise(ok => {
                    const im = new Image();
                    im.onload = () => { window.IMGS[id] = im; ok(); };
                    im.onerror = ok;
                    im.src = src;
                  })));
                  const c = document.getElementById('c');
                  c.width = w; c.height = h;
                  window.G = c.getContext('2d', { alpha: false });
                  window.PHUDE = phude;
                  window.STYLE = style;
                }""",
                [anh_urls, w, h, phude, style],
            )

            scene_entries: list[tuple[int, str, Path]] = []
            for sc in kb["canh"]:
                # Peak frame where all transitions and animations have landed cleanly
                t_sample = round(sc["t0"] + min(sc["dur"] * 0.78, max(0.35, sc["dur"] - 0.14)), 3)
                data_url = pg.evaluate(
                    """t => {
                      GC.draw(window.G, window.tl, t, { imgs: window.IMGS, phude: window.PHUDE, phong_cach: window.STYLE });
                      return document.getElementById('c').toDataURL('image/jpeg', 0.90);
                    }""",
                    t_sample,
                )
                fp = out / f"scene_{sc['idx']:02d}_{sc['kieu']}.jpg"
                fp.write_bytes(base64.b64decode(data_url.split(",", 1)[1]))
                scene_entries.append((sc["idx"], sc["kieu"], fp))

            bia_url = pg.evaluate(
                """() => {
                  GC.bia(window.G, window.tl, { imgs: window.IMGS, phong_cach: window.STYLE });
                  return document.getElementById('c').toDataURL('image/jpeg', 0.92);
                }"""
            )
            bia_path = out / "bia.jpg"
            bia_path.write_bytes(base64.b64decode(bia_url.split(",", 1)[1]))
        finally:
            b.close()

    if js_errs:
        raise RuntimeError("Canvas preview JS error: " + js_errs[0])

    sheet_path = build_contact_sheet(scene_entries, out / "contact_sheet.jpg", is_portrait=is_portrait)
    return {
        "ok": True,
        "title": kb["ten"],
        "khung": "doc" if is_portrait else "ngang",
        "phong_cach": style,
        "scene_count": len(scene_entries),
        "missing_assets": missing,
        "contact_sheet": str(sheet_path),
        "bia": str(bia_path),
        "scenes": [str(fp) for _, _, fp in scene_entries],
    }


def main() -> int:
    configure_utf8()
    ap = argparse.ArgumentParser(description="Render 1 keyframe per scene + contact sheet for visual QA.")
    ap.add_argument("script", help="Path to .txt script or job.json")
    ap.add_argument("-o", "--out", required=True, help="Output directory for preview images")
    ap.add_argument("--khung", choices=["ngang", "doc"], default=None)
    ap.add_argument("--style", choices=["vox", "chan_that", "mau_nuoc"], default=None)
    ap.add_argument("--phude", dest="phude", action="store_true", default=None)
    ap.add_argument("--no-phude", dest="phude", action="store_false")
    ap.add_argument("--assets-dir", action="append", default=[])
    args = ap.parse_args()

    res = render_preview(
        args.script,
        args.out,
        khung_override=args.khung,
        style_override=args.style,
        phude_override=args.phude,
        extra_dirs=args.assets_dir,
    )
    print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
