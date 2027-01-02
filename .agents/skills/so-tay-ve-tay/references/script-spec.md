# Sổ tay vẽ tay — Script & Layout Specification

Exact format parsed by `engine/may_ve.js` (`GC.parse` + `GC.build`).
**Clean formatting rule:** Never wrap header keywords (`TÊN:`, `CẢNH:`, `LỜI:`, `HIỆN:`, `ẢNH:`, `BÀI YOUTUBE:`, etc.) in markdown bold `**...**` and never put quotes around image descriptions after `=`.

## 1. Script Header

```text
TÊN: Tiêu đề ngắn gọn, thu hút
KHUNG: ngang
PHONG CÁCH: vox
GIỌNG: Hải Đăng
NHẠC: nhe_nhang
PHỤ ĐỀ: tat
ẢNH: @tranh_khuya_dien_thoai = candid documentary photo over the shoulder of a young person scrolling smartphone on bed at night, warm lamp
ẢNH: @ly_ca_phe_ban = crisp studio cutout photo of a ceramic coffee mug on pure white background
```

Header options:
- `KHUNG`: `ngang` (1920×1080), `doc` (1080×1920), or `ca_hai` (both)
- `PHONG CÁCH`:
  - `vox` *(default)*: torn-paper photo collage + washi tape + white-border sticker cutouts
  - `chan_that`: clean crisp documentary gallery frames
  - `mau_nuoc`: soft feathered watercolor illustrations bleeding onto warm cream paper
- `GIỌNG`: All 25 VieNeu 3.8.7 presets supported! Recommended:
  - Male (North): `Hải Đăng` *(default — natural, crisp)*, `Thiện Minh` *(storytelling, warm)*, `Thiền Tâm Đức` *(deep storytelling)*, `Quốc Tuấn`, `Phạm Tuyên`, `Xuân Vĩnh`, `Thanh Bình`, `Minh Đức`
  - Female (North): `Ngọc Huyền` *(natural)*, `Ngọc Linh` *(storytelling)*, `Đoan Trang`, `Trúc Ly`, `Quỳnh Anh`, `Mai Anh`
  - South / Central also supported (`Thái Sơn`, `Thục Đoan`, `Kim Thanh`, `Quang Sơn`, `Ngọc Trân`, ...). Maps automatically to `vi-VN-NamMinhNeural` / `vi-VN-HoaiMyNeural` when using `--tts edge`.
- `NHẠC`: `nhe_nhang` (warm piano, default), `tuoi_sang` (upbeat ukulele), `tram_lang` (reflective/serious), or `tat` (voice + SFX only). All music modes feature automatic voice ducking and Silence Drop on `gạch sửa` scenes.
- `PHỤ ĐỀ`: `tat` (default — typography is already on screen) or `bat`.
- `ẢNH: @id = <English description>`: declares custom assets.
  - IDs starting with `tranh_`, `canh_`, or `boi_canh_` render as **full-scene 16:9 art** (`kind: "tranh"`).
  - All other IDs render as **isolated transparent cutouts** (`kind: "vat"`).

## 2. Scene Block Structure

Separate scenes with one blank line. Every scene has 3 lines:

```text
--- CẢNH: <layout name>
LỜI: <natural Vietnamese voiceover line>
HIỆN: <visual specification for this layout>
```

### Text Emphasis, Bilingual `<en>` Tags & Word Physics
- `*từ khóa*`: enlarges & colors coral red (`#E6544F`). Action words automatically trigger kinetic word physics (`*rơi*`, `*sụp đổ*`, `*áp lực*`, `*mở rộng*`, `*ảo tưởng*`, `*bứt phá*`, etc.).
- `==cụm từ==`: sweeps a warm yellow highlighter wash (`#F8D45C`) behind the phrase with a marker-on-paper SFX.
- In `LỜI:`, keep original English spelling (`Albert Einstein`, `Big Bang`, `telomere`, `robot`) — VieNeu v3 Turbo pronounces English natively via `sea-g2p`. For tricky acronyms or multi-word English titles, you can write `<en>The Diary Of A C E O</en>` or `<en>U A P</en>` directly (or rely on `engine/phat_am.json`), and `<en>` tags are automatically stripped from on-screen subtitles.
- Keep visible `HIỆN:` text punchy (4–12 words per element); let `LỜI:` carry the fuller spoken explanation.

