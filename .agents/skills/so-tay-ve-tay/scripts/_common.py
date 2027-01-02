# -*- coding: utf-8 -*-
"""Shared paths, asset loading, and Playwright helpers for the so-tay-ve-tay skill."""
from __future__ import annotations

import base64
import json
import os
import re
import sys
import unicodedata
from pathlib import Path
from typing import Iterable

SCRIPTS_DIR = Path(__file__).resolve().parent
SKILL_DIR = SCRIPTS_DIR.parent
ENGINE_DIR = SKILL_DIR / "engine"
ANH_DIR = ENGINE_DIR / "anh"
NHAC_DIR = ENGINE_DIR / "nhac"
FONTS_DIR = ENGINE_DIR / "fonts"
PHAT_AM_PATH = ENGINE_DIR / "phat_am.json"
DUNG_HTML = ENGINE_DIR / "dung.html"
VENV_DIR = SKILL_DIR / ".venv"

IMG_EXTS = (".webp", ".png", ".jpg", ".jpeg")


def configure_utf8() -> None:
    """Ensure UTF-8 output on Windows consoles so Vietnamese text never crashes."""
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def log(*args) -> None:
    print(*args, flush=True)


def load_dotenv_if_any() -> None:
    """Load optional .env files (CWD and skill root) without overwriting existing env vars."""
    candidates = [Path.cwd() / ".env", SKILL_DIR / ".env"]
    for fp in candidates:
        if not fp.is_file():
            continue
        try:
            for raw in fp.read_text(encoding="utf-8").splitlines():
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                k = k.strip()
                v = v.strip().strip('"').strip("'")
                if k and k not in os.environ:
                    os.environ[k] = v
        except Exception:
            pass


def normalize_id(raw: str) -> str:
    s = unicodedata.normalize("NFD", str(raw or "").strip().lower().replace("đ", "d"))
    s = s.encode("ascii", "ignore").decode("ascii")
    s = re.sub(r"[^a-z0-9_]+", "_", s).strip("_")
    return s[:48]


def is_full_scene_id(asset_id: str) -> bool:
    return bool(re.match(r"^(tranh|canh|boi_canh)_", str(asset_id or ""), re.I))


def slugify(text: str, default: str = "so_tay_ve_tay") -> str:
    s = unicodedata.normalize("NFD", str(text or "").lower().replace("đ", "d"))
    s = s.encode("ascii", "ignore").decode("ascii")
    s = re.sub(r"[^a-z0-9]+", "_", s)[:50].strip("_")
    return s or default


def asset_search_dirs(extra_dirs: Iterable[str | Path] | None = None) -> list[Path]:
    dirs: list[Path] = []
    if extra_dirs:
        for d in extra_dirs:
            if d:
                p = Path(d).resolve()
                if p.is_dir() and p not in dirs:
                    dirs.append(p)
    if ANH_DIR.is_dir():
        dirs.append(ANH_DIR)
    return dirs


def find_asset_file(asset_id: str, extra_dirs: Iterable[str | Path] | None = None) -> Path | None:
    aid = str(asset_id or "").strip().lower()
    if not aid:
        return None
    for folder in asset_search_dirs(extra_dirs):
        for ext in IMG_EXTS:
            fp = folder / f"{aid}{ext}"
            if fp.is_file():
                return fp
    return None


def load_anh_map(
    anh_ids: Iterable[str],
    extra_dirs: Iterable[str | Path] | None = None,
) -> tuple[dict[str, str], list[str]]:
    """Read required asset images as data URLs for direct Canvas drawing."""
    urls: dict[str, str] = {}
    missing: list[str] = []
    for aid in anh_ids:
        fp = find_asset_file(aid, extra_dirs)
        if not fp:
            missing.append(aid)
            continue
        ext = fp.suffix.lower()
        mime = (
            "image/png" if ext == ".png"
            else "image/webp" if ext == ".webp"
            else "image/jpeg"
        )
        b64 = base64.b64encode(fp.read_bytes()).decode("ascii")
        urls[aid] = f"data:{mime};base64,{b64}"
    return urls, missing


def read_script_input(input_path: str | Path) -> tuple[str, dict]:
    """Read either a raw .txt script or a job.json file."""
    p = Path(input_path)
    raw = p.read_text(encoding="utf-8")
    if p.suffix.lower() == ".json":
        job = json.loads(raw)
        if not isinstance(job, dict) or "script" not in job:
            raise ValueError(f"JSON file {p} must contain a 'script' field.")
        return str(job["script"]), job
    return raw, {"id": slugify(p.stem), "script": raw}


def open_canvas_page(playwright):
    """Launch headless Chromium on engine/dung.html and preload bundled Vietnamese fonts."""
    args = ["--allow-file-access-from-files", "--force-color-profile=srgb"]
    try:
        browser = playwright.chromium.launch(args=args)
    except Exception:
        browser = playwright.chromium.launch(args=args, channel="chrome")
    page = browser.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(DUNG_HTML.resolve().as_uri())
    page.evaluate(
        """() => Promise.all(
          [500, 700, 800, 900].map(w => document.fonts.load(w + ' 40px "GC Chu"', 'Ắ'))
          .concat([document.fonts.load('40px "GC Tay"', 'Ắ')])
        )"""
    )
    return browser, page, errors
