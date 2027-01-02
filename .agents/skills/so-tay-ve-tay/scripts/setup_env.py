# -*- coding: utf-8 -*-
"""Create/update the standalone .venv inside the so-tay-ve-tay skill folder.

Usage:
  python scripts/setup_env.py               # full setup: VieNeu-TTS + faster-whisper + Playwright + Edge-TTS
  python scripts/setup_env.py --no-vieneu   # lite setup without VieNeu-TTS / Whisper
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

from _common import SKILL_DIR, VENV_DIR, configure_utf8, log


def venv_python() -> Path:
    if os.name == "nt":
        return VENV_DIR / "Scripts" / "python.exe"
    return VENV_DIR / "bin" / "python"


def run(cmd: list[str]) -> None:
    log(">", " ".join(cmd))
    subprocess.run(cmd, check=True)


def main() -> int:
    configure_utf8()
    ap = argparse.ArgumentParser(description="Setup local Python venv for so-tay-ve-tay skill.")
    ap.add_argument("--with-vieneu", action="store_true", help="Explicitly install VieNeu-TTS (now enabled by default)")
    ap.add_argument("--no-vieneu", action="store_true", help="Skip VieNeu-TTS and faster-whisper (lite install)")
    ap.add_argument("--skip-browser", action="store_true", help="Skip `playwright install chromium`")
    args = ap.parse_args()

    ff = shutil.which(os.environ.get("FFMPEG", "ffmpeg"))
    if not ff:
        log("WARNING: ffmpeg was not found on PATH. Install ffmpeg before rendering MP4 videos.")
    else:
        log(f"Found ffmpeg: {ff}")

    py = venv_python()
    if not py.is_file():
        log(f"Creating venv at {VENV_DIR} ...")
        run([sys.executable, "-m", "venv", str(VENV_DIR)])

    run([str(py), "-m", "pip", "install", "--upgrade", "pip"])
    run([str(py), "-m", "pip", "install", "-r", str(SKILL_DIR / "requirements.txt")])

    if not args.no_vieneu:
        run([
            str(py), "-m", "pip", "install",
            "-r", str(SKILL_DIR / "requirements-vieneu.txt"),
            "--extra-index-url", "https://download.pytorch.org/whl/cpu",
        ])

    if not args.skip_browser:
        run([str(py), "-m", "playwright", "install", "chromium"])

    log("\nSetup complete!")
    log(f"Skill Python: {py}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