## 3. The 4 Framing Modes of `tranh` (Auto-Rotating & Explicit)

`--- CẢNH: tranh` no longer repeats a single rectangle! By default, consecutive `tranh` scenes automatically cycle across 4 distinct VOX editorial framings (`washi` → `chia_doi` → `can_canh` → `polaroid`), or you can invoke any mode directly:

| Mode / Layout Name | Visual Treatment | `HIỆN:` Syntax Example |
|---|---|---|
| `tranh cắt dán` *(washi)* | Classic VOX torn-paper photo + dual washi tape + floating torn caption card. | `@tranh_sao_hoa \| Bước ngoặt đưa nhân loại thành *loài đa hành tinh*` |
| `tranh chia đôi` *(55/45 split)* | Editorial 55/45 split-screen (alternating photo-left / photo-right; top/bottom in 9:16) with vertical accent rail + giant kinetic text. | `@tranh_y_hoc_ai \| Ứng dụng *AI* chẩn đoán sớm & ==chữa bệnh==` |
| `tranh cận cảnh` *(spotlight)* | Progressive zoom + soft radial spotlight vignette + **hand-drawn red circle & curved arrow** pointing to a taped callout note mid-scene! *(Auto-triggered whenever a 3rd `\|` callout is supplied.)* | `@tranh_telomere \| Đồng hồ sinh học *Telomere* \| Mũ bảo vệ đầu *DNA*` |
| `tranh xếp chồng` *(polaroid)* | **2–3 Polaroid photos** slapping onto the desk sequentially in sync with voice beats (with handwritten bottom chin labels!) + bottom caption. *(Auto-triggered whenever `+` joins 2–3 photos.)* | `@tranh_1 : Trái Đất + @tranh_2 : Mặt Trăng + @tranh_3 : Sao Hỏa \| Hành trình *đa hành tinh*` |

## 4. The 6 New VOX Documentary Layouts (Break 5-Minute Visual Fatigue!)

Use these alongside the 8 core sketchbook layouts below so a 3–5 minute video draws from **15 distinct visual forms**:

| Layout (`--- CẢNH:`) | Visual Effect & Audio Behavior | `HIỆN:` Syntax Example |
|---|---|---|
| `chương` *(aliases: `mở chương`, `chapter`, `phần`)* | Full-screen editorial chapter divider with tinted paper wash (4 rotating palettes), oversized ghost numeral, `CHƯƠNG 0X` pill badge, sweeping ink rule, and optional side emblem (`impact` + `draw` SFX). | `01 \| *Bất Tử* Sinh Học \| Từ telomere đến nghịch lý tế bào ung thư` |
| `báo chí` *(aliases: `bài báo`, `tài liệu`, `nghiên cứu`)* | Realistic torn-edge broadsheet newspaper / journal clipping taped with washi, masthead + double rule, faux body columns, and a **live yellow highlighter sweep** (`marker` SFX) across the key excerpt (optional 4th `\| @photo` thumbnail). | `NATURE · 2025 \| Giới hạn đồng hồ sinh học \| Chính tế bào ung thư cũng lợi dụng ==enzyme telomerase== để tồn tại vô hạn` |
| `bảng ghim` *(aliases: `ghim ảnh`, `chỉ đỏ`, `điều tra`)* | Warm cork/kraft pinboard with 2–4 staggered Polaroid photos or index cards pinned with **3D pushpins** and connected sequentially by taut animated **red yarn strings** (`pop` + `draw` SFX). | `@tranh_einstein : Thuyết Vạn Vật \| @tranh_day : Lý thuyết dây \| @tranh_webb : Đa vũ trụ` |
| `trích dẫn` *(aliases: `câu nói`, `quote`)* | Framed speaker portrait cutout (left) + oversized editorial `“` quotation mark + large kinetic pull-quote + hand-drawn attribution bar (right). Works with or without a portrait image. | `@tranh_michio_kaku \| Tương lai *không viết sẵn* — chính ==lựa chọn hôm nay== tạo nên nó \| Michio Kaku · Nhà vật lý lý thuyết` |
| `dòng thời gian` *(aliases: `mốc thời gian`, `lịch sử`)* | Smooth camera pan across a hand-drawn chronological axis (`16:9` horizontal, `9:16` vertical) with 2–5 alternating date badges, vertical pin stems, optional mini icons, and milestone cards. | `1920 : Einstein tìm *Thuyết Vạn Vật* \| 1970 : Ra đời *Lý thuyết dây* \| 2025 : Kỷ nguyên ==Lượng tử== \| 2050 @ten_lua : Định cư *Sao Hỏa*` |
| `bộ đếm` *(aliases: `đếm số`, `thống kê`, `số liệu`)* | **2 modes:** (A) Giant live rolling hero counter (`0 → 100 tỷ`) + headline; OR (B) Hand-inked **comparison bar chart** (triggered when `;` separates 2–4 `Label : Value` pairs, auto-scaling wide ratios cleanly!). | `100 tỷ \| Ngôi sao trong ==Dải Ngân Hà== \| Xác suất có *sự sống* cực cao`<br>*or bars:* `Siêu máy tính : 10000 năm ; Máy tính lượng tử : 200 giây \| Khoảng cách *tốc độ* lượng tử` |

