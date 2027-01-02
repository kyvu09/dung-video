---
name: so-tay-ve-tay
description: >-
  End-to-end automated Vietnamese explainer video production in the "Sổ tay vẽ tay"
  style (VOX Paper Cutout, Documentary Photo, and Warm Watercolor Sketchbook).
  Use when the user asks to write, direct, preview, or render a Sổ tay vẽ tay /
  VOX cutout / hand-drawn explainer video (16:9 YouTube or 9:16 TikTok/Shorts)
  directly into MP4, thumbnail, and SEO social posts from a topic, outline, or script.
---

# Sổ tay vẽ tay — Automated Video Production Skill

Self-contained pipeline that turns a topic, outline, or raw script into a complete
rendered `.mp4` video (16:9, 9:16, or both), thumbnail `bia.jpg`, and SEO post copy
(`bai_dang.md`) using the bundled HTML5 Canvas engine (`engine/may_ve.js`), headless
Playwright, procedural SFX + ducked BGM + Silence Drop, FFmpeg, and Edge-TTS or
VieNeu-TTS.

All paths below are relative to this skill directory (`.agents/skills/so-tay-ve-tay/`).
Always run scripts with the skill's venv Python:
- Windows: `.venv\Scripts\python.exe`
- macOS / Linux: `.venv/bin/python`

## Prerequisites (Run Once Per Machine)

Ensure `ffmpeg` is on `PATH` and `.venv` exists. If `.venv` is missing, run:

```bash
python scripts/setup_env.py                # Full setup: VieNeu-TTS + faster-whisper + Playwright + Edge-TTS
# Optional lite install (skip VieNeu/Whisper):
python scripts/setup_env.py --no-vieneu
```

## End-to-End Workflow

### 1. Direct & Write the Script

Read [script-spec.md](./references/script-spec.md) for the exact **15 creative layouts + 4 `tranh` framing modes** syntax and
[assets-catalog.md](./references/assets-catalog.md) for the 131 bundled images.

Key directing rules:
- **100% warm light paper (`#FBF8F0`)** — never dark slides, never stick figures.
- **Choose visual style (`PHONG CÁCH:`):** `vox` (default — real photos with 4 auto-rotating framings + washi tape + cutout stickers), `chan_that` (clean documentary gallery frames), or `mau_nuoc` (soft watercolor sketchbook).
- **Anti-repetition & Long-Video Variety (15 layouts + 4 `tranh` framings):**
  - Never repeat the same layout 3 scenes in a row (ideally zero consecutive duplicates).
  - For 1–2 min videos use at least **7–9 distinct layouts**; for 3–5+ min videos use at least **11–14 distinct layouts**!
  - Insert **`chương`** dividers between major acts (~every 50–70s) to give viewers a visual breath/reset.
  - Mix in the 6 rich VOX documentary layouts (`chương`, `báo chí`, `bảng ghim`, `trích dẫn`, `dòng thời gian`, `bộ đếm`) alongside the 9 core layouts (`tranh`, `lồng chữ`, `gạch sửa`, `đường cong`, `cân nghiêng`, `tầng ẩn`, `hành trình`, `truyện tranh`, `tỉ lệ`).
  - Dedicate 30–40% of storytelling beats to **`tranh`** — either let `tranh` auto-rotate across all 4 framings (`washi` → `chia_doi` → `can_canh` → `polaroid`) OR target specific modes (`tranh chia đôi`, `tranh cận cảnh` with 3rd `| Callout`, `tranh xếp chồng` with `@a + @b + @c`).
