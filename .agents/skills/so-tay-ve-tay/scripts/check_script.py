# -*- coding: utf-8 -*-
"""Parse & audit a Sổ tay vẽ tay script using the real engine/may_ve.js parser.

Reports scene count, estimated duration, layout variety, anti-repetition check,
missing @assets (tranh vs vat), parser warnings, and SEO post copy status.

Usage:
  python scripts/check_script.py examples/mau_iq.txt
  python scripts/check_script.py my_script.txt --assets-dir ./custom_anh --strict
"""
from __future__ import annotations

import argparse
import json
import re
from collections import Counter
from pathlib import Path

from _common import (
    configure_utf8,
    find_asset_file,
    is_full_scene_id,
    open_canvas_page,
    read_script_input,
)
from tts_audio import find_foreign_words, load_phat_am


def inspect_script(
    script_text: str,
    extra_dirs: list[str] | None = None,
    extra_phat_am: str | None = None,
) -> dict:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        b, pg, js_errs = open_canvas_page(p)
        try:
            data = pg.evaluate(
                """s => {
                  const kb = GC.parse(s);
                  const tl = GC.build(kb);
                  const post = GC.baiDang(kb, kb.khung);
                  return {
                    ten: kb.ten,
                    khung: kb.khung,
                    phong_cach: kb.phong_cach,
                    giong: kb.giong,
                    nhac: kb.nhac,
                    phude: kb.phude,
                    bao: kb.bao || [],
                    anh: kb.anh || {},
                    anhTranh: kb.anhTranh || {},
                    estimated_seconds: tl.T,
                    canh: kb.canh.map((c, i) => ({
                      idx: i + 1,
                      kieu: c.kieu,
                      mode: c.kieu === 'tranh' && c.items && c.items.mode ? c.items.mode : '',
                      loi: c.loi,
                      hien: c.hienRaw,
                      words: (c.loi || '').trim().split(/\\s+/).filter(Boolean).length,
                    })),
                    post: {
                      tuAI: !!post.tuAI,
                      has_yt: !!post.yt,
                      has_tt: !!post.tt,
                      has_fb: !!post.fb,
                      has_ghim: !!post.ghim,
                    },
                  };
                }""",
                script_text,
            )
        finally:
            b.close()

    if js_errs:
        raise RuntimeError("JS parser error: " + js_errs[0])

    scenes = data["canh"]
    layouts = [c["kieu"] for c in scenes]
    layout_counts = dict(Counter(layouts))
    tranh_modes = dict(Counter(c["mode"] for c in scenes if c.get("mode")))

    # Anti-repetition, syntax & pronunciation hygiene checks
    issues: list[str] = []
    pronunciation_warnings: list[dict] = []
    pa = load_phat_am(extra_phat_am)
    for i in range(2, len(layouts)):
        if layouts[i] == layouts[i - 1] == layouts[i - 2]:
            issues.append(f"Scenes #{i-1}-#{i+1} repeat layout '{layouts[i]}' 3 times in a row.")
    if len(scenes) >= 7 and len(layout_counts) < 5:
        issues.append(f"Low layout variety: only {len(layout_counts)} distinct layouts across {len(scenes)} scenes (aim for 8-12).")
    if len(scenes) >= 24 and len(layout_counts) < 10:
        issues.append(f"Long video ({len(scenes)} scenes) uses only {len(layout_counts)} distinct layouts — mix in chương, báo chí, bảng ghim, trích dẫn, dòng thời gian, bộ đếm to prevent fatigue.")
    for c in scenes:
        if not c["loi"].strip():
            issues.append(f"Scene #{c['idx']} ({c['kieu']}) has empty LỜI narration.")
        else:
            foreign = find_foreign_words(c["loi"], pa)
            if foreign:
                pronunciation_warnings.append({"scene": c["idx"], "words": foreign})
        # Catch custom assets (non-builtin) referenced without '@' outside [...] brackets
        hien_no_brackets = re.sub(r"\[[^\]]+\]", " ", c["hien"] or "")
        for m in re.finditer(r"(?<![@a-z0-9_])([a-z][a-z0-9_]{2,})\s*(?=:|\||$)", hien_no_brackets):
            cand = m.group(1).lower()
            if cand not in data["anh"] and find_asset_file(cand, extra_dirs):
                issues.append(f"Scene #{c['idx']} ({c['kieu']}) uses custom asset '{cand}' without '@' prefix (write '@{cand}').")

    present: list[dict] = []
    missing: list[dict] = []
    for aid, desc in data["anh"].items():
        rx = re.compile(rf"@?\b{re.escape(aid)}\b", re.I)
        used_in = [c["idx"] for c in scenes if rx.search(c["hien"] or "")]
        kind = "tranh" if (data["anhTranh"].get(aid) or is_full_scene_id(aid)) else "vat"
        fp = find_asset_file(aid, extra_dirs)
        if fp:
            present.append({"id": aid, "kind": kind, "file": str(fp), "scenes": used_in})
        else:
            missing.append({"id": aid, "kind": kind, "desc": desc, "scenes": used_in})

    return {
        "ok": len(scenes) > 0 and len(missing) == 0,
        "title": data["ten"],
        "khung": data["khung"],
        "phong_cach": data["phong_cach"],
        "giong": data["giong"],
        "nhac": data["nhac"],
        "phude": data["phude"],
        "scene_count": len(scenes),
        "total_words": sum(c["words"] for c in scenes),
        "estimated_seconds": round(float(data["estimated_seconds"]), 1),
        "distinct_layouts": len(layout_counts),
        "layout_counts": layout_counts,
        "tranh_modes": tranh_modes,
        "assets_present_count": len(present),
        "assets_missing": missing,
        "parser_warnings": data["bao"],
        "director_issues": issues,
        "pronunciation_warnings": pronunciation_warnings,
        "post_copy": data["post"],
        "scenes": scenes,
    }


def main() -> int:
    configure_utf8()
    ap = argparse.ArgumentParser(description="Validate a Sổ tay vẽ tay script and detect missing assets.")
    ap.add_argument("script", help="Path to .txt script or job.json")
    ap.add_argument("--assets-dir", action="append", default=[], help="Extra asset directory to search before engine/anh")
    ap.add_argument("--phat-am", default=None, help="Optional extra JSON pronunciation dictionary")
    ap.add_argument("--strict", action="store_true", help="Exit 1 if any assets are missing or scenes == 0")
    ap.add_argument("--brief", action="store_true", help="Omit per-scene details from JSON output")
    args = ap.parse_args()

    script_text, _ = read_script_input(args.script)
    report = inspect_script(script_text, extra_dirs=args.assets_dir, extra_phat_am=args.phat_am)
    if args.brief:
        report.pop("scenes", None)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if args.strict and (report["scene_count"] == 0 or report["assets_missing"]):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