## 5. The 8 Core Sketchbook Layouts

Use at least **8–12 distinct layouts** across a video, and **never repeat the same layout 3 times in a row**.

| Layout (`--- CẢNH:`) | Visual Effect & Audio Behavior | `HIỆN:` Syntax Example |
|---|---|---|
| `lồng chữ` | Giant VOX-style kinetic headline with real objects/icons embedded inline between words (`[id]` or `[@id]`). Up to 3 lines separated by `\|`. | `ĐỪNG [mat_na] *SỢ SAI* \| HÃY [la_ban] ==BƯỚC ĐI==` |
| `gạch sửa` | **Plot twist / myth-buster.** Triggers automatic **Silence Drop** (~2s music cut) + red hand-drawn double strike across the myth + sharp correction below (optional 3rd part `@asset`). | `Giỏi là phải biết tuốt \| *Dám hỏi ngốc* mới tiến bộ ==thần tốc== \| kinh_lup` |
| `đường cong` | Animated hand-drawn chart with dashed expectation line, glowing peak dot, and axis labels. Shapes: `thung_lung`, `tang`, `song`, `giam`, `cat_nhau`. | `thung_lung \| Thời gian -> Năng lực thật \| Thung lũng *nản lòng* -> Điểm *bứt phá*` |
| `cân nghiêng` | Dynamic mechanical seesaw scale that tilts heavily toward the winning right side. Replaces static 2-column comparisons. | `sach : Chỉ đọc lý thuyết \| giay_chay : *Hành động* & sửa sai` |
| `tầng ẩn` | Animated water surface cross-section: 10% visible tip above water, 90% hidden reality layers revealed sequentially below (up to 4 items separated by `;`). | `chiec_cup : Vinh quang *10%* \| Đọc lại từ đầu ; Chấp nhận sai ; ==Bền bỉ== sửa từng lỗi` |
| `hành trình` | Winding S-curve dashed roadmap with camera tracking smoothly across 2–4 milestone stops. | `cay_non : Gieo *tò mò* \| but_so : Ghi chép & sửa \| kinh_vien_vong : Giữ *tầm nhìn*` |
| `truyện tranh` | 2–4 tactile scrapbook sticky-note panels taped with colored washi tape popping in sync with voice beats. | `mat_na : Hạ *cái tôi* \| dong_ho : Thử *thật nhanh* \| ten_lua : Mơ ==thật lớn==` |
| `tỉ lệ` | Animated hand-drawn watercolor progress ring counting live from `0%` to `X%` + headline + optional sub-caption. | `85% \| Ngừng học chỉ vì ==sợ mất mặt== \| *Cái tôi* là rào cản lớn nhất` |

### Secondary / Classic Layouts (Use Sparingly)
- `tiêu đề` *(max 1× at intro)*: `Học Như *Kẻ Ngốc* \| Ước Mơ Như ==Thiên Tài==`
- `đơn` *(max 1–2×)*:
  - Big stat circled in red ink: `90% \| Người bỏ cuộc ở tuần thứ hai`
  - Object + text (rotates 3 asymmetric editorial placements): `la_ban \| Chọn đúng *hướng* trước khi chạy nhanh`
  - Single object with overlay effect (`+ dau_x` or `+ tang_truong`): `bac_thang + tang_truong`