- **Concrete visuals (for `vox` / `chan_that`):** depict the actual real-world situation in `LỜI:` (desk at night, coffee cup, street, hands on phone) — avoid abstract clichés (lighthouses, floating gears, cosmic chessboards) unless literally spoken.
- **Pacing:** alternate punchy 4–9 word scenes (~1.5–2s) with 16–24 word explanation scenes (~4–5s). Use `*...*` for coral hero scale/word-physics emphasis and `==...==` for yellow marker highlight + marker SFX.
- **Authentic bilingual Vietnamese + English pronunciation (VieNeu v3 Turbo native `sea-g2p`):**
  - Keep **natural original English spelling** in BOTH `HIỆN:` and `LỜI:` (`Michio Kaku`, `Albert Einstein`, `Big Bang`, `telomere`, `enzyme telomerase`, `robot`, `quantum`, `podcast`) — **NEVER** write crude Vietnamese phonetic transcriptions like `"Bích Beng"` or `"An bớt Anh xtanh"` because VieNeu v3 Turbo natively speaks English IPA fluently!
  - Wrap tricky multi-word English phrases or letter-by-letter acronyms in `<en>...</en>` (with spaces between acronym letters, e.g. `<en>The Diary Of A C E O</en>`, `<en>A I</en>`, `<en>U A P</en>`, `<en>U F O</en>`, `<en>Space X</en>`). Common acronyms (`AI`, `CEO`, `UFO`, `UAP`, `DNA`, `IQ`, `EQ`, `GPU`, `API`, `YouTube`, `TikTok`, `SpaceX`, `ChatGPT`, `chip`, `bit`, `qubit`) are already auto-mapped in `engine/phat_am.json`; pass `--phat-am custom.json` for domain-specific acronyms.
  - Native VieNeu non-verbal cues (`[cười]`, `[thở dài]`, `[hắng giọng]`) are supported sparingly (max 1–2× per video) and auto-stripped from subtitles.
- **Append the 4 SEO blocks** (`BÀI YOUTUBE:`, `BÀI TIKTOK:`, `BÀI FACEBOOK:`, `BÌNH LUẬN GHIM:`) after the last scene.

Save the script to a working folder (e.g. `out/<slug>/kich_ban.txt`).

### 2. Validate Script, Pronunciation & Missing Assets

Run [check_script.py](./scripts/check_script.py) (uses the real `engine/may_ve.js` parser):

```bash
.venv/Scripts/python.exe scripts/check_script.py out/<slug>/kich_ban.txt
```

Inspect the JSON output:
- Fix any `parser_warnings` or `director_issues` (e.g., repeated layouts, custom assets missing `@` prefix, empty narration).
- Check `pronunciation_warnings`: flags ONLY unmapped ALL-CAPS acronyms (e.g. `HDMI`, `NSA`) or CamelCase tokens (`FastAPI`, `MacBook`) that `sea-g2p` might misread in Vietnamese context. Map them as spaced `<en>...</en>` entries in `engine/phat_am.json` (or `--phat-am`) — normal English words (`Einstein`, `telomere`, `robot`) are handled natively and do NOT need mapping.
- Collect every entry in `assets_missing` (`kind: "tranh"` vs `kind: "vat"`).

### 3. Acquire Missing Visual Assets Automatically

Resolve every item in `assets_missing` before previewing or rendering:

- **Full scenes (`@tranh_...`) in `vox` / `chan_that` style — real photos first:**
  Use [tim_anh.py](./scripts/tim_anh.py) with 2–4 concrete English keywords (free Wikimedia + Openverse out of the box; auto-uses Unsplash / Pixabay / Pexels if keys are set in env or `.env`):
  ```bash
  # Inspect candidates first when accuracy matters:
  .venv/Scripts/python.exe scripts/tim_anh.py search "student laptop night" --limit 6
  .venv/Scripts/python.exe scripts/tim_anh.py download "<chosen_url>" --id tranh_khuya_laptop

  # Or fetch best landscape match in one command:
  .venv/Scripts/python.exe scripts/tim_anh.py fetch "coffee desk notebook" --id tranh_ban_hoc
  ```
- **Bespoke scenes (`@tranh_...`) or watercolor (`mau_nuoc`) when no real photo fits:**
  Generate a 16:9 image via `image-generator` (strictly zero text, zero letters, zero logos, zero borders), then convert & register it with [matte.py](./scripts/matte.py):
  ```bash
  .venv/Scripts/python.exe scripts/matte.py <generated.png> --id tranh_ten_canh --kind tranh
  ```
- **Isolated cutout objects (`@ma_vat`) not in [assets-catalog.md](./references/assets-catalog.md):**
  Generate a 1:1 image via `image-generator` using a prompt that enforces **ONE isolated physical object centered on a completely flat pure solid `#FFFFFF` white background, generous pure white margin, zero cast shadow on edges, zero text/letters/numbers**. Then run [matte.py](./scripts/matte.py) to run border-connected BFS white removal (preserving internal whites) and tight alpha crop:
  ```bash
  .venv/Scripts/python.exe scripts/matte.py <generated.png> --id ma_vat --kind vat
  ```
  - Pass `--out-dir out/<slug>/anh` (and `--assets-dir out/<slug>/anh` on later commands) if the asset is project-only; omit `--out-dir` to add it permanently to `engine/anh/`.