- `so sánh`: Classic red-X vs teal-check split (`dien_thoai : Lướt vô định \| sach : Đọc *15 phút*`).
- `danh sách`: Vertical hand-drawn rail + animated teal checkmarks (`but_so : Ý 1 \| Ý 2 \| ==Ý 3==`).
- `quy trình`: Arrow-connected steps (`hat_giong -> cay_non -> chiec_cup`).
- `tỏa tròn`: Hub-and-spoke diagram (`nao -> sach, dong_ho, muc_tieu`).

### Callout Tokens
Available inline anywhere an object token fits: `dam_may:Text`, `bong_thoai:Text`, `khung_chu:Text`.

### Image Token Modes
- `@id` or built-in `id`: auto-detects transparent cutout vs photo card.
- `@id:khung`: force photo frame treatment.
- `@id:muc`: multiply blend for black-ink line drawings on white paper.

### Anchor Match-Morph Transitions
When two consecutive scenes share the same primary object ID (on `đơn`, `tỏa tròn`, or `danh sách`), the engine automatically morphs the shared object smoothly across the cut!

## 6. Social SEO Post Blocks (End of Script)

Append after the final scene so `render.py` automatically outputs `bai_dang.md`:

```text
BÀI YOUTUBE:
TIÊU ĐỀ: <under 70 chars, curiosity-driven, natural SEO keywords>
<3-4 sentence engaging description + call to comment>
<5-7 Vietnamese hashtags without accents; add #shorts if KHUNG is doc>

BÀI TIKTOK:
<1-2 punchy hook lines under 160 chars + 4-6 hashtags>

BÀI FACEBOOK:
<80-140 words in airy paragraphs, no ending spoiler, finish with an open question + 4-6 hashtags>

BÌNH LUẬN GHIM: <1 natural open question inviting viewers to share their experience>
```

## 7. Image Generation Prompt Templates (When Using `image-generator`)

Always forbid text, letters, numbers, logos, watermarks, and borders.

- **`vox` full scene (`tranh_*`, 16:9):**
  `Editorial documentary 35mm film photograph of <concrete real-world moment>, authentic candid real-life moment, warm natural daylight or warm lamp lighting, crisp focus, rich magazine photojournalism color grading, subtle natural grain, clean composition, purely visual with zero text, zero letters, zero logos, zero watermarks, zero borders`
- **`chan_that` full scene (`tranh_*`, 16:9):**
  `Cinematic realistic documentary photograph of <concrete real-world moment>, natural lighting, 35mm lens shallow depth of field, sharp realistic details, true-to-life colors, purely visual with zero text, zero letters, zero logos, zero watermarks, zero borders`
- **`mau_nuoc` full scene (`tranh_*`, 16:9):**
  `Editorial hand-drawn dark slate-navy ink (#24303C) and luminous watercolor illustration of <scene>, painted directly onto warm sunlit cream cotton paper (#FBF8F0), cheerful editorial marker accents in coral red (#E6544F), teal green (#2E9B88), golden yellow (#E8B339) and cobalt blue (#4C72C4), soft unpainted #FBF8F0 cream paper edges melting gently around the borders, generous open breathing room near the bottom, purely visual with zero text, zero letters, zero numbers, zero borders`
- **`vox` / `chan_that` isolated object (`@vat`, 1:1 — run `matte.py` afterwards):**
  `Crisp high-resolution studio cutout photograph of ONE isolated <physical object with concrete materials> floating centered on a completely flat pure solid #FFFFFF white background, sharp clean silhouette edges, bright even studio lighting, generous empty pure white margin all around, zero cast shadow on edges, purely visual with zero text, zero letters, zero logos, zero watermarks`
- **`mau_nuoc` isolated object (`@vat`, 1:1 — run `matte.py` afterwards):**
  `Clean 2D flat hand-inked spot illustration of ONE isolated <object> floating centered on a plain pure solid #FFFFFF white background, crisp dark slate-navy ink outline (#24303C), lively marker and watercolor fills in coral red (#E6544F), teal green (#2E9B88), golden yellow (#E8B339) and cobalt blue (#4C72C4), modern editorial sketchbook icon style, generous empty pure white margin all around, purely visual with zero text, zero letters, zero numbers`