Re-run validation strictly to confirm zero missing assets:

```bash
.venv/Scripts/python.exe scripts/check_script.py out/<slug>/kich_ban.txt --strict --brief
```

### 4. Fast Visual QA (2–3 Seconds)

Before running full 30fps encoding, generate keyframes and a labeled contact sheet via [preview.py](./scripts/preview.py):

```bash
.venv/Scripts/python.exe scripts/preview.py out/<slug>/kich_ban.txt -o out/<slug>/preview
```

Inspect `out/<slug>/preview/contact_sheet.jpg` and `out/<slug>/preview/bia.jpg` with `read_file`:
- Confirm there are zero `(chưa có ảnh)` placeholders.
- Confirm text has no clipping/overlap and every photo matches its scene narration.
- If any scene looks weak, adjust the script or replace its image and re-run `preview.py`.

### 5. Render Final MP4 + Thumbnail + SEO Post Copy

Run [render.py](./scripts/render.py) (**defaults to `--tts vieneu`** — 48kHz bilingual VieNeu-TTS v3 Turbo with tight consistency sampling `temp=0.62`, Acoustic Consistency Guard for F0 pitch/pace/timbre lock, natural tail preservation, transparent storytelling mastering, and per-line caching):

```bash
# Default expressive bilingual voice (VieNeu v3 Turbo 48kHz + Acoustic Guard + Storytelling Mastering)
.venv/Scripts/python.exe scripts/render.py out/<slug>/kich_ban.txt -o out/<slug> --tts vieneu --voice "Hải Đăng"

# Optional voice cloning from a clean 4-8s reference clip (auto-cached to .vieneu_ref.npz)
.venv/Scripts/python.exe scripts/render.py out/<slug>/kich_ban.txt -o out/<slug> --tts vieneu --ref-audio my_voice.wav

# Fast online fallback (Edge-TTS neural Vietnamese, batched SentenceBoundary)
.venv/Scripts/python.exe scripts/render.py out/<slug>/kich_ban.txt -o out/<slug> --tts edge

# Rapid motion dry run without TTS (beep timing, 15fps)
.venv/Scripts/python.exe scripts/render.py out/<slug>/kich_ban.txt -o out/<slug> --tts fake --fps 15
```

Common override flags:
- `--khung ngang|doc|ca_hai` (16:9 YouTube, 9:16 TikTok/Shorts, or both synced to the same voiceover)
- `--style vox|chan_that|mau_nuoc`
- `--voice "Hải Đăng"` *(default — crisp natural)* / `"Thiện Minh"` *(warm storyteller)* / `"Quốc Tuấn"` (male) or `"Ngọc Huyền"` / `"Ngọc Linh"` / `"Đoan Trang"` (female) — all 25 VieNeu 3.8.7 presets supported
- `--ref-audio <wav|mp3>` (optional 4–8s voice cloning reference)
- `--temperature 0.62` (tight natural band `0.55–0.70`), `--speed 1.0` (clean WSOLA `atempo`), `--mastering storytelling|natural|short_punchy|raw|none`
- `--so-luot 1` (Best-of-N clean takes; Acoustic Consistency Guard auto-retries pitch/pace/timbre/babble outliers up to 3×; add `--whisper` only if you want slower ASR tie-breaking)
- `--phat-am custom.json` (extra `<en>...</en>` acronym/term mappings)
- `--nhac nhe_nhang|tram_lang|tuoi_sang|tat` and `--nhac-vol 28`
- `--phude` / `--no-phude`
- `--assets-dir <dir>` (extra folder searched before `engine/anh/`)

### 6. Deliver Outputs

Verify `out/<slug>/info.json` reports `"ok": true`, then present clickable links to:
- Rendered video(s): `out/<slug>/<slug>_ngang_16x9.mp4` and/or `_doc_9x16.mp4`
- Thumbnail: `out/<slug>/bia.jpg`
- Social SEO post copy: `out/<slug>/bai_dang.md`
- Key stats (duration, scene count, render time, TTS voice).
