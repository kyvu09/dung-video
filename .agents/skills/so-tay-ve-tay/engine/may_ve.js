// Máy vẽ Sổ tay vẽ tay (Modern Bright Sketchbook): nền giấy sáng ấm #FBF8F0, đồ vật vẽ tay có màu trong suốt,
// 6 bố cục chuẩn (tieu_de, don, so_sanh, quy_trinh, toa_tron, danh_sach), từ khóa nhấn san hô *...* & highlight vàng ==...==.
// Chạy giống hệt nhau trên trình duyệt (xem thử trực tiếp) và Playwright (dựng MP4 ngang 16:9 / dọc 9:16).
(() => {
const PAPER = '#FBF8F0';
const CARD = '#FFFFFF';
const CARD_LINE = '#E4DDD0';
const INK = '#24303C';
const MUTED = '#64748B';
const RED = '#E6544F';       // san hô (từ khóa *...*, dấu X, gạch sửa)
const TEAL = '#2E9B88';      // ngọc lam (tích đúng, tăng trưởng, mặt nước)
const GOLD = '#E8B339';      // vàng nắng (highlight, băng dính washi, điểm nhấn)
const HL_WASH = 'rgba(248, 212, 92, 0.46)';
const BLUE = '#4C72C4';      // xanh dương phụ trợ
const F_BOLD = '"GC Chu", Montserrat, "Segoe UI", system-ui, sans-serif';
const F_HAND = '"GC Tay", "Patrick Hand", cursive, sans-serif';

const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ez = x => { x = cl(x); return x * x * (3 - 2 * x); };
const ezOut = x => { x = cl(x); return 1 - (1 - x) ** 3; };
const ezOutExpo = x => { x = cl(x); return x >= 1 ? 1 : (x <= 0 ? 0 : 1 - Math.pow(2, -10 * x)); };
const ezOutBack = (x, s = 1.45) => { x = cl(x); return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
const ezInOutCubic = x => { x = cl(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const ezOutBounceLight = x => {
  x = cl(x);
  if (x < 0.72) { const u = x / 0.72; return u * u; }
  const u = (x - 0.72) / 0.28;
  return 1 - Math.sin(u * Math.PI) * 0.14;
};
const isFullSceneId = id => /^(tranh|canh|boi_canh)_/i.test(String(id || ''));
const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const normStyle = s => {
  const k = khongDau(String(s || '')).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  if (/chan_that|chan_thuc|anh_that|photo|doc|thuc_te/.test(k)) return 'chan_that';
  if (/mau_nuoc|watercolor|ve_tay/.test(k)) return 'mau_nuoc';
  return 'vox';
};
let _style = 'vox';
const srng = seed => { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// ---------------- 60 đồ vật gốc có màu (không chữ, nền trong suốt, chia 5 nhóm tìm kiếm tiếng Việt) ----------------
const OBJECT_META = {
  // 1) Tư duy & Học tập (12)
  nao: { g: 'tu_duy', vi: 'Bộ não / tư duy / IQ', en: 'stylized human brain, friendly coral pink and cream marker fill' },
  bong_den: { g: 'tu_duy', vi: 'Bóng đèn / ý tưởng / sáng tạo', en: 'glowing golden yellow lightbulb with subtle ink rays' },
  sach: { g: 'tu_duy', vi: 'Sách mở / đọc sách / kiến thức', en: 'open hardcover book with teal cover and coral bookmark' },
  but_so: { g: 'tu_duy', vi: 'Sổ tay & bút chì / ghi chép / học tập', en: 'open spiral notebook with golden yellow wooden pencil' },
  kinh_lup: { g: 'tu_duy', vi: 'Kính lúp / phân tích / tìm hiểu / tò mò', en: 'handheld magnifying glass with cobalt blue rim and warm handle' },
  manh_ghep: { g: 'tu_duy', vi: 'Mảnh ghép / giải pháp / kết hợp / logic', en: 'two interlocking jigsaw puzzle pieces in teal and golden yellow' },
  ban_co: { g: 'tu_duy', vi: 'Cờ vua / chiến lược / nước đi / tư duy', en: 'cobalt chess king and golden chess knight standing together' },
  banh_rang: { g: 'tu_duy', vi: 'Bánh răng / hệ thống / vận hành / cơ chế', en: 'three interlocking gears in cobalt blue, teal and golden yellow' },
  me_cung: { g: 'tu_duy', vi: 'Mê cung / bối rối / lối ra / thử thách', en: 'top-down square maze with slate walls and coral path arrow' },
  kinh_vien_vong: { g: 'tu_duy', vi: 'Kính viễn vọng / tầm nhìn / tương lai', en: 'golden brass telescope on neat small tripod pointing upward' },
  thuoc_ke: { g: 'tu_duy', vi: 'Thước kẻ / đo lường / chuẩn xác / kế hoạch', en: 'golden ruler crossed diagonally over teal drafting triangle' },

  // 2) Nỗ lực & Vượt khó (12)
  muc_tieu: { g: 'vuot_kho', vi: 'Bia mục tiêu / tập trung / trúng đích', en: 'round coral and white archery bullseye target with teal arrow' },
  bac_thang: { g: 'vuot_kho', vi: 'Bậc thang / từng bước / tiến bộ / thăng tiến', en: 'ascending 5-step teal and cream staircase with coral summit flag' },
  ngon_nui: { g: 'vuot_kho', vi: 'Ngọn núi / đỉnh cao / chinh phục / thử thách lớn', en: 'snow-capped mountain peak with teal slopes and coral flag' },
  tang_bang: { g: 'vuot_kho', vi: 'Tảng băng trôi / phần nổi phần chìm / nỗ lực thầm lặng', en: 'floating iceberg cross-section with tiny tip and huge cobalt mass below' },
  dong_ho_cat: { g: 'vuot_kho', vi: 'Đồng hồ cát / kiên nhẫn / chờ đợi / thời gian trôi', en: 'classic wooden golden hourglass with flowing golden sand' },
  kim_cuong: { g: 'vuot_kho', vi: 'Kim cương / giá trị / tôi luyện / áp lực tạo kim cương', en: 'sparkling faceted cobalt and sky blue diamond gem' },
  buc_tuong: { g: 'vuot_kho', vi: 'Bức tường gạch / rào cản / giới hạn / khó khăn', en: 'sturdy coral terracotta brick wall obstacle section' },
  ngon_lua: { g: 'vuot_kho', vi: 'Ngọn lửa / đam mê / nhiệt huyết / động lực', en: 'vibrant rising golden and coral flame of passion' },
  ta_tay: { g: 'vuot_kho', vi: 'Tạ tay / rèn luyện / kỷ luật / sức mạnh', en: 'gym workout dumbbell in cobalt plates and teal handle' },
  giay_chay: { g: 'vuot_kho', vi: 'Giày chạy bộ / hành động / bền bỉ / marathon', en: 'dynamic cobalt running sneaker with white sole and coral stripe' },
  huy_chuong: { g: 'vuot_kho', vi: 'Huy chương / thành tựu / phần thưởng / xuất sắc', en: 'golden star achievement medal on coral and cobalt ribbon' },
  chiec_cup: { g: 'vuot_kho', vi: 'Chiếc cúp / chiến thắng / vô địch / đỉnh cao', en: 'gleaming golden champion trophy cup on dark pedestal' },

  // 3) Tâm lý & Định hướng (12)
  la_ban: { g: 'tam_ly', vi: 'La bàn / định hướng / con đường đúng', en: 'classic golden brass pocket compass with coral-cobalt needle' },
  can_bang: { g: 'tam_ly', vi: 'Cân thăng bằng / công bằng / so sánh / lựa chọn', en: 'balanced double-pan scale with cobalt pillar and golden pans' },
  trai_tim: { g: 'tam_ly', vi: 'Trái tim / cảm xúc / yêu thương / sức khỏe tinh thần', en: 'warm hand-drawn coral red heart with glossy white highlight' },
  mat_na: { g: 'tam_ly', vi: 'Mặt nạ / cảm xúc / giả tạo / tâm lý xã hội', en: 'two overlapping theater masks, smiling gold and thoughtful cobalt' },
  chiec_guong: { g: 'tam_ly', vi: 'Chiếc gương / tự nhìn lại / phản chiếu bản thân', en: 'handheld oval mirror with golden frame and reflective sky glass' },
  dam_may_mua: { g: 'tam_ly', vi: 'Mây mưa bão / áp lực / stress / thất bại / lo âu', en: 'slate-blue storm cloud with raindrops and small golden lightning bolt' },
  mat_troi: { g: 'tam_ly', vi: 'Mặt trời / hy vọng / tích cực / khởi đầu mới', en: 'cheerful glowing golden sun with alternating coral and gold rays' },
  con_mat: { g: 'tam_ly', vi: 'Con mắt / góc nhìn / quan sát / nhận thức', en: 'clean stylized eye with vibrant cobalt blue iris' },
  mui_ten_xoay: { g: 'tam_ly', vi: 'Vòng lặp / thói quen / lặp đi lặp lại / chu kỳ', en: 'circular habit loop of three curved arrows in teal, gold and cobalt' },
  nam_cham: { g: 'tam_ly', vi: 'Nam châm / thu hút / hấp dẫn / tập trung', en: 'U-shaped coral horseshoe magnet with silver tips and gold sparks' },
  con_duong: { g: 'tam_ly', vi: 'Ngã rẽ con đường / quyết định / lựa chọn cuộc đời', en: 'forking road curving over teal hills with blank signpost' },
  la_chan: { g: 'tam_ly', vi: 'Chiếc khiên / bảo vệ / vững vàng / chống tiêu cực', en: 'heraldic protective shield in cobalt, teal and golden border' },

  // 4) Công việc & Tài chính (12)
  dong_ho: { g: 'cong_viec', vi: 'Đồng hồ báo thức / quản lý thời gian / đúng giờ', en: 'classic twin-bell coral red alarm clock with pure white face' },
  lich: { g: 'cong_viec', vi: 'Tờ lịch / kế hoạch / đều đặn / kỷ luật ngày', en: 'minimalist desk flip calendar with coral top bar and teal checkmark' },
  dien_thoai: { g: 'cong_viec', vi: 'Điện thoại / xao nhãng / mạng xã hội / công nghệ', en: 'sleek upright smartphone with colorful cobalt, coral, yellow app blocks' },
  laptop: { g: 'cong_viec', vi: 'Laptop / máy tính / làm việc / hiệu suất', en: 'open modern slate-blue laptop with clean screen and UI blocks' },
  chia_khoa: { g: 'cong_viec', vi: 'Chìa khóa / bí quyết / mở khóa / giải pháp', en: 'classic golden yellow key angled diagonally' },
  o_khoa: { g: 'cong_viec', vi: 'Ổ khóa / bí mật / rào cản / bảo mật / khóa kín', en: 'sturdy closed golden padlock with dark steel shackle' },
  tien: { g: 'cong_viec', vi: 'Tiền bạc / thu nhập / tài chính / đầu tư', en: 'neat stack of teal banknotes with golden band and two gold coins' },
  ten_lua: { g: 'cong_viec', vi: 'Tên lửa / bứt phá / tăng tốc / khởi nghiệp', en: 'playful white and cobalt rocket launching with coral fins and gold flame' },
  bieu_do_len: { g: 'cong_viec', vi: 'Biểu đồ tăng / tăng trưởng / phát triển / lợi nhuận', en: 'rising bar chart in cobalt and teal with bold coral upward arrow' },
  bieu_do_xuong: { g: 'cong_viec', vi: 'Biểu đồ giảm / tụt dốc / suy giảm / thua lỗ', en: 'declining muted slate bar chart with bold coral downward arrow' },

  // 5) Năng lượng & Đời sống
  pin: { g: 'doi_song', vi: 'Viên pin / năng lượng / sức bền / nạp lại', en: 'upright battery filled with teal charge bars and golden lightning' },
  cay_non: { g: 'doi_song', vi: 'Cây non / phát triển / gieo hạt / kiên trì nuôi dưỡng', en: 'fresh teal seedling sprout growing from coral terracotta pot' },
  neo_thuyen: { g: 'doi_song', vi: 'Mỏ neo / giữ vững / kìm hãm / ổn định', en: 'heavy cobalt-slate maritime anchor with golden top ring' },
  cay_cau: { g: 'doi_song', vi: 'Cây cầu / kết nối / vượt qua / cầu nối', en: 'graceful coral and gold arched bridge over wavy teal water' },
  ba_lo: { g: 'doi_song', vi: 'Ba lô / hành trang / chuẩn bị / khám phá', en: 'vibrant teal backpack with coral front pocket and gold buckles' },
  qua_tao: { g: 'doi_song', vi: 'Quả táo / sức khỏe / dinh dưỡng / tự nhiên', en: 'fresh crisp coral-red apple with teal leaf and glossy shine' },
  mat_trang: { g: 'doi_song', vi: 'Mặt trăng / giấc ngủ / nghỉ ngơi / bình tĩnh', en: 'golden crescent moon beside soft white cloud and tiny golden stars' },
};
const OBJECT_DESCS = Object.fromEntries(Object.entries(OBJECT_META).map(([k, v]) => [k, v.en]));
const OBJECT_VI = Object.fromEntries(Object.entries(OBJECT_META).map(([k, v]) => [k, v.vi]));
const OBJECT_GROUPS = [
  { id: 'all', ten: 'Tất cả (52)' },
  { id: 'tu_duy', ten: 'Tư duy' },
  { id: 'vuot_kho', ten: 'Vượt khó' },
  { id: 'tam_ly', ten: 'Tâm lý' },
  { id: 'cong_viec', ten: 'Công việc' },
  { id: 'doi_song', ten: 'Đời sống' },
];
const OBJECTS = new Set(Object.keys(OBJECT_DESCS));
const CALLOUT_ICONS = new Set(['dam_may', 'bong_thoai', 'khung_chu']);

// ánh xạ rõ ràng từ mã cũ (không tự ý đoán những tư thế người que không tương đương)
const LEGACY_MAP = {
  doc_sach: 'sach',
  viet_bai: 'but_so',
  hoc_ban: 'sach',
  may_tinh: 'laptop',
  da_man_hinh: 'laptop',
  leo_thang: 'bac_thang',
  dao_kho_bau: 'kim_cuong',
  hai_nguoi_ghep: 'manh_ghep',
  luot_dt: 'dien_thoai',
  soi_kinh: 'kinh_lup',
  nang_cup: 'chiec_cup',
  dau_nao: 'nao',
  nao_den: 'bong_den',
  khoa: 'o_khoa',
  bieu_do: 'bieu_do_len',
  ngon_ngu: 'sach',
  chay_bo: 'giay_chay',
  thien: 'mat_trang',
  nam_sofa: 'mat_trang',
  di_bo_nao: 'nao',
  di_bo_den: 'bong_den',
};
const UNSUPPORTED_LEGACY = new Set([
  'chi_phai', 'chi_trai', 'hai_nguoi_dna', 'lop_hoc', 'buon_ghe',
  'quyet_tam', 'giang_bang', 'nhun_vai', 'om_so', 'thac_mac', 'dna', 'video',
]);

// ---------------- nền giấy mỹ thuật sáng ấm (100% tông sáng thủ công, dư lề 90px cho Parallax 3 lớp) ----------------
const BG_CACHE = new Map();
const BG_BLEED = 90;
let PAPER_TILE = null;
function getPaperTile() {
  if (PAPER_TILE) return PAPER_TILE;
  const sz = 256, tc = document.createElement('canvas'); tc.width = sz; tc.height = sz;
  const tg = tc.getContext('2d'), id = tg.createImageData(sz, sz), d = id.data;
  const R = srng(8821);
  const coarse = new Float32Array(64 * 64);
  for (let i = 0; i < coarse.length; i++) coarse[i] = (R() - 0.5) * 14;
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const cx = (x >> 2) & 63, cy = (y >> 2) & 63;
      const cVal = coarse[cy * 64 + cx];
      const tooth = (R() - 0.5) * 13 + Math.sin(x * 0.27 + y * 0.08) * 1.8 + Math.cos(y * 0.31 - x * 0.06) * 1.6;
      const v = cVal * 0.55 + tooth;
      const o = (y * sz + x) << 2;
      d[o] = cl(248 + v, 215, 255);
      d[o + 1] = cl(243 + v * 0.96, 208, 255);
      d[o + 2] = cl(231 + v * 0.90, 192, 252);
      d[o + 3] = 255;
    }
  }
  tg.putImageData(id, 0, 0);
  for (let i = 0; i < 65; i++) {
    const x = R() * sz, y = R() * sz, len = 6 + R() * 18, ang = R() * Math.PI * 2;
    tg.strokeStyle = `rgba(142,122,96,${0.045 + R() * 0.045})`; tg.lineWidth = 0.7 + R() * 0.6;
    tg.beginPath(); tg.moveTo(x, y); tg.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); tg.stroke();
  }
  for (let i = 0; i < 90; i++) {
    tg.fillStyle = R() > 0.4 ? `rgba(134,114,88,${0.04 + R() * 0.055})` : `rgba(255,255,255,${0.18 + R() * 0.14})`;
    tg.beginPath(); tg.arc(R() * sz, R() * sz, 0.6 + R() * 1.3, 0, Math.PI * 2); tg.fill();
  }
  PAPER_TILE = tc;
  return tc;
}

function getPaper(W, H) {
  const bw = W + BG_BLEED * 2, bh = H + BG_BLEED * 2;
  const key = 'L' + bw + 'x' + bh;
  if (BG_CACHE.has(key)) return BG_CACHE.get(key);
  const c = document.createElement('canvas'); c.width = bw; c.height = bh;
  const g = c.getContext('2d');
  const pat = g.createPattern(getPaperTile(), 'repeat');
  g.fillStyle = pat || PAPER;
  g.fillRect(0, 0, bw, bh);
  const w1 = g.createRadialGradient(bw * 0.14, bh * 0.16, 10, bw * 0.14, bh * 0.16, Math.max(bw, bh) * 0.50);
  w1.addColorStop(0, 'rgba(232, 179, 57, 0.072)'); w1.addColorStop(1, 'rgba(232, 179, 57, 0)');
  g.fillStyle = w1; g.fillRect(0, 0, bw, bh);
  const w2 = g.createRadialGradient(bw * 0.86, bh * 0.84, 10, bw * 0.86, bh * 0.84, Math.max(bw, bh) * 0.52);
  w2.addColorStop(0, 'rgba(46, 155, 136, 0.062)'); w2.addColorStop(1, 'rgba(46, 155, 136, 0)');
  g.fillStyle = w2; g.fillRect(0, 0, bw, bh);
  const edge = g.createRadialGradient(bw * 0.5, bh * 0.48, Math.min(bw, bh) * 0.28, bw * 0.5, bh * 0.5, Math.hypot(bw, bh) * 0.60);
  edge.addColorStop(0, 'rgba(255, 253, 248, 0.18)');
  edge.addColorStop(0.7, 'rgba(244, 236, 220, 0)');
  edge.addColorStop(1, 'rgba(186, 166, 136, 0.15)');
  g.fillStyle = edge; g.fillRect(0, 0, bw, bh);
  BG_CACHE.set(key, c);
  return c;
}

// ---------------- Lớp 1 (Hậu cảnh mờ) & Lớp 3 (Tiền cảnh Parallax + Nhãn biên dọc) ----------------
const BACKDROP_WORD_CACHE = new Map();
function getBackdropWordCanvas(label) {
  const txt = String(label || '').trim().toUpperCase().slice(0, 16);
  if (!txt) return null;
  if (BACKDROP_WORD_CACHE.has(txt)) return BACKDROP_WORD_CACHE.get(txt);
  if (BACKDROP_WORD_CACHE.size > 40) BACKDROP_WORD_CACHE.clear();
  const cw = 320, ch = 112;
  const oc = document.createElement('canvas'); oc.width = cw; oc.height = ch;
  const og = oc.getContext('2d');
  let sz = 66;
  og.font = `900 ${sz}px ${F_BOLD}`;
  const mw = og.measureText(txt).width;
  if (mw > cw - 36) sz = Math.max(26, Math.floor(sz * (cw - 36) / mw));
  og.font = `900 ${sz}px ${F_BOLD}`;
  og.textAlign = 'center'; og.textBaseline = 'middle';
  og.fillStyle = 'rgba(36, 48, 60, 0.15)';
  const offsets = [[0, 0], [-3.5, -2], [3.5, -2], [-3.5, 2], [3.5, 2], [0, -3.5], [0, 3.5], [-5, 0], [5, 0]];
  for (const [ox, oy] of offsets) og.fillText(txt, cw / 2 + ox, ch / 2 + oy);
  BACKDROP_WORD_CACHE.set(txt, oc);
  return oc;
}

function extractSceneKeyword(c) {
  if (!c) return '';
  const raw = String(c.hienRaw || '');
  const mStar = raw.match(/\*([^*]{2,20})\*/);
  if (mStar) return mStar[1].trim().split(/\s+/).slice(0, 2).join(' ');
  const mHl = raw.match(/==([^=]{2,20})==/);
  if (mHl) return mHl[1].trim().split(/\s+/).slice(0, 2).join(' ');
  return String((c.idx || 0) + 1).padStart(2, '0');
}

function drawBackdropLayer(g, c, W, H, camDx, camDy, sceneU) {
  const px = cl(camDx * 0.35, -BG_BLEED + 6, BG_BLEED - 6);
  const py = cl(camDy * 0.35, -BG_BLEED + 6, BG_BLEED - 6);
  g.drawImage(getPaper(W, H), -BG_BLEED + px, -BG_BLEED + py);
  // bỏ watermark ở cảnh tranh, chương, báo chí, bảng ghim để bố cục trọn vẹn sạch mắt
  if (c && (c.kieu === 'tranh' || c.kieu === 'chuong' || c.kieu === 'bao_chi' || c.kieu === 'bang_ghim')) return;
  const kw = extractSceneKeyword(c);
  const wc = getBackdropWordCanvas(kw);
  if (wc) {
    const doc = H > W;
    const si = (c && c.idx) || 0;
    const bw = doc ? W * 1.18 : W * 0.92;
    const bh = bw * (wc.height / wc.width);
    const dir = si % 2 === 0 ? 1 : -1;
    const driftX = -camDx * 0.45 + dir * (sceneU - 0.5) * (doc ? 44 : 72);
    const driftY = -camDy * 0.35 + (si % 3 === 1 ? -H * 0.14 : (si % 3 === 2 ? H * 0.15 : 0));
    g.save();
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.globalAlpha *= 0.085;
    g.drawImage(wc, W * 0.5 - bw / 2 + driftX, H * 0.5 - bh / 2 + driftY, bw, bh);
    g.restore();
  }
}

function drawForegroundLayer(g, c, t, W, H, camDx, camDy) {
  const doc = H > W;
  const si = (c && c.idx) || 0;
  const R = srng(3101 + si * 97);
  g.save();
  for (let i = 0; i < 9; i++) {
    const edgeBand = i % 4;
    let x = R() * W, y = R() * H;
    if (edgeBand === 0) y = H * (0.04 + R() * 0.11);
    else if (edgeBand === 1) y = H * (0.85 + R() * 0.11);
    else if (edgeBand === 2) x = W * (0.03 + R() * 0.09);
    else x = W * (0.88 + R() * 0.09);
    const fx = x + camDx * 1.38 + Math.sin(t * 0.7 + i * 1.7) * 5;
    const fy = y + camDy * 1.38 + Math.cos(t * 0.6 + i * 2.1) * 4;
    const r = 1.8 + R() * 3.0;
    g.fillStyle = i % 3 === 0 ? 'rgba(232, 179, 57, 0.25)' : 'rgba(36, 48, 60, 0.10)';
    g.beginPath(); g.arc(fx, fy, r, 0, Math.PI * 2); g.fill();
  }
  const kw = extractSceneKeyword(c);
  const numStr = String(si + 1).padStart(2, '0');
  const tagTxt = kw && kw !== numStr ? `${numStr}  ·  ${kw.toUpperCase()}` : `${numStr}  ·  SỔ TAY`;
  const onRight = si % 2 === 1;
  const mx = (onRight ? W - (doc ? 32 : 42) : (doc ? 32 : 42)) + camDx * 0.55;
  const my = H * 0.50 + camDy * 0.45;
  g.translate(mx, my);
  g.rotate(-Math.PI / 2);
  g.font = `700 ${doc ? 15 : 16}px ${F_BOLD}`;
  g.fillStyle = 'rgba(36, 48, 60, 0.27)';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(tagTxt, 0, 0);
  const tw = g.measureText(tagTxt).width;
  g.strokeStyle = 'rgba(230, 84, 79, 0.36)';
  g.lineWidth = 2.0; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-tw / 2 - 34, 0); g.lineTo(-tw / 2 - 12, 0); g.stroke();
  g.beginPath(); g.moveTo(tw / 2 + 12, 0); g.lineTo(tw / 2 + 34, 0); g.stroke();
  g.restore();
}

// ---------------- BỘ CÔNG CỤ SÁNG TẠO: VOX Paper Cutout / Ảnh phóng sự Documentary / Tranh màu nước ----------------
const SCENE_ART_CACHE = new WeakMap();
const STICKER_CACHE = new WeakMap();

function prepSceneArt(img) {
  if (SCENE_ART_CACHE.has(img)) return SCENE_ART_CACHE.get(img);
  const iw = img.naturalWidth || img.width || 1, ih = img.naturalHeight || img.height || 1;
  const maxD = 1600, s = Math.min(1, maxD / Math.max(iw, ih));
  const w = Math.max(1, Math.round(iw * s)), h = Math.max(1, Math.round(ih * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, w, h);
  // làm mềm mép tranh theo hiệu ứng màu nước (dùng cho chế độ mau_nuoc)
  g.save();
  g.globalCompositeOperation = 'destination-in';
  const gH = g.createLinearGradient(0, 0, w, 0);
  gH.addColorStop(0, 'rgba(0,0,0,0)'); gH.addColorStop(0.06, 'rgba(0,0,0,1)');
  gH.addColorStop(0.94, 'rgba(0,0,0,1)'); gH.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gH; g.fillRect(0, 0, w, h);
  const gV = g.createLinearGradient(0, 0, 0, h);
  gV.addColorStop(0, 'rgba(0,0,0,0)'); gV.addColorStop(0.07, 'rgba(0,0,0,1)');
  gV.addColorStop(0.93, 'rgba(0,0,0,1)'); gV.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gV; g.fillRect(0, 0, w, h);
  g.restore();
  SCENE_ART_CACHE.set(img, c);
  return c;
}

// Tạo viền cắt giấy trắng kiểu sticker tạp chí VOX (tính 1 lần duy nhất cho mỗi ảnh và cache lại)
function prepStickerCutout(pc) {
  if (STICKER_CACHE.has(pc)) return STICKER_CACHE.get(pc);
  const bw = Math.max(9, Math.min(18, Math.round(Math.max(pc.width, pc.height) * 0.028)));
  const pad = bw + 4;
  const w = pc.width + pad * 2, h = pc.height + pad * 2;
  const sil = document.createElement('canvas'); sil.width = pc.width; sil.height = pc.height;
  const sg = sil.getContext('2d');
  sg.drawImage(pc, 0, 0);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = '#FFFDF8';
  sg.fillRect(0, 0, pc.width, pc.height);

  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const og = out.getContext('2d');
  const steps = 16;
  for (let ring = 0; ring < 2; ring++) {
    const rad = ring === 0 ? bw : bw * 0.52;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      og.drawImage(sil, pad + Math.cos(a) * rad, pad + Math.sin(a) * rad);
    }
  }
  og.drawImage(pc, pad, pad);
  STICKER_CACHE.set(pc, out);
  return out;
}

// Vẽ đường mép giấy xé/cắt tay hữu cơ cố định theo seed (không nhấp nháy giữa các frame)
function traceTornRect(g, x, y, w, h, seed = 101, amp = 3.2, step = 20) {
  const R = srng(seed);
  g.beginPath();
  g.moveTo(x, y);
  const nx = Math.max(4, Math.round(w / step));
  const ny = Math.max(4, Math.round(h / step));
  for (let i = 1; i <= nx; i++) {
    const px = x + (w * i) / nx;
    const py = y + (i === nx ? 0 : (R() - 0.5) * 2 * amp);
    g.lineTo(px, py);
  }
  for (let i = 1; i <= ny; i++) {
    const px = x + w + (i === ny ? 0 : (R() - 0.5) * 2 * amp);
    const py = y + (h * i) / ny;
    g.lineTo(px, py);
  }
  for (let i = 1; i <= nx; i++) {
    const px = x + w - (w * i) / nx;
    const py = y + h + (i === nx ? 0 : (R() - 0.5) * 2 * amp);
    g.lineTo(px, py);
  }
  for (let i = 1; i <= ny; i++) {
    const px = x + (i === ny ? 0 : (R() - 0.5) * 2 * amp);
    const py = y + h - (h * i) / ny;
    g.lineTo(px, py);
  }
  g.closePath();
}

function drawFullSceneArt(g, im, cx, cy, boxW, boxH, prog, sceneU, dir = 1, seed = 17) {
  if (!im || !(im.naturalWidth || im.width)) return;
  const u = ezOutExpo(cl(prog));
  const iw = im.naturalWidth || im.width || 1, ih = im.naturalHeight || im.height || 1;

  if (_style === 'mau_nuoc') {
    const pc = prepSceneArt(im);
    const k = Math.max(boxW / pc.width, boxH / pc.height);
    const dw = pc.width * k, dh = pc.height * k;
    const panX = dir * (sceneU - 0.5) * 28;
    const panY = (0.5 - sceneU) * 14;
    const z = 1.0 + 0.055 * sceneU;
    g.save();
    g.globalAlpha *= cl(u * 1.4);
    g.translate(cx + panX, cy + panY);
    g.scale(z, z);
    g.drawImage(pc, -dw / 2, -dh / 2, dw, dh);
    g.restore();
    return;
  }

  if (_style === 'chan_that') {
    // 📷 Ảnh chụp chân thực Documentary: khung phóng sự thẳng sắc nét + Ken Burns mịn bên trong
    const fw = boxW, fh = boxH, brd = 7;
    const k = Math.max((fw - brd * 2) / iw, (fh - brd * 2) / ih);
    const z = 1.03 + 0.065 * sceneU;
    const dw = iw * k * z, dh = ih * k * z;
    const panX = dir * (sceneU - 0.5) * Math.min(26, (dw - fw) * 0.45);
    const panY = (0.5 - sceneU) * Math.min(14, (dh - fh) * 0.45);
    const scIn = 0.96 + 0.04 * u;

    g.save();
    g.globalAlpha *= cl(u * 1.8);
    g.translate(cx, cy + (1 - u) * 16);
    g.scale(scIn, scIn);
    // khung trắng gallery + bóng sâu tinh tế
    g.save();
    g.shadowColor = 'rgba(20, 28, 36, 0.24)'; g.shadowBlur = 32; g.shadowOffsetY = 14;
    g.fillStyle = '#FFFFFF';
    g.beginPath(); g.roundRect(-fw / 2, -fh / 2, fw, fh, 12); g.fill();
    g.restore();
    // ảnh sắc nét bên trong khung
    g.save();
    g.beginPath(); g.roundRect(-fw / 2 + brd, -fh / 2 + brd, fw - brd * 2, fh - brd * 2, 7); g.clip();
    g.drawImage(im, -dw / 2 + panX, -dh / 2 + panY, dw, dh);
    g.restore();
    g.strokeStyle = 'rgba(36, 48, 60, 0.14)'; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(-fw / 2, -fh / 2, fw, fh, 12); g.stroke();
    g.restore();
    return;
  }

  // ✂️ VOX Paper Collage & Cutout (Mặc định): ảnh chụp thật cắt mép giấy xé tạp chí + viền giấy kem + băng dính washi + bóng giấy nổi
  const fw = boxW, fh = boxH, margin = 16;
  const k = Math.max((fw - margin * 2) / iw, (fh - margin * 2) / ih);
  const z = 1.04 + 0.065 * sceneU;
  const dw = iw * k * z, dh = ih * k * z;
  const panX = dir * (sceneU - 0.5) * Math.min(28, (dw - fw) * 0.45);
  const panY = (0.5 - sceneU) * Math.min(16, (dh - fh) * 0.45);
  const tilt = dir * 0.021; // nghiêng nhẹ ±1.2° kiểu cắt dán thủ công VOX
  const scIn = 0.92 + 0.08 * ezOutBack(cl(prog), 0.95);

  g.save();
  g.globalAlpha *= cl(u * 1.9);
  g.translate(cx, cy + (1 - u) * 24);
  g.rotate(tilt);
  g.scale(scIn, scIn);

  // 1) Tờ giấy nền cắt mép xé có đổ bóng nổi khỏi mặt giấy bàn
  g.save();
  g.shadowColor = 'rgba(36, 48, 60, 0.24)'; g.shadowBlur = 26; g.shadowOffsetX = 7; g.shadowOffsetY = 14;
  g.fillStyle = '#FCF9F2';
  traceTornRect(g, -fw / 2, -fh / 2, fw, fh, 400 + seed * 37, 3.8, 22);
  g.fill();
  g.restore();
  g.strokeStyle = 'rgba(168, 152, 128, 0.42)'; g.lineWidth = 1.4;
  traceTornRect(g, -fw / 2, -fh / 2, fw, fh, 400 + seed * 37, 3.8, 22);
  g.stroke();

  // 2) Ảnh chụp chân thực bên trong cửa sổ cắt giấy + phủ tông ấm nhẹ đồng bộ nền giấy
  g.save();
  g.beginPath(); g.rect(-fw / 2 + margin, -fh / 2 + margin, fw - margin * 2, fh - margin * 2); g.clip();
  g.drawImage(im, -dw / 2 + panX, -dh / 2 + panY, dw, dh);
  g.fillStyle = 'rgba(251, 243, 226, 0.06)';
  g.fillRect(-fw / 2 + margin, -fh / 2 + margin, fw - margin * 2, fh - margin * 2);
  g.restore();
  g.strokeStyle = 'rgba(36, 48, 60, 0.12)'; g.lineWidth = 1.2;
  g.strokeRect(-fw / 2 + margin, -fh / 2 + margin, fw - margin * 2, fh - margin * 2);

  // 3) Hai dải băng dính washi dán 2 góc đối diện chuẩn chất tạp chí cắt dán VOX
  const tapeCols = ['rgba(232, 179, 57, 0.68)', 'rgba(230, 84, 79, 0.50)', 'rgba(46, 155, 136, 0.52)'];
  const tc1 = tapeCols[Math.abs(seed) % tapeCols.length];
  const tc2 = tapeCols[(Math.abs(seed) + 1) % tapeCols.length];
  const tw = Math.min(138, fw * 0.14), th = 34;
  drawWashiTape(g, -fw / 2 + tw * 0.24, -fh / 2 + 8, tw, th, -0.44, tc1);
  drawWashiTape(g, fw / 2 - tw * 0.24, fh / 2 - 8, tw, th, -0.40, tc2);
  g.restore();
}

// băng dính giấy washi dán góc mảnh ghi chú (cảnh truyện tranh / cắt dán sổ tay)
function drawWashiTape(g, cx, cy, w, h, ang, col = 'rgba(232, 179, 57, 0.62)') {
  g.save();
  g.translate(cx, cy);
  g.rotate(ang);
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(-w / 2 + 3, -h / 2);
  g.lineTo(w / 2 - 2, -h / 2 + 1);
  g.lineTo(w / 2, -h / 4); g.lineTo(w / 2 - 4, 0); g.lineTo(w / 2, h / 4);
  g.lineTo(w / 2 - 2, h / 2);
  g.lineTo(-w / 2 + 2, h / 2 - 1);
  g.lineTo(-w / 2, h / 4); g.lineTo(-w / 2 + 4, 0); g.lineTo(-w / 2, -h / 4);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(-w / 2 + 8, -h / 2 + 4); g.lineTo(w / 2 - 8, -h / 2 + 4); g.stroke();
  g.restore();
}

// đinh ghim 3D tròn nổi (dùng cho bảng ghim điều tra VOX)
function drawPushpin(g, cx, cy, col = RED, prog = 1) {
  const p = cl(prog); if (p <= 0.01) return;
  const sc = ezOutBack(p, 1.5);
  g.save();
  g.translate(cx, cy);
  g.scale(sc, sc);
  // bóng đổ xiên của đầu đinh ghim xuống giấy
  g.fillStyle = 'rgba(20, 28, 36, 0.28)';
  g.beginPath(); g.ellipse(4, 7, 13, 11, 0.2, 0, Math.PI * 2); g.fill();
  // thân đinh & đầu tròn nổi
  g.fillStyle = col;
  g.beginPath(); g.arc(0, 0, 14, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(20, 28, 36, 0.35)'; g.lineWidth = 2; g.stroke();
  // vòng trong & ánh bóng
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath(); g.arc(-2, -2, 9, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.72)';
  g.beginPath(); g.arc(-4.5, -4.5, 3.6, 0, Math.PI * 2); g.fill();
  g.restore();
}

// sợi chỉ đỏ điều tra nối 2 đầu đinh ghim (có độ võng vật lý nhẹ + đổ bóng)
function drawRedYarn(g, x1, y1, x2, y2, prog = 1, sag = 28) {
  const p = ezOutExpo(cl(prog)); if (p <= 0.01) return;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + sag;
  const N = 28, end = Math.max(2, Math.round(N * p));
  const trace = (ox, oy) => {
    g.beginPath();
    for (let i = 0; i <= end; i++) {
      const u = Math.min(p, i / N);
      const x = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * mx + u * u * x2 + ox + jn(0.45);
      const y = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * my + u * u * y2 + oy + jn(0.45);
      i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
  };
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(20, 28, 36, 0.16)'; g.lineWidth = 5.5;
  trace(3, 6); g.stroke();
  g.strokeStyle = '#C93430'; g.lineWidth = 4.6;
  trace(0, 0); g.stroke();
  g.strokeStyle = 'rgba(255, 195, 185, 0.45)'; g.lineWidth = 1.4;
  trace(-0.8, -1.0); g.stroke();
  g.restore();
}

// khung ảnh Polaroid có cằm giấy trắng viết tay (dùng cho cảnh tranh xếp chồng & bảng ghim)
function drawPolaroidFrame(g, im, cx, cy, cw, ch, tilt, label, prog, seed = 11, fallbackTk = null, t = 0, imgs = null) {
  const p = cl(prog); if (p <= 0.01) return;
  const u = ezOutExpo(p);
  const sc = 0.84 + 0.16 * ezOutBack(p, 1.35);
  const pad = Math.max(12, Math.round(cw * 0.042));
  const chin = label ? Math.max(54, Math.round(ch * 0.19)) : Math.max(26, Math.round(ch * 0.10));
  const imgW = cw - pad * 2;
  const imgH = ch - pad - chin;

  g.save();
  g.globalAlpha *= cl(u * 2.2);
  g.translate(cx, cy + (1 - u) * 34);
  g.rotate(tilt);
  g.scale(sc, sc);
  // tờ polaroid giấy trắng kem + bóng đổ sâu
  g.save();
  g.shadowColor = 'rgba(30, 38, 48, 0.24)'; g.shadowBlur = 24; g.shadowOffsetX = 6; g.shadowOffsetY = 12;
  g.fillStyle = '#FFFDF9';
  g.beginPath(); g.roundRect(-cw / 2, -ch / 2, cw, ch, 6); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(164, 150, 128, 0.40)'; g.lineWidth = 1.6;
  g.beginPath(); g.roundRect(-cw / 2, -ch / 2, cw, ch, 6); g.stroke();

  const ix = -cw / 2 + pad, iy = -ch / 2 + pad;
  if (im && (im.naturalWidth || im.width)) {
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    const isPhoto = isFullSceneId(fallbackTk && fallbackTk.id) || (iw / ih > 1.15);
    g.save();
    g.beginPath(); g.rect(ix, iy, imgW, imgH); g.clip();
    if (isPhoto) {
      const k = Math.max(imgW / iw, imgH / ih) * 1.03;
      const dw = iw * k, dh = ih * k;
      g.drawImage(im, ix + (imgW - dw) / 2, iy + (imgH - dh) / 2, dw, dh);
      g.fillStyle = 'rgba(251, 243, 226, 0.05)'; g.fillRect(ix, iy, imgW, imgH);
    } else {
      g.fillStyle = '#F6F1E6'; g.fillRect(ix, iy, imgW, imgH);
      const pc = prepImg(im, 'auto').canvas;
      const k = Math.min((imgW * 0.82) / pc.width, (imgH * 0.82) / pc.height);
      g.drawImage(pc, ix + (imgW - pc.width * k) / 2, iy + (imgH - pc.height * k) / 2, pc.width * k, pc.height * k);
    }
    g.restore();
    g.strokeStyle = 'rgba(36, 48, 60, 0.14)'; g.lineWidth = 1.2; g.strokeRect(ix, iy, imgW, imgH);
  } else if (fallbackTk) {
    g.fillStyle = '#F6F1E6'; g.fillRect(ix, iy, imgW, imgH);
    drawToken(g, fallbackTk, 0, iy + imgH / 2, imgW * 0.85, imgH * 0.85, p, t, imgs, 40);
  }
  if (label) {
    const cleanLbl = String(label).replace(/[*=]/g, '').trim();
    let fz = Math.min(34, Math.max(20, Math.round(chin * 0.50)));
    g.font = `700 ${fz}px ${F_HAND}`;
    const tw = g.measureText(cleanLbl).width;
    if (tw > imgW - 8) fz = Math.max(18, Math.floor(fz * (imgW - 8) / tw));
    g.font = `700 ${fz}px ${F_HAND}`;
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(cleanLbl, 0, ch / 2 - chin / 2 + 2, imgW);
  }
  g.restore();
}

// phân tích số chạy bộ đếm (VD: "100 tỷ", "+250%", "10.000 năm", "3.5x")
function parseCounterVal(raw) {
  const s = String(raw || '').replace(/[*=]/g, '').trim();
  const m = s.match(/^([^\d\-+]*)([+\-]?\d[\d.,]*)(.*)$/);
  if (!m) return { prefix: '', num: 0, decimals: 0, useSep: false, suffix: s, hasNum: false };
  const prefix = m[1].trim();
  let numStr = m[2], suffix = m[3].trim();
  let useSep = false, decimals = 0;
  if (/^\d{1,3}(?:\.\d{3})+$/.test(numStr)) { useSep = true; numStr = numStr.replace(/\./g, ''); }
  else if (/^\d{1,3}(?:,\d{3})+$/.test(numStr)) { useSep = true; numStr = numStr.replace(/,/g, ''); }
  else {
    numStr = numStr.replace(',', '.');
    const dm = numStr.match(/\.(\d+)/);
    if (dm) decimals = dm[1].length;
    if (Math.abs(parseFloat(numStr)) >= 1000 && !decimals) useSep = true;
  }
  const num = parseFloat(numStr);
  return { prefix, num: Number.isFinite(num) ? num : 0, decimals, useSep, suffix, hasNum: Number.isFinite(num) };
}

function formatCounterVal(pv, frac) {
  if (!pv || !pv.hasNum) return (pv && pv.suffix) || '';
  const cur = pv.num * cl(frac);
  let body;
  if (pv.decimals > 0) body = cur.toFixed(pv.decimals);
  else {
    const iv = Math.round(cur);
    body = pv.useSep ? iv.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') : String(iv);
  }
  const sp = pv.suffix && !/^[%x×°+]/.test(pv.suffix) ? ' ' : '';
  return `${pv.prefix}${body}${sp}${pv.suffix}`;
}

// nét gạch xoẹt bút đỏ 2 đường dứt khoát (cảnh gạch sửa định kiến)
function drawHandStrike(g, x1, y1, x2, y2, prog, col = RED, lw = 9) {
  const p = cl(prog); if (p <= 0.01) return;
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
  const p1 = ezOutExpo(cl(p / 0.58));
  const ex1 = x1 + (x2 - x1) * p1, ey1 = y1 + (y2 - y1) * p1;
  g.beginPath();
  g.moveTo(x1 + jn(1.4), y1 + jn(1.4));
  g.quadraticCurveTo((x1 + ex1) / 2, (y1 + ey1) / 2 - 12 * p1 + jn(2.0), ex1 + jn(1.4), ey1 + jn(1.4));
  g.stroke();
  if (p > 0.42) {
    const p2 = ezOutExpo(cl((p - 0.42) / 0.58));
    const sx2 = x1 + (x2 - x1) * 0.08, sy2 = y1 + 14;
    const ex2 = sx2 + (x2 - sx2) * 0.92 * p2, ey2 = sy2 + (y2 - y1 - 24) * p2;
    g.lineWidth = lw * 0.72; g.globalAlpha *= 0.82;
    g.beginPath();
    g.moveTo(sx2 + jn(1.2), sy2 + jn(1.2));
    g.quadraticCurveTo((sx2 + ex2) / 2, (sy2 + ey2) / 2 + 10 * p2, ex2 + jn(1.2), ey2 + jn(1.2));
    g.stroke();
  }
  g.restore();
}

// vẽ dòng chữ khổng lồ LỒNG HÌNH TRỰC TIẾP (VD: "ĐỪNG [dong_ho] *CHỜ ĐỢI*")
function drawInlineGraphicLine(g, rawLine, cx, cy, baseSize, maxW, prog, t, imgs) {
  // tách thành các phần tử: đồ vật ([id] hoặc @id) xen lẫn từ văn bản
  const parts = [];
  const rx = /\[([a-z0-9_@]+)\]|@([a-z0-9_]+)/gi;
  let last = 0, m;
  const pushText = txt => {
    for (const w of buildRichWords(txt, false)) parts.push({ kind: 'word', ...w });
  };
  while ((m = rx.exec(rawLine))) {
    if (m.index > last) pushText(rawLine.slice(last, m.index));
    const id = (m[1] || m[2] || '').replace(/^@/, '').toLowerCase();
    parts.push({ kind: 'icon', id, tk: { loai: 'anh', id, mode: 'auto' }, sp: true });
    last = rx.lastIndex;
  }
  if (last < rawLine.length) pushText(rawLine.slice(last));
  if (!parts.length) return { width: 0, height: 0 };

  let fitted = baseSize, lines = [];
  for (let pass = 0; pass < 8; pass++) {
    lines = [];
    let cur = [], curW = 0;
    const iconBox = fitted * 1.92;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      let ww = iconBox, sw = fitted * 0.34, sz = fitted, wt = 850;
      if (p.kind === 'word') {
        sz = p.red ? Math.round(fitted * 1.24) : fitted;
        wt = p.red ? 900 : 800;
        g.font = `${wt} ${sz}px ${F_BOLD}`;
        ww = g.measureText(p.text).width;
        sw = p.sp || (parts[i + 1] && parts[i + 1].kind === 'icon') ? g.measureText(' ').width * 1.18 : 0;
      }
      const item = { ...p, ww, sw, sz, wt, idx: i, iconBox };
      if (cur.length && curW + ww > maxW) { lines.push(cur); cur = [item]; curW = ww + sw; }
      else { cur.push(item); curW += ww + sw; }
    }
    if (cur.length) lines.push(cur);
    const totalW = lines.reduce((mx, ln) => Math.max(mx, ln.reduce((s, x, k) => s + x.ww + (k < ln.length - 1 ? x.sw : 0), 0)), 0);
    if (totalW <= maxW * 1.02 && lines.length <= 3 || fitted <= 34) break;
    fitted = Math.max(34, Math.floor(fitted * 0.88));
  }

  const lh = fitted * 1.56;
  const totalH = lines.length * lh;
  const totalItems = Math.max(1, parts.length);
  let yCur = cy - totalH / 2;

  lines.forEach(ln => {
    const lineW = ln.reduce((s, x, k) => s + x.ww + (k < ln.length - 1 ? x.sw : 0), 0);
    let x = cx - lineW / 2;
    const yMid = yCur + lh / 2;
    ln.forEach((it, k) => {
      const startP = (it.idx / totalItems) * 0.68;
      const wp = prog >= 0.999 ? 1 : cl((prog - startP) / 0.34);
      if (wp > 0.01) {
        if (it.kind === 'icon') {
          const pop = ezOutBack(wp, 1.5);
          const icx = x + it.ww / 2;
          drawWashBlob(g, icx, yMid, it.iconBox * 0.56, it.iconBox * 0.48, 'rgba(232, 179, 57, 0.16)');
          drawToken(g, it.tk, icx, yMid, it.iconBox * (0.75 + 0.25 * pop), it.iconBox * (0.75 + 0.25 * pop), wp, t, imgs, 40);
        } else {
          const e = it.red ? ezOutBack(wp, 1.3) : ezOutExpo(wp);
          g.save();
          g.font = `${it.wt} ${it.sz}px ${F_BOLD}`;
          g.textBaseline = 'middle'; g.textAlign = 'left';
          if (it.hl) {
            const padX = Math.max(7, it.sz * 0.14);
            g.fillStyle = HL_WASH;
            g.beginPath();
            g.roundRect(x - padX, yMid - it.sz * 0.54, (it.ww + padX * 2) * ezOutExpo(wp), it.sz * 1.12, 10);
            g.fill();
          }
          g.globalAlpha *= cl(wp * 3);
          g.fillStyle = it.red ? RED : INK;
          g.translate(x + it.ww / 2, yMid + (1 - e) * 22);
          const sc = it.red ? (0.78 + 0.22 * e) : (0.94 + 0.06 * e);
          g.scale(sc, sc);
          g.fillText(it.text, -it.ww / 2, 0);
          g.restore();
        }
      }
      x += it.ww + (k < ln.length - 1 ? it.sw : 0);
    });
    yCur += lh;
  });
  return { width: maxW, height: totalH };
}

// vẽ vòng tròn tỉ lệ màu nước vẽ tay (0% -> target%)
function drawProgressRing(g, cx, cy, r, targetPct, prog, col = RED) {
  const p = ezOutExpo(cl(prog));
  const curPct = Math.round(targetPct * p);
  const startA = -Math.PI / 2;
  const endA = startA + (Math.PI * 2) * (cl(targetPct, 1, 100) / 100) * p;
  // vòng nền mờ
  g.save();
  g.strokeStyle = 'rgba(36, 48, 60, 0.10)'; g.lineWidth = r * 0.19; g.lineCap = 'round';
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  // cung màu chính vẽ tay có rung nhẹ 6fps
  const steps = Math.max(4, Math.round(48 * p));
  g.strokeStyle = col; g.lineWidth = r * 0.20; g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = startA + (endA - startA) * (i / steps);
    const rr = r + Math.sin(a * 4) * 2.2 + jn(0.9);
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
  }
  g.stroke();
  // con số đếm sống ở giữa
  g.font = `900 ${Math.round(r * 0.56)}px ${F_BOLD}`;
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(`${curPct}%`, cx, cy + 4);
  g.restore();
}

// ---------------- nét vẽ tay sống 6fps (hand-drawn line boil / wiggle) ----------------
let _g, _boil = 0, _seed = 1;
const jn = (amp = 1.2) => { _seed = (Math.imul(_seed, 1664525) + 1013904223) >>> 0; return ((_seed / 4294967296) - 0.5) * 2 * amp; };
function setStroke(w = 3.8, col = INK) { _g.strokeStyle = col; _g.lineWidth = w; _g.lineCap = 'round'; _g.lineJoin = 'round'; }

function wLine(x1, y1, x2, y2, w = 3.6, col = INK, amp = 1.2) {
  setStroke(w, col);
  const mx = (x1 + x2) / 2 + jn(amp * 1.4), my = (y1 + y2) / 2 + jn(amp * 1.4);
  _g.beginPath(); _g.moveTo(x1 + jn(amp * 0.5), y1 + jn(amp * 0.5)); _g.quadraticCurveTo(mx, my, x2 + jn(amp * 0.5), y2 + jn(amp * 0.5)); _g.stroke();
}
function wOval(cx, cy, rx, ry, w = 3.4, col = INK, fill = null, amp = 1.0) {
  const N = 26; _g.beginPath();
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2;
    const x = cx + (rx + jn(amp)) * Math.cos(a), y = cy + (ry + jn(amp)) * Math.sin(a);
    i === 0 ? _g.moveTo(x, y) : _g.lineTo(x, y);
  }
  _g.closePath();
  if (fill) { _g.fillStyle = fill; _g.fill(); }
  if (w > 0) { setStroke(w, col); _g.stroke(); }
}

// đường kẻ mực vẽ tay chạy dần (dùng chia cột so sánh / đường lề danh sách thay cho khung Card SaaS)
function drawHandLine(g, x1, y1, x2, y2, prog, col = 'rgba(36,48,60,0.28)', lw = 3.6) {
  const p = ezOut(cl(prog)); if (p <= 0.01) return;
  const segs = 14, end = Math.max(1, Math.round(segs * p));
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i <= end; i++) {
    const u = Math.min(p, i / segs);
    const x = x1 + (x2 - x1) * u + jn(1.4);
    const y = y1 + (y2 - y1) * u + jn(1.4);
    i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
  }
  g.stroke();
  g.restore();
}

// vòng khoanh bút mực vẽ tay quanh con số/từ khóa (kiểu khoanh bút đỏ trên giấy)
function drawHandCircle(g, cx, cy, rx, ry, prog, col = RED, lw = 6.5) {
  const p = ezOut(cl(prog)); if (p <= 0.02) return;
  const N = 40, end = Math.max(2, Math.round(N * p));
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i <= end; i++) {
    const u = Math.min(p, i / N);
    const a = -Math.PI * 0.65 + u * Math.PI * 2.16;
    const wob = 1 + Math.sin(a * 3 + 0.7) * 0.035 + (u > 0.92 ? (u - 0.92) * 0.45 : 0);
    const x = cx + Math.cos(a) * rx * wob + jn(1.3);
    const y = cy + Math.sin(a) * ry * wob + jn(1.3);
    i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
  }
  g.stroke();
  g.restore();
}

// tia nhấn bút mực nhỏ vui mắt bật quanh hình/chữ
function drawSparkles(g, cx, cy, rx, ry, prog, col = GOLD) {
  const p = ezOut(cl(prog)); if (p <= 0.02) return;
  const angs = [-2.45, -0.68, 0.58, 2.52];
  g.save(); g.strokeStyle = col; g.lineWidth = 4.5; g.lineCap = 'round';
  g.globalAlpha *= cl(p * 1.6);
  for (const a of angs) {
    const x0 = cx + Math.cos(a) * rx, y0 = cy + Math.sin(a) * ry;
    const len = 24 * p;
    g.beginPath();
    g.moveTo(x0 + jn(0.9), y0 + jn(0.9));
    g.lineTo(x0 + Math.cos(a) * len + jn(1.1), y0 + Math.sin(a) * len + jn(1.1));
    g.stroke();
  }
  g.restore();
}

// vệt màu nước nền siêu nhẹ sau vật thể chính (thay cho khung Card trắng SaaS)
function drawWashBlob(g, cx, cy, rx, ry, rgba = 'rgba(232, 179, 57, 0.13)') {
  g.save();
  const rad = g.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.12, cx, cy, Math.max(rx, ry));
  rad.addColorStop(0, rgba);
  rad.addColorStop(0.65, rgba.replace(/[\d.]+\)$/, m => (parseFloat(m) * 0.55).toFixed(3) + ')'));
  rad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rad;
  g.beginPath(); g.ellipse(cx, cy, rx, ry, -0.14, 0, Math.PI * 2); g.fill();
  g.restore();
}

// chỉ giữ drawCard cho khung ảnh chụp thật (photo polaroid) & ô giữ chỗ báo thiếu ảnh
function drawCard(g, x, y, w, h, opts = {}) {
  const { radius = 16, accent = '', fill = CARD, border = CARD_LINE } = opts;
  g.save();
  g.shadowColor = 'rgba(36, 48, 60, 0.09)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
  g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, radius); g.fill();
  g.restore();
  if (accent) {
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, radius); g.clip();
    g.fillStyle = accent; g.fillRect(x, y, w, 7); g.restore();
  }
  g.save(); g.strokeStyle = border; g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, w, h, radius); g.stroke(); g.restore();
}

// mũi tên cong vẽ tay theo tiến độ 0..1 (có rung nhẹ 6fps)
function drawArrow(g, x1, y1, cx, cy, x2, y2, prog, col = INK, lw = 5.5) {
  const p = ez(prog); if (p <= 0.01) return;
  const N = Math.max(4, Math.round(28 * p));
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  let px = x1, py = y1, lx = x1, ly = y1;
  for (let i = 0; i <= N; i++) {
    const uu = Math.min(p, i / 28);
    const x = (1 - uu) * (1 - uu) * x1 + 2 * (1 - uu) * uu * cx + uu * uu * x2 + jn(0.95);
    const y = (1 - uu) * (1 - uu) * y1 + 2 * (1 - uu) * uu * cy + uu * uu * y2 + jn(0.95);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    if (i === N - 1) { px = x; py = y; }
    lx = x; ly = y;
  }
  g.stroke();
  if (p > 0.72) {
    const hp = ezOut((p - 0.72) / 0.28), ang = Math.atan2(ly - py, lx - px), sz = 23 * hp;
    g.beginPath();
    g.moveTo(lx + sz * Math.cos(ang + 2.55) + jn(0.8), ly + sz * Math.sin(ang + 2.55) + jn(0.8));
    g.lineTo(lx, ly);
    g.lineTo(lx + sz * Math.cos(ang - 2.55) + jn(0.8), ly + sz * Math.sin(ang - 2.55) + jn(0.8));
    g.stroke();
  }
  g.restore();
}

// dấu X đỏ san hô quẹt đậm vẽ tay
function drawRedX(g, cx, cy, sz, prog) {
  const p = cl(prog); if (p <= 0) return;
  const r = sz * 0.5;
  g.save(); g.strokeStyle = RED; g.lineWidth = Math.max(12, sz * 0.11); g.lineCap = 'round';
  const p1 = ez(p / 0.5);
  if (p1 > 0) {
    g.beginPath(); g.moveTo(cx - r + jn(1.2), cy - r + jn(1.2));
    g.quadraticCurveTo(cx + jn(2.5), cy + jn(2.5), cx - r + 2 * r * p1 + jn(1.2), cy - r + 2 * r * p1 + jn(1.2)); g.stroke();
  }
  const p2 = ez((p - 0.45) / 0.55);
  if (p2 > 0) {
    g.beginPath(); g.moveTo(cx + r + jn(1.2), cy - r + jn(1.2));
    g.quadraticCurveTo(cx + jn(2.5), cy + jn(2.5), cx + r - 2 * r * p2 + jn(1.2), cy - r + 2 * r * p2 + jn(1.2)); g.stroke();
  }
  g.restore();
}

// dấu tích ngọc lam vẽ tay trực tiếp lên giấy (BỎ khung tròn SaaS)
function drawCheck(g, cx, cy, r, prog, col = TEAL) {
  const p = cl(prog); if (p <= 0) return;
  g.save();
  g.strokeStyle = col; g.lineWidth = Math.max(5.5, r * 0.25); g.lineCap = 'round'; g.lineJoin = 'round';
  const x0 = cx - r * 0.52, y0 = cy + r * 0.04;
  const x1 = cx - r * 0.12, y1 = cy + r * 0.44;
  const x2 = cx + r * 0.58, y2 = cy - r * 0.44;
  const p1 = ezOut(cl(p / 0.42));
  g.beginPath();
  g.moveTo(x0 + jn(0.9), y0 + jn(0.9));
  g.lineTo(x0 + (x1 - x0) * p1 + jn(0.9), y0 + (y1 - y0) * p1 + jn(0.9));
  if (p > 0.38) {
    const p2 = ezOut(cl((p - 0.38) / 0.62));
    g.lineTo(x1 + (x2 - x1) * p2 + jn(0.9), y1 + (y2 - y1) * p2 + jn(0.9));
  }
  g.stroke();
  g.restore();
}

// nét gạch X san hô vẽ tay trực tiếp lên giấy (BỎ khung tròn SaaS)
function drawCrossBadge(g, cx, cy, r, prog) {
  const p = cl(prog); if (p <= 0) return;
  g.save();
  g.strokeStyle = RED; g.lineWidth = Math.max(5.5, r * 0.25); g.lineCap = 'round';
  const d = r * 0.46;
  const p1 = ezOut(cl(p / 0.48));
  g.beginPath();
  g.moveTo(cx - d + jn(1.0), cy - d + jn(1.0));
  g.lineTo(cx - d + 2 * d * p1 + jn(1.0), cy - d + 2 * d * p1 + jn(1.0));
  g.stroke();
  if (p > 0.42) {
    const p2 = ezOut(cl((p - 0.42) / 0.58));
    g.beginPath();
    g.moveTo(cx + d + jn(1.0), cy - d + jn(1.0));
    g.lineTo(cx + d - 2 * d * p2 + jn(1.0), cy - d + 2 * d * p2 + jn(1.0));
    g.stroke();
  }
  g.restore();
}

// 2 mũi tên ngọc lam tăng trưởng vẽ tay hai bên
function drawGreenUp(g, W, H, prog) {
  const p = ezOut(prog); if (p <= 0) return;
  const xs = W > H ? [W * 0.14, W * 0.86] : [W * 0.12, W * 0.88];
  const y0 = H * 0.72, y1 = H * 0.28, curY = y0 + (y1 - y0) * p;
  g.save(); g.strokeStyle = TEAL; g.fillStyle = TEAL; g.lineWidth = W > H ? 13 : 11; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const x of xs) {
    g.beginPath(); g.moveTo(x + jn(1.2), y0); g.quadraticCurveTo(x + jn(2.2), (y0 + curY) / 2, x + jn(1.2), curY + 20); g.stroke();
    const hs = (W > H ? 34 : 28) * Math.min(1, p * 1.4);
    g.beginPath(); g.moveTo(x, curY - hs * 0.4); g.lineTo(x - hs * 0.78, curY + hs * 0.88); g.lineTo(x + hs * 0.78, curY + hs * 0.88); g.closePath(); g.fill();
  }
  g.restore();
}

// nét gạch chân vẽ tay đôi nhẹ dưới tiêu đề chính (có rung 6fps)
function drawUnderline(g, cx, y, width, prog, col = RED) {
  const p = ezOut(cl(prog)); if (p <= 0.01) return;
  const x1 = cx - width / 2, x2 = x1 + width * p;
  g.save(); g.strokeStyle = col; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x1 + jn(1.1), y + jn(1.1)); g.quadraticCurveTo((x1 + x2) / 2 + jn(1.5), y - 6 * p + jn(1.4), x2 + jn(1.1), y + 1 + jn(1.1)); g.stroke();
  if (p > 0.35) {
    const p2 = ezOut((p - 0.35) / 0.65);
    const sx1 = cx - width * 0.34, sx2 = sx1 + width * 0.68 * p2;
    g.lineWidth = 3.2; g.globalAlpha *= 0.65;
    g.beginPath(); g.moveTo(sx1 + jn(1.0), y + 11 + jn(1.0)); g.quadraticCurveTo((sx1 + sx2) / 2, y + 8 + jn(1.2), sx2 + jn(1.0), y + 12 + jn(1.0)); g.stroke();
  }
  g.restore();
}

// ---------------- Kinetic Typography: chữ nhấn san hô (*...*) + highlight vàng (==...==) + tương phản cỡ + vật lý theo nghĩa ----------------
function detectWordPhysics(plainText) {
  const s = khongDau(plainText || '');
  if (!s) return '';
  if (/\b(roi|sup|do|tut|gay|mat|chim|thap|vo|nga|giam|xuong|day|tan)\b/.test(s)) return 'drop';
  if (/\b(ap luc|go bo|bop|nghet|ep|chat|ket|bo hep|gioi han|khoa|dong khung|cang thang|chen)\b/.test(s)) return 'squeeze';
  if (/\b(mo rong|tu do|but pha|vuon|rong|bay|tang|vuot|phong|phat trien|to lon|vo han|bung)\b/.test(s)) return 'expand';
  if (/\b(sai|dung|soc|so|gia|xao|ao tuong|hoang|giat|nguy|canh bao|bo cuoc|khong ai)\b/.test(s)) return 'shake';
  return '';
}

function parseRich(str, defaultFirstAccent = false) {
  let s = String(str || '').trim();
  const segs = [];
  if (!s) return segs;
  // chống lỗi AI bọc nguyên cả câu dài trong *...* (VD "*Chờ Đến Bao Giờ?*") gây đỏ đơn điệu toàn bộ tiêu đề
  const allStar = s.match(/^\*([^*]+)\*$/);
  if (allStar) {
    const words = allStar[1].trim().split(/\s+/);
    if (words.length >= 3) {
      const cut = Math.max(1, words.length - 2);
      s = words.slice(0, cut).join(' ') + ' *' + words.slice(cut).join(' ') + '*';
    }
  }
  const hasMarkup = /\*[^*]+\*|==[^=]+==/.test(s);
  if (hasMarkup) {
    const pushStar = (txt, hl) => {
      const rx = /\*([^*]+)\*/g; let last = 0, m;
      while ((m = rx.exec(txt))) {
        if (m.index > last) segs.push({ t: txt.slice(last, m.index), red: false, hl });
        segs.push({ t: m[1], red: true, hl });
        last = rx.lastIndex;
      }
      if (last < txt.length) segs.push({ t: txt.slice(last), red: false, hl });
    };
    const hrx = /==([^=]+)==/g; let last = 0, hm;
    while ((hm = hrx.exec(s))) {
      if (hm.index > last) pushStar(s.slice(last, hm.index), false);
      pushStar(hm[1], true);
      last = hrx.lastIndex;
    }
    if (last < s.length) pushStar(s.slice(last), false);
  } else if (defaultFirstAccent) {
    const m = s.match(/^([•\-\s]*)(\S+)(.*)$/);
    if (m) {
      if (m[1]) segs.push({ t: m[1], red: false, hl: false });
      segs.push({ t: m[2], red: true, hl: false });
      if (m[3]) segs.push({ t: m[3], red: false, hl: false });
    } else segs.push({ t: s, red: false, hl: false });
  } else {
    segs.push({ t: s, red: false, hl: false });
  }
  return segs;
}

function buildRichWords(text, defaultFirstAccent = false) {
  const segs = parseRich(text, defaultFirstAccent);
  const words = [];
  for (const sg of segs) {
    const parts = sg.t.split(/(\s+)/);
    for (const p of parts) {
      if (!p) continue;
      if (/^\s+$/.test(p)) {
        if (words.length) words[words.length - 1].sp = true;
      } else {
        words.push({ text: p, red: sg.red, hl: sg.hl, sp: false });
      }
    }
  }
  return words;
}

function layoutRichWords(g, words, baseSize, maxW, weight, kineticScale, heroRatio) {
  if (!words.length) return [];
  const hasAccent = words.some(w => w.red);
  const hasPlain = words.some(w => !w.red);
  const useScale = !!(kineticScale && hasAccent && hasPlain);
  const plainSz = useScale ? Math.max(18, Math.round(baseSize * 0.78)) : baseSize;
  const heroSz = useScale ? Math.round(baseSize * (heroRatio || 1.48)) : baseSize;
  const plainWt = useScale ? Math.min(weight, 650) : weight;
  const heroWt = useScale ? 900 : weight;

  const lines = [];
  let cur = [], curW = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const sz = w.red ? heroSz : plainSz;
    const wt = w.red ? heroWt : plainWt;
    g.font = `${wt} ${sz}px ${F_BOLD}`;
    const ww = g.measureText(w.text).width;
    const nextW = words[i + 1];
    const scaleBoundaryPad = (useScale && w.sp && nextW && nextW.red !== w.red) ? Math.round(baseSize * 0.16) : 0;
    const sw = (w.sp ? g.measureText(' ').width : 0) + scaleBoundaryPad;
    const item = { ...w, sz, wt, ww, sw, idx: i };
    if (cur.length && curW + ww > maxW) {
      lines.push(cur);
      cur = [item];
      curW = ww + sw;
    } else {
      cur.push(item);
      curW += ww + sw;
    }
  }
  if (cur.length) lines.push(cur);
  return lines.map(ln => {
    const maxSz = ln.reduce((m, w) => Math.max(m, w.sz), baseSize);
    const width = ln.reduce((s, w, k) => s + w.ww + (k < ln.length - 1 ? w.sw : 0), 0);
    return { words: ln, width, maxSz, lh: maxSz * 1.20 };
  });
}

function measureRichText(g, text, size, maxW, maxH, weight = 800, defaultFirstAccent = false, opts = {}) {
  const safeW = Math.max(1, Number.isFinite(maxW) ? maxW : 1e6);
  const safeH = Math.max(1, Number.isFinite(maxH) ? maxH : 1e6);
  const words = buildRichWords(text, defaultFirstAccent);
  const kineticScale = !!opts.kineticScale;
  const heroRatio = opts.heroRatio || 1.48;
  let fitted = size, lines = [];
  for (let pass = 0; pass < 10; pass++) {
    lines = layoutRichWords(g, words, fitted, safeW, weight, kineticScale, heroRatio);
    const totalH = lines.reduce((s, ln) => s + ln.lh, 0);
    const maxLineW = lines.reduce((m, ln) => Math.max(m, ln.width), 0);
    if (!lines.length || (totalH <= safeH && maxLineW <= safeW * 1.02) || fitted <= 16) break;
    const rH = totalH > safeH ? safeH / totalH : 1;
    const rW = maxLineW > safeW ? safeW / maxLineW : 1;
    fitted = Math.max(16, Math.floor(fitted * Math.min(0.90, rH, rW)));
  }
  const width = lines.reduce((m, ln) => Math.max(m, ln.width), 0);
  const height = lines.reduce((s, ln) => s + ln.lh, 0);
  return { size: fitted, lines, width, height, totalWords: words.length };
}

function drawRichText(g, text, cx, cy, size, maxW, prog = 1, align = 'center', weight = 800, maxH = Infinity, opts = {}) {
  const {
    defaultFirstAccent = false,
    baseColor = INK,
    accentColor = RED,
    hlColor = HL_WASH,
    kineticScale = false,
    heroRatio = 1.48,
    wordPhysics = true,
  } = opts;
  const layout = measureRichText(g, text, size, maxW, maxH, weight, defaultFirstAccent, { kineticScale, heroRatio });
  const lines = layout.lines;
  if (!lines.length) return { width: 0, height: 0, size: layout.size };

  const totalW = Math.max(1, layout.totalWords);
  // phát hiện tối đa 1 hiệu ứng vật lý ngữ nghĩa trên nhóm từ khóa *...* của câu
  const accentPhrase = lines.flatMap(l => l.words).filter(w => w.red).map(w => w.text).join(' ');
  const physics = wordPhysics ? detectWordPhysics(accentPhrase) : '';

  let yCursor = cy - layout.height / 2;
  g.save();
  g.textBaseline = 'middle';
  g.textAlign = 'left';

  lines.forEach(ln => {
    const yCenter = yCursor + ln.lh / 2;
    const xStart = align === 'center' ? cx - ln.width / 2 : (align === 'right' ? cx - ln.width : cx);

    // 1) Tính tọa độ từng từ trên dòng + tiến độ xuất hiện từng từ (word-level kinetic entrance)
    let x = xStart;
    const positioned = ln.words.map((w, k) => {
      const startP = (w.idx / totalW) * 0.72;
      const wordDur = Math.max(0.24, 0.95 / Math.sqrt(totalW));
      const wp = prog >= 0.999 ? 1 : cl((prog - startP) / wordDur);
      // căn baseline quang học khi 1 dòng có cả chữ nhỏ và từ khóa phóng to
      const optDy = (ln.maxSz - w.sz) * 0.14;
      const pos = { ...w, x, y: yCenter + optDy, wp };
      x += w.ww + (k < ln.words.length - 1 ? w.sw : 0);
      return pos;
    });

    // 2) Quét vệt bút highlight ==...== mượt từ trái sang phải (kiểu bút dạ thật)
    let run = null;
    const runs = [];
    for (let k = 0; k < positioned.length; k++) {
      const p = positioned[k];
      if (p.hl && p.wp > 0.02) {
        const endX = p.x + p.ww;
        if (!run) run = { x0: p.x, x1: endX, y: p.y, sz: p.sz, prog: p.wp };
        else { run.x1 = endX; run.sz = Math.max(run.sz, p.sz); run.prog = Math.min(run.prog, p.wp); }
      } else if (run) {
        runs.push(run); run = null;
      }
    }
    if (run) runs.push(run);

    if (runs.length) {
      g.fillStyle = hlColor;
      for (const r of runs) {
        const sweep = ezOutExpo(cl(r.prog * 1.15));
        const padX = Math.max(7, r.sz * 0.14);
        const topY = r.y - r.sz * 0.56;
        const boxH = r.sz * 1.14;
        const fullW = (r.x1 - r.x0) + padX * 2;
        g.save();
        g.beginPath();
        g.roundRect(r.x0 - padX, topY, Math.max(4, fullW * sweep), boxH, Math.max(6, r.sz * 0.16));
        g.fill();
        g.restore();
      }
    }

    // 3) Vẽ từng từ với tương phản cỡ, easing nảy (easeOutBack) và vật lý ngữ nghĩa
    const accentOnLine = positioned.filter(p => p.red);
    const accentMidX = accentOnLine.length ? accentOnLine.reduce((s, p) => s + (p.x + p.ww / 2), 0) / accentOnLine.length : 0;
    for (const p of positioned) {
      if (p.wp <= 0.01) continue;
      const wp = p.wp;
      const isHero = p.red;
      const easeMove = isHero ? ezOutBack(wp, 1.35) : ezOutExpo(wp);
      let dx = 0, dy = (1 - easeMove) * (isHero ? 26 : 16);
      let scX = isHero ? (0.76 + 0.24 * easeMove) : (0.94 + 0.06 * easeMove);
      let scY = scX;
      let rot = 0;
      let tracking = 0;

      if (isHero && physics) {
        if (physics === 'drop') {
          const bd = ezOutBounceLight(wp);
          dy = -(1 - bd) * 56;
          rot = -0.042 * (1 - cl(wp * 1.3)) + (wp > 0.7 ? -0.014 : 0);
          scX = scY = 0.94 + 0.06 * ezOutExpo(wp);
        } else if (physics === 'squeeze') {
          const sq = ezOutExpo(wp);
          tracking = 1.2 - 3.0 * sq;
          scX = 1.03 - 0.09 * sq;
          scY = 0.97 + 0.06 * sq;
          // kéo cụm nhiều từ khóa sát lại nhau thay vì hở khoảng trắng ở giữa
          if (accentOnLine.length > 1) dx = (accentMidX - (p.x + p.ww / 2)) * 0.14 * sq;
          dy = (1 - sq) * 10;
        } else if (physics === 'expand') {
          const ex = ezOutExpo(wp);
          tracking = -1.2 + 4.4 * ex;
          scX = 0.94 + 0.09 * ex;
          scY = 0.95 + 0.06 * ex;
          if (accentOnLine.length > 1) dx = ((p.x + p.ww / 2) - accentMidX) * 0.07 * ex;
          dy = (1 - ex) * 12;
        } else if (physics === 'shake') {
          const amp = (1 - cl(wp * 1.15)) * 8.5;
          dx = Math.sin(wp * 28) * amp;
          rot = Math.sin(wp * 24) * (1 - cl(wp * 1.15)) * 0.045;
        }
      }

      g.save();
      g.globalAlpha *= cl(wp * 3.2);
      g.font = `${p.wt} ${p.sz}px ${F_BOLD}`;
      g.fillStyle = isHero ? accentColor : baseColor;
      const wcx = p.x + p.ww / 2;
      g.translate(wcx + dx, p.y + dy);
      if (rot) g.rotate(rot);
      g.scale(scX, scY);
      if (Math.abs(tracking) > 0.4) {
        const chars = [...p.text];
        const totalTrackW = chars.reduce((s, ch) => s + g.measureText(ch).width, 0) + tracking * Math.max(0, chars.length - 1);
        let cxCh = -totalTrackW / 2;
        for (const ch of chars) {
          g.fillText(ch, cxCh, 0);
          cxCh += g.measureText(ch).width + tracking;
        }
      } else {
        g.fillText(p.text, -p.ww / 2, 0);
      }
      g.restore();
    }
    yCursor += ln.lh;
  });
  g.restore();
  return { width: layout.width, height: layout.height, size: layout.size };
}

// ---------------- khung chữ & đám mây suy nghĩ phong cách sáng ----------------
function drawCalloutIcon(name, cx, cy, s, extra = '') {
  _g.save(); _g.translate(cx, cy); _g.scale(s, s);
  if (name === 'dam_may') {
    const msg = extra || '*Hoạt* Động Ra Sao?';
    const m = measureRichText(_g, msg, 32, 210, 78, 800);
    const w = Math.max(196, m.width + 56), h = Math.max(132, m.height + 52), x = -w / 2, y = -h / 2;
    _g.save();
    _g.shadowColor = 'rgba(36,48,60,0.08)'; _g.shadowBlur = 16; _g.shadowOffsetY = 6;
    _g.beginPath();
    _g.moveTo(x + w * .17, y + h * .75);
    _g.bezierCurveTo(x - 10, y + h * .75, x - 22, y + h * .57, x - 14, y + h * .44);
    _g.bezierCurveTo(x - 20, y + h * .20, x + 10, y + h * .08, x + w * .30, y + h * .18);
    _g.bezierCurveTo(x + w * .42, y - 8, x + w * .59, y - 7, x + w * .68, y + h * .18);
    _g.bezierCurveTo(x + w * .92, y + h * .10, x + w + 10, y + h * .30, x + w * .91, y + h * .48);
    _g.bezierCurveTo(x + w + 7, y + h * .70, x + w * .79, y + h * .81, x + w * .66, y + h * .75);
    _g.bezierCurveTo(x + w * .53, y + h * .94, x + w * .29, y + h * .91, x + w * .17, y + h * .75);
    _g.closePath();
    _g.fillStyle = CARD; _g.fill();
    _g.restore();
    setStroke(3.6, INK); _g.stroke();
    wOval(x + w * .25, y + h * .90, 11, 8, 2.6, INK, CARD, 0.25);
    wOval(x + w * .17, y + h * 1.03, 7, 5, 2.2, INK, CARD, 0.2);
    wOval(x + w * .11, y + h * 1.13, 4, 3, 1.8, INK, CARD, 0.15);
    drawRichText(_g, msg, 0, -2, 32, w - 50, 1, 'center', 800, h - 48);
  } else if (name === 'bong_thoai') {
    const msg = extra || '*Hỏi* Ngay!';
    const m = measureRichText(_g, msg, 36, 215, 84, 800);
    const w = Math.max(180, m.width + 52), h = Math.max(94, m.height + 36), x = -w / 2, y = -h / 2;
    _g.save();
    _g.shadowColor = 'rgba(36,48,60,0.08)'; _g.shadowBlur = 16; _g.shadowOffsetY = 6;
    _g.beginPath();
    _g.moveTo(x + 18, y); _g.lineTo(x + w - 18, y); _g.quadraticCurveTo(x + w, y, x + w, y + 18);
    _g.lineTo(x + w, y + h - 20); _g.quadraticCurveTo(x + w, y + h - 4, x + w - 18, y + h - 4);
    _g.lineTo(x + 56, y + h - 4); _g.lineTo(x + 30, y + h + 24); _g.lineTo(x + 30, y + h - 4);
    _g.lineTo(x + 18, y + h - 4); _g.quadraticCurveTo(x, y + h - 4, x, y + h - 20);
    _g.lineTo(x, y + 18); _g.quadraticCurveTo(x, y, x + 18, y); _g.closePath();
    _g.fillStyle = CARD; _g.fill();
    _g.restore();
    setStroke(3.6, INK); _g.stroke();
    drawRichText(_g, msg, 0, y + h / 2 - 4, 36, w - 36, 1, 'center', 800, h - 30);
  } else {
    const msg = extra || '*Ý* Chính';
    const m = measureRichText(_g, msg, 38, 240, 118, 800);
    const w = Math.max(186, m.width + 48), h = Math.max(90, m.height + 38);
    drawCard(_g, -w / 2, -h / 2, w, h, { radius: 18, accent: RED, dots: false });
    drawRichText(_g, msg, 0, 4, 38, w - 36, 1, 'center', 800, h - 30);
  }
  _g.restore();
}

// ---------------- tách nền trắng nối liền bên ngoài (dùng chung cho trình duyệt duyệt nháp & ảnh JPG cũ) ----------------
function matteWhiteCanvas(srcCanvas, opts = {}) {
  const { tol = 232, soft = 26, pad = 6 } = opts;
  const w = srcCanvas.width, h = srcCanvas.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(srcCanvas, 0, 0);
  const id = g.getImageData(0, 0, w, h), d = id.data;
  const n = w * h;
  // BFS chỉ từ viền ngoài vào các pixel gần trắng -> bảo toàn 100% vùng trắng bên trong mặt đồng hồ/sách/bóng đèn!
  const bg = new Uint8Array(n);
  const q = new Int32Array(n);
  let head = 0, tail = 0;
  const isNearWhite = idx => {
    const o = idx << 2;
    if (d[o + 3] < 24) return true;
    const r = d[o], gr = d[o + 1], b = d[o + 2];
    const mn = Math.min(r, gr, b), mx = Math.max(r, gr, b);
    const lum = r * 0.299 + gr * 0.587 + b * 0.114;
    return lum >= tol && (mx - mn) <= 28;
  };
  const tryPush = idx => {
    if (!bg[idx] && isNearWhite(idx)) { bg[idx] = 1; q[tail++] = idx; }
  };
  for (let x = 0; x < w; x++) { tryPush(x); tryPush((h - 1) * w + x); }
  for (let y = 1; y < h - 1; y++) { tryPush(y * w); tryPush(y * w + (w - 1)); }
  while (head < tail) {
    const p = q[head++], x = p % w, y = (p / w) | 0;
    if (x > 0) tryPush(p - 1);
    if (x < w - 1) tryPush(p + 1);
    if (y > 0) tryPush(p - w);
    if (y < h - 1) tryPush(p + w);
  }
  // xóa nền ngoài + làm mềm 1 vòng pixel rìa chống răng cưa/viền trắng
  const fringe = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    if (bg[p]) { d[(p << 2) + 3] = 0; continue; }
    const x = p % w, y = (p / w) | 0;
    if ((x > 0 && bg[p - 1]) || (x < w - 1 && bg[p + 1]) || (y > 0 && bg[p - w]) || (y < h - 1 && bg[p + w])) {
      fringe[p] = 1;
    }
  }
  for (let p = 0; p < n; p++) {
    if (!fringe[p]) continue;
    const o = p << 2;
    const lum = d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114;
    if (lum > tol - soft) {
      const k = cl((tol - lum) / soft);
      d[o + 3] = Math.round(d[o + 3] * k);
    }
  }
  g.putImageData(id, 0, 0);
  return cropAlphaCanvas(c, pad);
}

function cropAlphaCanvas(srcCanvas, pad = 6) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const g = srcCanvas.getContext('2d');
  const d = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (d[((row + x) << 2) + 3] > 16) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0 || y1 < y0) return srcCanvas;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const out = document.createElement('canvas'); out.width = cw; out.height = ch;
  out.getContext('2d').drawImage(srcCanvas, x0, y0, cw, ch, 0, 0, cw, ch);
  return out;
}

// chuẩn bị ảnh (cache 1 lần duy nhất): giữ nguyên alpha source-over, hỗ trợ ảnh chụp đóng khung & ảnh mực cũ
const IMG_PREP = new WeakMap();
function prepImg(img, mode = 'auto') {
  let cache = IMG_PREP.get(img);
  if (cache && cache[mode]) return cache[mode];
  const natW = img.naturalWidth || img.width || 400;
  const natH = img.naturalHeight || img.height || 400;
  const w = Math.min(760, natW);
  const h = Math.max(1, Math.round(w * (natH / Math.max(1, natW))));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);

  let result = { canvas: c, kind: 'alpha' };
  try {
    const d = g.getImageData(0, 0, w, h).data;
    // kiểm tra nhanh viền ngoài: có sẵn kênh alpha trong suốt hay nền trắng phẳng hay ảnh chụp
    let transparentBorder = 0, whiteBorder = 0, samples = 0;
    const samplePt = (x, y) => {
      const o = ((y * w + x) << 2);
      samples++;
      if (d[o + 3] < 230) { transparentBorder++; return; }
      const lum = d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114;
      const spread = Math.max(d[o], d[o + 1], d[o + 2]) - Math.min(d[o], d[o + 1], d[o + 2]);
      if (lum > 234 && spread < 22) whiteBorder++;
    };
    const stepX = Math.max(1, (w / 18) | 0), stepY = Math.max(1, (h / 18) | 0);
    for (let x = 0; x < w; x += stepX) { samplePt(x, 0); samplePt(x, h - 1); }
    for (let y = 0; y < h; y += stepY) { samplePt(0, y); samplePt(w - 1, y); }

    if (mode === 'muc') {
      // chế độ ảnh scan mực đen trắng cổ điển (tùy chọn :muc)
      const id = g.getImageData(0, 0, w, h), dd = id.data;
      for (let i = 0; i < dd.length; i += 4) {
        if (dd[i + 3] < 20) { dd[i] = dd[i + 1] = dd[i + 2] = 255; dd[i + 3] = 255; continue; }
        const lum = dd[i] * 0.299 + dd[i + 1] * 0.587 + dd[i + 2] * 0.114;
        if (lum > 228) {
          const k = cl((lum - 228) / 22);
          dd[i] = Math.round(dd[i] + (255 - dd[i]) * k);
          dd[i + 1] = Math.round(dd[i + 1] + (255 - dd[i + 1]) * k);
          dd[i + 2] = Math.round(dd[i + 2] + (255 - dd[i + 2]) * k);
        }
      }
      g.putImageData(id, 0, 0);
      result = { canvas: c, kind: 'multiply' };
    } else if (transparentBorder > samples * 0.25) {
      // PNG/WebP đã tách nền trong suốt chuẩn -> chỉ cắt gọn lề trong suốt và vẽ source-over!
      result = { canvas: cropAlphaCanvas(c, 6), kind: 'alpha' };
    } else if (mode !== 'khung' && whiteBorder > samples * 0.72) {
      // ảnh phác thảo nền trắng phẳng (VD file .jpg cũ) -> tách nền ngoài 1 lần duy nhất
      result = { canvas: matteWhiteCanvas(c, { tol: 232, soft: 26, pad: 6 }), kind: 'alpha' };
    } else {
      // ảnh chụp thật / ảnh có nền màu -> giữ nguyên và bọc trong khung ảnh sổ tay gọn đẹp
      result = { canvas: c, kind: 'photo' };
    }
  } catch (e) {
    result = { canvas: c, kind: 'alpha' };
  }
  if (!cache) { cache = {}; IMG_PREP.set(img, cache); }
  cache[mode] = result;
  return result;
}

// ---------------- đọc token ----------------
function parseToken(raw, warnArr, sceneIdx) {
  const s = String(raw || '').trim();
  if (!s) return { loai: 'chu', text: '' };
  // ảnh riêng @id hoặc @id(mô tả) hoặc @id:khung / @id:muc
  const am = s.match(/^@([a-z0-9_]+)(?:\s*\(([^)]+)\))?(?::(mau|muc|khung))?$/i);
  if (am) {
    const id = am[1].toLowerCase();
    return { loai: 'anh', id, mo_ta: (am[2] || OBJECT_DESCS[id] || '').trim(), mode: (am[3] || 'auto').toLowerCase(), builtin: OBJECTS.has(id) };
  }
  // mã đồ vật gốc hoặc callout (có thể kèm :chữ)
  const cm = s.match(/^([a-z_]+)(?::(.*))?$/i);
  if (cm) {
    const k = cm[1].toLowerCase(), ex = (cm[2] || '').trim();
    if (OBJECTS.has(k)) return { loai: 'anh', id: k, mo_ta: OBJECT_DESCS[k], mode: 'auto', builtin: true, label: ex };
    if (CALLOUT_ICONS.has(k)) return { loai: 'callout', ten: k, extra: ex };
    if (LEGACY_MAP[k]) {
      const target = LEGACY_MAP[k];
      if (warnArr) warnArr.push(`Cảnh ${sceneIdx}: mã cũ "${k}" đã tự chuyển sang đồ vật "${target}".`);
      return { loai: 'anh', id: target, mo_ta: OBJECT_DESCS[target], mode: 'auto', builtin: true, label: ex };
    }
    if (UNSUPPORTED_LEGACY.has(k)) {
      if (ex) {
        if (warnArr) warnArr.push(`Cảnh ${sceneIdx}: bỏ stickman cũ "${k}", chuyển dòng chữ sang khung ghi chú.`);
        return { loai: 'callout', ten: 'khung_chu', extra: ex };
      }
      if (warnArr) warnArr.push(`Cảnh ${sceneIdx}: mã stickman/icon cũ "${k}" đã bỏ — hãy thay bằng đồ vật trong kho (20 hình) hoặc @tên_ảnh.`);
      return { loai: 'legacy_missing', ten: k };
    }
  }
  return { loai: 'chu', text: s };
}

function isShortStat(tk) {
  if (!tk || tk.loai !== 'chu') return false;
  const clean = tk.text.replace(/[*=]/g, '').trim();
  if (!clean || clean.length > 14) return false;
  return /^[~<>±+]?\d[\d.,:/\-–x×%]*(\s*(%|x|h|g|p|k|m|b|tỷ|tr|phút|giờ|ngày|tuần|tháng|năm))?$/i.test(clean);
}

// ---------------- vẽ 1 phần tử: draw-on + nảy easeOutBack + bóng tiếp xúc giấy + sticker nền tối ----------------
function drawToken(g, tk, cx, cy, boxW, boxH, prog, t, imgs, fontSz = 64, textOpts = {}) {
  if (!tk || prog <= 0) return;
  if (textOpts && textOpts.skipId && tk.loai === 'anh' && tk.id === textOpts.skipId) return;
  if (tk.loai === 'chu') {
    const al = ezOutExpo(cl(prog * 3.5));
    g.save(); g.globalAlpha *= al;
    drawRichText(g, tk.text, cx, cy, fontSz, boxW * 0.94, prog, textOpts.align || 'center', textOpts.weight || 800, boxH * 0.90, textOpts);
    g.restore();
    return;
  }
  const u = ezOutExpo(cl(prog));
  const uPop = ezOutBack(cl(prog), 1.25);
  // rung thủ công kiểu stop-motion cắt giấy 5fps rất nhẹ (±0.6° góc nghiêng, ±1.6px dịch) để hình luôn "sống"
  const tkHash = ((tk.id || tk.ten || 'x').charCodeAt(0) * 31) & 127;
  const step5 = Math.floor(t * 5 + tkHash * 0.17);
  const wR = Math.sin(step5 * 2.13 + tkHash) * 0.0105;
  const wX = Math.cos(step5 * 1.77 + tkHash) * 1.5;
  const wY = Math.sin(step5 * 2.61 + tkHash) * 1.5 + (1 - u) * 18;
  const sc = 0.86 + 0.14 * uPop;

  g.save();
  g.globalAlpha *= cl(u * 2.4);
  g.translate(cx + wX, cy + wY);
  g.rotate(wR);
  g.scale(sc, sc);

  if (tk.loai === 'anh') {
    const im = imgs && imgs[tk.id];
    const hasLabel = !!tk.label;
    const imgH = hasLabel ? boxH * 0.74 : boxH;
    const imgY = hasLabel ? -boxH * 0.12 : 0;
    if (im && (im.complete !== false) && (im.naturalWidth || im.width)) {
      const p = prepImg(im, tk.mode || 'auto');
      const pc = p.canvas;
      const k = Math.min((boxW * 0.92) / pc.width, (imgH * 0.92) / pc.height);
      const dw = pc.width * k, dh = pc.height * k;
      // hiệu ứng draw-on quét chéo hữu cơ từ góc trên-trái sang dưới-phải trong quá trình xuất hiện
      const rev = ezOutExpo(cl(prog));
      g.save();
      if (rev < 0.995) {
        const halfW = dw * 0.62 + 28, halfH = dh * 0.62 + 28;
        const diag = (halfW + halfH) * 2;
        const cut = -halfW - halfH + diag * rev;
        g.beginPath();
        g.moveTo(-halfW - 22, imgY - halfH - 22);
        g.lineTo(cut + halfH + 22, imgY - halfH - 22);
        const mx = cut + jn(8), my = imgY + jn(8);
        g.lineTo(mx, my);
        g.lineTo(-halfW - 22, imgY + cut + halfW + 22);
        g.closePath();
        g.clip();
      }
      if (p.kind === 'photo') {
        if (_style === 'vox') {
          const pad = 12;
          g.save();
          g.rotate(tkHash % 2 === 0 ? -0.024 : 0.022);
          g.save();
          g.shadowColor = 'rgba(36, 48, 60, 0.22)'; g.shadowBlur = 18; g.shadowOffsetX = 4; g.shadowOffsetY = 9;
          g.fillStyle = '#FCF9F2';
          traceTornRect(g, -dw / 2 - pad, imgY - dh / 2 - pad, dw + pad * 2, dh + pad * 2, 700 + tkHash, 2.8, 18);
          g.fill();
          g.restore();
          g.drawImage(pc, -dw / 2, imgY - dh / 2, dw, dh);
          drawWashiTape(g, 0, imgY - dh / 2 - pad + 2, Math.min(92, dw * 0.44), 22, -0.04, 'rgba(232, 179, 57, 0.68)');
          g.restore();
        } else if (_style === 'chan_that') {
          const pad = 6;
          g.save();
          g.shadowColor = 'rgba(20, 28, 36, 0.22)'; g.shadowBlur = 22; g.shadowOffsetY = 10;
          g.fillStyle = '#FFFFFF';
          g.beginPath(); g.roundRect(-dw / 2 - pad, imgY - dh / 2 - pad, dw + pad * 2, dh + pad * 2, 10); g.fill();
          g.restore();
          g.save();
          g.beginPath(); g.roundRect(-dw / 2, imgY - dh / 2, dw, dh, 6); g.clip();
          g.drawImage(pc, -dw / 2, imgY - dh / 2, dw, dh);
          g.restore();
        } else {
          const pad = 12;
          g.save();
          g.rotate(-0.018);
          drawCard(g, -dw / 2 - pad, imgY - dh / 2 - pad, dw + pad * 2, dh + pad * 2 + 12, { radius: 14 });
          g.beginPath(); g.roundRect(-dw / 2, imgY - dh / 2, dw, dh, 8); g.clip();
          g.drawImage(pc, -dw / 2, imgY - dh / 2, dw, dh);
          g.restore();
        }
      } else if (p.kind === 'multiply') {
        g.save();
        g.globalCompositeOperation = 'multiply';
        g.drawImage(pc, -dw / 2, imgY - dh / 2, dw, dh);
        g.restore();
      } else if (_style === 'vox') {
        // ✂️ VOX Paper Cutout Sticker: viền giấy trắng cắt tay + bóng nổi rõ trên mặt giấy
        const st = prepStickerCutout(pc);
        const ks = Math.min((boxW * 0.94) / st.width, (imgH * 0.94) / st.height);
        const sw = st.width * ks, sh = st.height * ks;
        g.save();
        g.shadowColor = 'rgba(36, 48, 60, 0.22)';
        g.shadowBlur = 14; g.shadowOffsetX = 5; g.shadowOffsetY = 9;
        g.drawImage(st, -sw / 2, imgY - sh / 2, sw, sh);
        g.restore();
      } else {
        // bóng tiếp xúc giấy 2 tầng mềm tạo cảm giác đồ vật nổi nhẹ trên mặt giấy
        g.save();
        const sh = g.createRadialGradient(0, imgY + dh * 0.48, dw * 0.04, 0, imgY + dh * 0.48, dw * 0.40);
        sh.addColorStop(0, 'rgba(36, 48, 60, 0.13)');
        sh.addColorStop(0.6, 'rgba(36, 48, 60, 0.05)');
        sh.addColorStop(1, 'rgba(36, 48, 60, 0)');
        g.fillStyle = sh;
        g.beginPath();
        g.ellipse(0, imgY + dh * 0.48, dw * 0.40, Math.max(7, dh * 0.065), 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
        g.drawImage(pc, -dw / 2, imgY - dh / 2, dw, dh);
      }
      g.restore();
    } else {
      const pw = Math.min(boxW * 0.72, 280), ph = Math.min(imgH * 0.72, 220);
      drawCard(g, -pw / 2, imgY - ph / 2, pw, ph, { radius: 18, accent: GOLD });
      g.font = `700 24px ${F_BOLD}`; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('@' + tk.id, 0, imgY - 12);
      g.font = `500 18px ${F_BOLD}`; g.fillStyle = MUTED; g.fillText('(chưa có ảnh)', 0, imgY + 18);
    }
    if (hasLabel) {
      drawRichText(g, tk.label, 0, boxH * 0.38, Math.min(36, fontSz * 0.62), boxW * 0.94, prog, 'center', 700, boxH * 0.24, textOpts);
    }
  } else if (tk.loai === 'callout') {
    const baseW = tk.ten === 'khung_chu' ? 290 : 300, baseH = tk.ten === 'dam_may' ? 230 : 200;
    const s = Math.min(boxW / baseW, boxH / baseH);
    drawCalloutIcon(tk.ten, 0, 0, s, tk.extra);
  } else if (tk.loai === 'legacy_missing') {
    const pw = Math.min(boxW * 0.72, 310), ph = Math.min(boxH * 0.56, 180);
    drawCard(g, -pw / 2, -ph / 2, pw, ph, { radius: 18, accent: RED });
    g.font = `700 22px ${F_BOLD}`; g.fillStyle = RED; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`Đã bỏ "${tk.ten}"`, 0, -14);
    g.font = `500 17px ${F_BOLD}`; g.fillStyle = MUTED; g.fillText('Hãy đổi sang đồ vật mới', 0, 18);
  }
  g.restore();
}

// ---------------- đọc kịch bản (15 hình thái sáng tạo VOX 100% tông sáng ấm, KHÔNG lặp khung) ----------------
const LAYOUT_MAP = {
  // 4 chế độ dàn khung cho cảnh tranh (xoay vòng tự động hoặc chỉ định trực tiếp)
  'tranh': 'tranh', 'toan canh': 'tranh', 'tranh toan canh': 'tranh', 'tranh mau nuoc': 'tranh', 'tranh ve': 'tranh', 'minh hoa': 'tranh', 'boi canh': 'tranh',
  'tranh cat dan': 'tranh', 'tranh washi': 'tranh',
  'tranh chia doi': 'tranh', 'chia doi': 'tranh',
  'tranh can canh': 'tranh', 'can canh': 'tranh', 'soi chi tiet': 'tranh',
  'tranh chong anh': 'tranh', 'tranh xep chong': 'tranh', 'tranh polaroid': 'tranh', 'chong anh': 'tranh', 'xep chong': 'tranh', 'polaroid': 'tranh',
  // 6 hình thái VOX biên tập mới (chương, báo chí, bảng ghim chỉ đỏ, trích dẫn, dòng thời gian, bộ đếm)
  'chuong': 'chuong', 'mo chuong': 'chuong', 'chapter': 'chuong', 'phan': 'chuong',
  'bao chi': 'bao_chi', 'bai bao': 'bao_chi', 'tai lieu': 'bao_chi', 'nghien cuu': 'bao_chi', 'news': 'bao_chi', 'bao': 'bao_chi',
  'bang ghim': 'bang_ghim', 'ghim anh': 'bang_ghim', 'chi do': 'bang_ghim', 'dieu tra': 'bang_ghim', 'pinboard': 'bang_ghim',
  'trich dan': 'trich_dan', 'cau noi': 'trich_dan', 'quote': 'trich_dan',
  'dong thoi gian': 'dong_thoi_gian', 'moc thoi gian': 'dong_thoi_gian', 'lich su': 'dong_thoi_gian', 'timeline': 'dong_thoi_gian',
  'bo dem': 'bo_dem', 'dem so': 'bo_dem', 'thong ke': 'bo_dem', 'so lieu': 'bo_dem', 'counter': 'bo_dem',
  // 8 hình thái sáng tạo nền tảng
  'long chu': 'long_chu', 'chu long': 'long_chu', 'chu long hinh': 'long_chu', 'inline': 'long_chu',
  'gach sua': 'gach_sua', 'gach bo sua': 'gach_sua', 'gach bo dinh kien': 'gach_sua', 'gach xoa': 'gach_sua', 'sua tay': 'gach_sua', 'phan bien': 'gach_sua', 'dao cuc': 'gach_sua', 'twist': 'gach_sua',
  'duong cong': 'duong_cong', 'do thi': 'duong_cong', 'bieu do': 'duong_cong',
  'can nghieng': 'can_nghieng', 'bap benh': 'can_nghieng', 'can bap benh': 'can_nghieng', 'can doi trong': 'can_nghieng', 'can co hoc': 'can_nghieng', 'can bang': 'can_nghieng', 'doi trong': 'can_nghieng',
  'tang an': 'tang_an', 'mat cat': 'tang_an', 'mat cat tang an': 'tang_an', 'mat cat nuoc': 'tang_an', 'tang bang': 'tang_an', 'noi chim': 'tang_an',
  'hanh trinh': 'hanh_trinh', 'con duong': 'hanh_trinh', 'lo trinh': 'hanh_trinh', 'chang': 'hanh_trinh',
  'truyen tranh': 'truyen_tranh', 'cat dan': 'truyen_tranh', 'ghi chu': 'truyen_tranh', 'giay note': 'truyen_tranh', 'washi': 'truyen_tranh', 'storyboard': 'truyen_tranh', 'note': 'truyen_tranh',
  'ty le': 'ty_le', 'ti le': 'ty_le', 'vong tron': 'ty_le', 'vong tron ti le': 'ty_le', 'vong tron ty le': 'ty_le', 'phan tram': 'ty_le', 'ti le phan tram': 'ty_le', 'ty le phan tram': 'ty_le', 'thanh do': 'ty_le',
  // các bố cục cổ điển (vẫn tương thích 100% kịch bản cũ)
  'tieu de': 'tieu_de', 'chu': 'tieu_de', 'mo dau': 'tieu_de', 'muc': 'tieu_de', 'thoi quen': 'tieu_de',
  'don': 'don', 'canh don': 'don', 'canh': 'don', 'trai phai': 'don', 'hai ben': 'don', 'con so': 'don',
  'so sanh': 'so_sanh', 'doi chieu': 'so_sanh', 'sai dung': 'so_sanh',
  'quy trinh': 'quy_trinh', 'chuoi': 'quy_trinh', 'mui ten': 'quy_trinh',
  'toa tron': 'toa_tron', 'xung quanh': 'toa_tron',
  'danh sach': 'danh_sach', 'checklist': 'danh_sach', 'liet ke': 'danh_sach',
  'vong cung': 'vong_cung',
  're nhanh': 're_nhanh', 'phan nhanh': 're_nhanh',
  'hang ngang': 'hang_ngang', 'ba hinh': 'hang_ngang', 'chan dung': 'hang_ngang',
  'tang truong': 'tang_truong',
  'gach bo': 'gach_bo',
};
const TRANH_MODE_MAP = {
  'tranh cat dan': 'washi', 'tranh washi': 'washi',
  'tranh chia doi': 'chia_doi', 'chia doi': 'chia_doi',
  'tranh can canh': 'can_canh', 'can canh': 'can_canh', 'soi chi tiet': 'can_canh',
  'tranh chong anh': 'polaroid', 'tranh xep chong': 'polaroid', 'tranh polaroid': 'polaroid', 'chong anh': 'polaroid', 'xep chong': 'polaroid', 'polaroid': 'polaroid',
};
const TRANH_ROTATE = ['washi', 'chia_doi', 'can_canh', 'polaroid'];

const POST_HEADER_MAP = {
  'bai facebook': 'fb', 'bai fb': 'fb',
  'bai tiktok': 'tt', 'bai tt': 'tt',
  'bai youtube': 'yt', 'bai yt': 'yt',
  'binh luan ghim': 'ghim', 'comment ghim': 'ghim',
  'chu bia': 'bia',
  'bai dang': '__wrap__', 'bai dang seo': '__wrap__', 'bai dang va seo': '__wrap__',
};

function stripKeyMd(s) {
  return String(s || '')
    .replace(/^\s*#{1,6}\s+/, '')
    .replace(/^\s*[-•]\s+/, '')
    .replace(/^\*\*\s*([^*\n:]{1,32}?)\s*:\s*\*\*\s*/, '$1: ')
    .replace(/^\*\*\s*([^*\n:]{1,32}?)\s*\*\*\s*:\s*/, '$1: ')
    .replace(/^\*\*\s*([^*\n:]{1,32}?)\s*\*\*\s*$/, '$1')
    .replace(/^__\s*([^_\n:]{1,32}?)\s*:?\s*__\s*:?\s*/, '$1: ')
    .trim();
}

function cleanImgDesc(s) {
  return String(s || '').trim().replace(/^["'`“”]+|["'`“”]+$/g, '').trim();
}

function parse(text) {
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/^```.*$/gm, '');
  const kb = {
    ten: 'Sổ Tay Vẽ Tay', khung: 'ngang', giong: 'Hải Đăng', nhac: 'nhe_nhang', phude: false, phong_cach: 'vox',
    canh: [], anh: {}, anhRieng: {}, anhTranh: {},
    dang: { fb: '', tt: '', yt: '', ghim: '', bia: '' },
    bao: [],
  };
  let cur = null;
  let postKey = null;
  let tranhCount = 0;
  let chuongCount = 0;
  const pushCur = () => {
    if (!cur) return;
    if (!cur.loi && !cur.hienRaw) { cur = null; return; }
    const extraMeta = {};
    if (cur.kieu === 'tranh') {
      extraMeta.tranhIdx = tranhCount++;
      extraMeta.tranhMode = cur.tranhMode || '';
    }
    if (cur.kieu === 'chuong') {
      extraMeta.chuongIdx = ++chuongCount;
    }
    cur.items = parseHien(cur.kieu, cur.hienRaw, kb.anh, kb.anhRieng, kb.anhTranh, kb.bao, kb.canh.length + 1, extraMeta);
    kb.canh.push(cur);
    cur = null;
  };
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (!line) {
      if (postKey && postKey !== 'bia' && kb.dang[postKey]) kb.dang[postKey] += '\n';
      continue;
    }
    const lineNoBold = line.replace(/\*\*/g, '');
    const mh = lineNoBold.match(/^[-=*]{2,}\s*(?:CẢNH|CANH)\s*:?\s*(.*)$/i);
    if (mh) {
      postKey = null;
      pushCur();
      const kRaw = khongDau(mh[1] || 'don').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
      cur = { kieu: LAYOUT_MAP[kRaw] || 'don', tranhMode: TRANH_MODE_MAP[kRaw] || '', loi: '', hienRaw: '' };
      continue;
    }
    // kiểm tra tiêu đề phần bài đăng (BÀI FACEBOOK / BÀI TIKTOK / BÀI YOUTUBE / BÌNH LUẬN GHIM / CHỮ BÌA)
    const strippedLine = stripKeyMd(line);
    const postHeadMatch = strippedLine.replace(/^[-=*]{2,}\s*|\s*[-=*]{2,}$/g, '').match(/^([^:\n]{4,28}?)(?:\s*:\s*(.*))?$/);
    if (postHeadMatch) {
      const pk = POST_HEADER_MAP[khongDau(postHeadMatch[1]).replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim()];
      if (pk) {
        pushCur();
        if (pk === '__wrap__') { postKey = null; continue; }
        const val = (postHeadMatch[2] || '').trim();
        if (val) kb.dang[pk] = (kb.dang[pk] ? kb.dang[pk] + '\n' : '') + val;
        postKey = pk === 'bia' ? null : pk;
        continue;
      }
    }
    if (postKey) {
      const cleanedPostLine = /^[*_#-\s]*(?:TIÊU ĐỀ|TIEU DE|MÔ TẢ|MO TA|HASHTAG)\s*[:*_]+/i.test(line)
        ? strippedLine
        : line.replace(/^\*\*([^*]+?)\s*:\s*\*\*\s*/, '$1: ').replace(/^\*\*([^*]+?)\*\*\s*:\s*/, '$1: ');
      kb.dang[postKey] += (kb.dang[postKey] ? '\n' : '') + cleanedPostLine;
      continue;
    }

    const cleanLine = strippedLine.replace(/^\*\s+/, '');
    const bareImg = cleanLine.match(/^@([a-z0-9_]+)\s*[:=]\s*(.+)$/i);
    if (bareImg) {
      const id = bareImg[1].toLowerCase();
      const desc = cleanImgDesc(bareImg[2]);
      kb.anh[id] = desc;
      if (!OBJECTS.has(id)) kb.anhRieng[id] = desc;
      if (isFullSceneId(id)) kb.anhTranh[id] = true;
      continue;
    }
    const mm = cleanLine.match(/^([^:]{2,18}):\s*(.*)$/);
    if (mm) {
      const k = khongDau(mm[1]).replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim(), v = mm[2].trim();
      if (!cur) {
        if (k === 'ten' || k === 'tieu de') { if (v) kb.ten = v.replace(/^\*\*|\*\*$/g, '').trim(); }
        else if (k === 'khung') kb.khung = /doc/.test(khongDau(v)) ? 'doc' : /ca/.test(khongDau(v)) ? 'ca_hai' : 'ngang';
        else if (k === 'giong') { if (v) kb.giong = v; }
        else if (k === 'nhac') kb.nhac = khongDau(v).replace(/\s+/g, '_') || 'nhe_nhang';
        else if (k === 'phu de') kb.phude = !/^(tat|khong|0|no|off)$/.test(khongDau(v));
        else if (k === 'phong cach' || k === 'style') kb.phong_cach = normStyle(v);
        else if (k === 'anh' || k === 'hinh anh' || k === 'tranh') {
          const am = v.match(/^@?([a-z0-9_]+)\s*[:=]\s*(.+)$/i);
          if (am) {
            const id = am[1].toLowerCase();
            const desc = cleanImgDesc(am[2]);
            kb.anh[id] = desc;
            if (!OBJECTS.has(id)) kb.anhRieng[id] = desc;
            if (k === 'tranh' || isFullSceneId(id)) kb.anhTranh[id] = true;
          }
        }
        continue;
      }
      if (k === 'loi' || k === 'ke' || k === 'doc') { cur.loi = (cur.loi ? cur.loi + ' ' : '') + v; continue; }
      if (k === 'hien' || k === 'hinh' || k === 'bo cuc') { cur.hienRaw = (cur.hienRaw ? cur.hienRaw + ' ; ' : '') + v; continue; }
      if (k === 'anh' || k === 'hinh anh' || k === 'tranh') {
        const am = v.match(/^@?([a-z0-9_]+)\s*[:=]\s*(.+)$/i);
        if (am) {
          const id = am[1].toLowerCase();
          const desc = cleanImgDesc(am[2]);
          kb.anh[id] = desc;
          if (!OBJECTS.has(id)) kb.anhRieng[id] = desc;
          if (k === 'tranh' || isFullSceneId(id)) kb.anhTranh[id] = true;
        }
        continue;
      }
    }
    if (cur) cur.loi = (cur.loi ? cur.loi + ' ' : '') + line;
  }
  pushCur();
  for (const k of Object.keys(kb.dang)) {
    kb.dang[k] = String(kb.dang[k] || '').replace(/\n{3,}/g, '\n\n').trim();
  }
  if (!kb.canh.length) kb.bao.push('Chưa thấy cảnh nào (mỗi cảnh bắt đầu bằng "--- CẢNH: ...").');
  return kb;
}

function parseSideSpec(raw, reg, warnArr, sceneIdx) {
  let s = String(raw || '').trim();
  let tag = '';
  const m = s.match(/^(sai|dung|đúng|trai|trái|phai|phải)\s*=\s*(.+)$/i);
  if (m) {
    tag = khongDau(m[1]);
    s = m[2].trim();
  }
  // hỗ trợ dạng "dien_thoai : Lướt mạng vô định" (1 đồ vật + 1 nhãn ngắn bên dưới)
  const parts = s.split(/\s+:\s+/);
  if (parts.length === 2) {
    const tk = reg(parseToken(parts[0], warnArr, sceneIdx));
    return { tag, visual: tk.loai === 'chu' ? null : tk, text: tk.loai === 'chu' ? s : parts[1].trim() };
  }
  const tk = reg(parseToken(s, warnArr, sceneIdx));
  if (tk.loai === 'anh' && tk.label) {
    const lbl = tk.label;
    return { tag, visual: { ...tk, label: '' }, text: lbl };
  }
  return { tag, visual: tk.loai === 'chu' ? null : tk, text: tk.loai === 'chu' ? tk.text : '' };
}

function parseHien(kieu, raw, anhMap, anhRiengMap, anhTranhMap, warnArr, sceneIdx, meta = {}) {
  let s = String(raw || '').trim();
  let extraFx = '';
  if (/\+\s*dau_x\b/i.test(s)) { extraFx = 'dau_x'; s = s.replace(/\+\s*dau_x\b/i, '').trim(); }
  else if (/\+\s*tang_truong\b/i.test(s)) { extraFx = 'tang_truong'; s = s.replace(/\+\s*tang_truong\b/i, '').trim(); }
  const reg = (tk, isSceneArt = false) => {
    if (tk && tk.loai === 'anh') {
      if (!anhMap[tk.id]) anhMap[tk.id] = tk.mo_ta || OBJECT_DESCS[tk.id] || tk.id.replace(/_/g, ' ');
      if (!tk.builtin && !anhRiengMap[tk.id]) anhRiengMap[tk.id] = anhMap[tk.id];
      if (isSceneArt || isFullSceneId(tk.id)) anhTranhMap[tk.id] = true;
    }
    return tk;
  };
  const regInlineIcons = str => {
    const rx = /\[([a-z0-9_@]+)\]|@([a-z0-9_]+)/gi;
    let m;
    while ((m = rx.exec(str))) {
      const id = (m[1] || m[2] || '').replace(/^@/, '').toLowerCase();
      if (id.length >= 2) reg({ loai: 'anh', id, mo_ta: OBJECT_DESCS[id] || '', builtin: OBJECTS.has(id) }, false);
    }
  };

  // 1) TRANH / ẢNH TƯ LIỆU 4 CHẾ ĐỘ DÀN KHUNG: washi | chia_doi | can_canh | polaroid (xếp chồng 1–3 ảnh)
  if (kieu === 'tranh') {
    const parts = s.split(/\s*\|\s*/).filter(Boolean);
    const artRaw = parts[0] || '';
    const artChunks = artRaw.split(/\s*\+\s*/).filter(Boolean).slice(0, 3);
    const arts = [];
    for (const ch of artChunks) {
      const sp = parseSideSpec(ch, tk => reg(tk, true), warnArr, sceneIdx);
      if (sp.visual && sp.visual.loai === 'anh') {
        arts.push({ tk: sp.visual, label: sp.text || '' });
      }
    }
    if (!arts.length) {
      const first = parts[0] ? reg(parseToken(parts[0], warnArr, sceneIdx), true) : null;
      if (first && first.loai === 'anh') arts.push({ tk: first, label: '' });
    }
    const caption = arts.length ? (parts[1] || '').trim() : s;
    const callout = arts.length ? (parts[2] || '').trim() : '';
    let mode = meta.tranhMode || '';
    if (!mode) {
      if (arts.length >= 2) mode = 'polaroid';
      else if (callout) mode = 'can_canh';
      else mode = TRANH_ROTATE[(meta.tranhIdx || 0) % TRANH_ROTATE.length];
    }
    return { art: arts[0] ? arts[0].tk : null, arts, caption, callout, mode, fx: extraFx };
  }

  // 10) CHƯƠNG (Mở chương toàn màn hình: 01 | BẤT TỬ SINH HỌC | Phụ đề ngắn [| @anh])
  if (kieu === 'chuong') {
    const parts = s.split(/\s*\|\s*/).filter(Boolean);
    let num = String(meta.chuongIdx || 1).padStart(2, '0');
    let title = '', sub = '', visual = null;
    if (parts.length && /^((?:chương|chuong|phần|phan|part|chapter|#)?\s*\d{1,2})$/i.test(parts[0].trim())) {
      const dm = parts[0].match(/\d{1,2}/);
      num = dm ? dm[0].padStart(2, '0') : num;
      title = parts[1] || '';
      sub = parts[2] || '';
      if (parts[3]) {
        const cand = parseToken(parts[3], warnArr, sceneIdx);
        if (cand.loai === 'anh') visual = reg(cand);
      }
    } else {
      title = parts[0] || '';
      sub = parts[1] || '';
      if (parts[2]) {
        const cand = parseToken(parts[2], warnArr, sceneIdx);
        if (cand.loai === 'anh') visual = reg(cand);
        else if (!sub) sub = parts[2];
      }
    }
    return { num, title, sub, visual, fx: extraFx };
  }

  // 11) BÁO CHÍ (Trích bài báo/nghiên cứu quét bút dạ vàng: NGUỒN · 2025 | Tiêu đề | Trích đoạn ==highlight== [| @anh])
  if (kieu === 'bao_chi') {
    const parts = s.split(/\s*\|\s*/).filter(Boolean);
    let source = 'TƯ LIỆU BIÊN TẬP', headline = '', excerpt = '', visual = null;
    if (parts.length >= 3) {
      source = parts[0];
      headline = parts[1];
      excerpt = parts[2];
      if (parts[3]) {
        const cand = parseToken(parts[3], warnArr, sceneIdx);
        if (cand.loai === 'anh') visual = reg(cand, isFullSceneId(cand.id));
      }
    } else if (parts.length === 2) {
      headline = parts[0];
      excerpt = parts[1];
    } else {
      headline = parts[0] || '';
      excerpt = parts[0] || '';
    }
    return { source, headline, excerpt, visual, fx: extraFx };
  }

  // 12) BẢNG GHIM (2–4 ảnh/thẻ dán bảng nối sợi chỉ đỏ động: @anh1 : Nhãn 1 | @anh2 : Nhãn 2 | @anh3 : Nhãn 3)
  if (kieu === 'bang_ghim') {
    const cards = s.split(/\s*\|\s*/).filter(Boolean).slice(0, 4).map(x => parseSideSpec(x, tk => reg(tk, isFullSceneId(tk.id)), warnArr, sceneIdx));
    return { cards, fx: extraFx };
  }

  // 13) TRÍCH DẪN (Chân dung + câu nói lớn của nhân vật: @chan_dung | Câu nói *nhấn* | Tên nhân vật)
  if (kieu === 'trich_dan') {
    const parts = s.split(/\s*\|\s*/).filter(Boolean);
    let portrait = null, quote = '', author = '';
    const firstTk = parts[0] ? parseToken(parts[0], warnArr, sceneIdx) : null;
    if (firstTk && firstTk.loai === 'anh') {
      portrait = reg(firstTk, isFullSceneId(firstTk.id));
      quote = parts[1] || '';
      author = parts[2] || '';
    } else {
      quote = parts[0] || '';
      author = parts[1] || '';
    }
    quote = quote.replace(/^[“"']+|[”"']+$/g, '').trim();
    return { portrait, quote, author, fx: extraFx };
  }

  // 14) DÒNG THỜI GIAN (2–5 mốc: 1920 : Sự kiện 1 | 1970 : Sự kiện 2 | 2050 @ten_lua : Sự kiện 3)
  if (kieu === 'dong_thoi_gian') {
    const chunks = s.split(/\s*(?:\||->|→)\s*/).filter(Boolean).slice(0, 5);
    const stops = chunks.map((ch, idx) => {
      const m = ch.match(/^([^:]{1,22}?)\s*:\s*(.+)$/);
      let date = `0${idx + 1}`, body = ch.trim(), visual = null;
      if (m) {
        const left = m[1].trim();
        body = m[2].trim();
        const vm = left.match(/^(.+?)\s+(@?[a-z0-9_]+)$/i);
        if (vm) {
          const cand = parseToken(vm[2], warnArr, sceneIdx);
          if (cand.loai === 'anh') { date = vm[1].trim(); visual = reg(cand); }
          else date = left;
        } else {
          date = left;
        }
      }
      return { date, visual, text: body };
    });
    return { stops, fx: extraFx };
  }

  // 15) BỘ ĐẾM (Số chạy lớn HOẶC thanh so sánh: "100 tỷ | Tiêu đề | Chú thích" hoặc "A : 10000 năm ; B : 200 giây | Tiêu đề")
  if (kieu === 'bo_dem') {
    const parts = s.split(/\s*\|\s*/).filter(Boolean);
    if (parts[0] && parts[0].includes(';')) {
      const bars = parts[0].split(/\s*;\s*/).filter(Boolean).slice(0, 4).map(row => {
        const m = row.match(/^([^:]+?)\s*:\s*(.+)$/);
        const label = m ? m[1].trim() : row.trim();
        const rawVal = m ? m[2].trim() : '50';
        return { label, rawVal, pv: parseCounterVal(rawVal) };
      });
      return { kind: 'bars', bars, caption: parts.slice(1).join(' · ').trim(), fx: extraFx };
    }
    const rawVal = parts[0] || '100%';
    let visual = null, sub = parts[2] || '';
    if (parts[2]) {
      const cand = parseToken(parts[2], warnArr, sceneIdx);
      if (cand.loai === 'anh') { visual = reg(cand); sub = parts[3] || ''; }
    }
    return { kind: 'hero', rawVal, pv: parseCounterVal(rawVal), headline: parts[1] || '', sub, visual, fx: extraFx };
  }
  // 2) CHỮ KHỔNG LỒ LỒNG HÌNH TRỰC TIẾP (VD: ĐỪNG [dong_ho] *CHỜ ĐỢI* | HÃY [la_ban] ==BẮT ĐẦU==)
  if (kieu === 'long_chu') {
    const lines = s.split(/\s*\|\s*/).filter(Boolean).slice(0, 3);
    lines.forEach(regInlineIcons);
    return { lines, fx: extraFx };
  }
  // 3) GẠCH BỎ & VIẾT SỬA BẰNG BÚT TAY (VD: Kế hoạch 20 năm | *Không ai* biết trước! | @la_ban)
  if (kieu === 'gach_sua') {
    const parts = s.split(/\s*\|\s*/).filter(Boolean);
    let myth = parts[0] || '', truth = parts[1] || '', visual = null;
    if (parts[2]) {
      const cand = parseToken(parts[2], warnArr, sceneIdx);
      if (cand.loai === 'anh') visual = reg(cand);
    } else if (parts.length === 1) {
      truth = parts[0]; myth = '';
    }
    return { myth, truth, visual, fx: extraFx };
  }
  // 4) ĐỒ THỊ ĐƯỜNG CONG CÂU CHUYỆN (VD: thung_lung | Thời gian -> Kết quả | Thung lũng *nản lòng* -> Điểm *bứt phá*)
  if (kieu === 'duong_cong') {
    const parts = s.split(/\s*\|\s*/).filter(Boolean);
    const shapes = new Set(['tang', 'thung_lung', 'song', 'giam', 'cat_nhau']);
    let shape = 'thung_lung', idx = 0;
    if (parts[0] && shapes.has(khongDau(parts[0]).replace(/\s+/g, '_'))) {
      shape = khongDau(parts[0]).replace(/\s+/g, '_');
      idx = 1;
    }
    const axPart = parts[idx] || 'Thời gian -> Kết quả';
    const [xLbl = 'Thời gian', yLbl = 'Kết quả'] = axPart.split(/\s*(?:->|→|\/)\s*/);
    const notePart = parts[idx + 1] || parts[idx] || '';
    const [midLbl = '', endLbl = ''] = notePart.includes('->') || notePart.includes('→')
      ? notePart.split(/\s*(?:->|→)\s*/)
      : ['', notePart];
    return { shape, xLbl: xLbl.trim(), yLbl: yLbl.trim(), midLbl: midLbl.trim(), endLbl: endLbl.trim(), fx: extraFx };
  }
  // 5) CÂN BẬP BÊNH CƠ HỌC ĐỘNG (VD: @mat_na : Ảo tưởng | @la_ban : *Hành động* thực tế)
  if (kieu === 'can_nghieng') {
    const sides = s.split(/\s*\|\s*/).filter(Boolean).slice(0, 2).map(x => parseSideSpec(x, reg, warnArr, sceneIdx));
    return { left: sides[0] || { tag: 'nhe', visual: null, text: '' }, right: sides[1] || { tag: 'nang', visual: null, text: '' }, fx: extraFx };
  }
  // 6) MẶT CẮT TẦNG ẨN 10% NỔI / 90% CHÌM (VD: @chiec_cup : Thành quả *10%* | Nỗ lực ; Thất bại ; ==Kiên trì==)
  if (kieu === 'tang_an') {
    const parts = s.split(/\s*\|\s*/).filter(Boolean);
    const topSpec = parseSideSpec(parts[0] || 'Bề nổi *10%*', reg, warnArr, sceneIdx);
    const deepRaw = parts.slice(1).join(' ; ');
    const deepItems = deepRaw.split(/\s*;\s*/).map(x => x.trim()).filter(Boolean).slice(0, 4);
    return { top: topSpec, deep: deepItems.length ? deepItems : ['Nỗ lực thầm lặng', 'Thử và sai', '==Kiên trì== mỗi ngày'], fx: extraFx };
  }
  // 7) HÀNH TRÌNH ĐƯỜNG UỐN LƯỢN CHỮ S (2–4 chặng: @hat_giong : Thử nhỏ | @cuc_tay : Sửa sai | @ngon_hai_dang : *Bứt phá*)
  if (kieu === 'hanh_trinh') {
    const stops = s.split(/\s*(?:\||->|→)\s*/).filter(Boolean).slice(0, 4).map(x => parseSideSpec(x, reg, warnArr, sceneIdx));
    return { stops, fx: extraFx };
  }
  // 8) TRUYỆN TRANH / CẮT DÁN GIẤY NOTE WASHI (2–4 khung bật nối tiếp)
  if (kieu === 'truyen_tranh') {
    const panels = s.split(/\s*\|\s*/).filter(Boolean).slice(0, 4).map(x => parseSideSpec(x, reg, warnArr, sceneIdx));
    return { panels, fx: extraFx };
  }
  // 9) VÒNG TRÒN TỈ LỆ / THANH ĐO MÀU NƯỚC (VD: 85% | Phần lớn kết quả đến từ ==thử và sửa==)
  if (kieu === 'ty_le') {
    const parts = s.split(/\s*\|\s*/).filter(Boolean);
    const mNum = (parts[0] || '').match(/(\d{1,3})/);
    const pct = mNum ? cl(parseInt(mNum[1], 10), 5, 100) : 80;
    const headline = parts[1] || parts[0] || '';
    const sub = parts[2] || '';
    return { pct, headline, sub, fx: extraFx };
  }

  if (kieu === 'so_sanh') {
    const sides = s.split(/\s*\|\s*/).filter(Boolean).slice(0, 2).map(x => parseSideSpec(x, reg, warnArr, sceneIdx));
    return { left: sides[0] || { tag: 'sai', visual: null, text: '' }, right: sides[1] || { tag: 'dung', visual: null, text: '' }, fx: extraFx };
  }
  if (kieu === 'danh_sach') {
    let visual = null, body = s;
    const cm = s.match(/^(@?[a-z0-9_]+)\s*:\s*(.+)$/i);
    if (cm && cm[2].includes('|')) {
      const cand = parseToken(cm[1], warnArr, sceneIdx);
      if (cand.loai === 'anh') { visual = reg(cand); body = cm[2].trim(); }
    }
    const items = body.split(/\s*[|;]\s*/).map(x => x.replace(/^[•\-✓✔]\s*/, '').trim()).filter(Boolean).slice(0, 5);
    return { visual, items, fx: extraFx };
  }
  if (kieu === 'quy_trinh') {
    const rows = s.split(/\s*;\s*/).filter(Boolean).slice(0, 2).map(r => r.split(/\s*(?:->|→)\s*/).filter(Boolean).slice(0, 3).map(x => reg(parseToken(x, warnArr, sceneIdx))));
    return { rows, fx: extraFx };
  }
  if (kieu === 'toa_tron') {
    const [a, b = ''] = s.split(/\s*(?:->|→|:)\s*/);
    const around = b.split(/\s*[,|;]\s*/).filter(Boolean).slice(0, 4).map(x => reg(parseToken(x, warnArr, sceneIdx)));
    return { center: reg(parseToken(a, warnArr, sceneIdx)), around, fx: extraFx };
  }
  if (kieu === 'vong_cung') {
    const [a, b = ''] = s.split(/\s*(?:->|→|\|)\s*/);
    return { base: reg(parseToken(a, warnArr, sceneIdx)), top: reg(parseToken(b, warnArr, sceneIdx)), fx: extraFx };
  }
  if (kieu === 're_nhanh') {
    const [a, b = ''] = s.split(/\s*(?:->|→)\s*/);
    const bs = b.split(/\s*[;|,]\s*/).filter(Boolean).slice(0, 3).map(x => reg(parseToken(x, warnArr, sceneIdx)));
    return { root: reg(parseToken(a, warnArr, sceneIdx)), branches: bs, fx: extraFx };
  }
  const list = s.split(/\s*\|\s*/).filter(Boolean).map(x => reg(parseToken(x, warnArr, sceneIdx)));
  if (kieu === 'gach_bo') extraFx = 'dau_x';
  if (kieu === 'tang_truong') extraFx = 'tang_truong';
  return { list, fx: extraFx };
}

function loiCua(kb) {
  return kb.canh.map(c => ({ giong: kb.giong || 'Hải Đăng', loi: c.loi || '' }));
}

// ---------------- chia nhịp xuất hiện khớp giọng đọc thật (nhip_cau) hoặc nhịp cắt nhanh đều ----------------
function computeBeats(nhip, count, span, startAt = 0.08, endFrac = 0.80) {
  if (count <= 1) return [startAt];
  const fallback = [];
  for (let k = 0; k < count; k++) fallback.push(startAt + (k / count) * (span * endFrac));
  if (!Array.isArray(nhip) || nhip.length < 10) return fallback;
  // tìm các điểm giọng nói bật lên sau khoảng ngắt nhẹ (energy rise) để khớp đúng nhịp đọc
  const onsets = [];
  for (let i = 2; i < nhip.length - 1; i++) {
    if (nhip[i] > 0.24 && nhip[i - 1] < 0.16 && nhip[i - 2] < 0.18) {
      onsets.push((i / nhip.length) * span);
    }
  }
  const picked = [startAt];
  for (let k = 1; k < count; k++) {
    const target = fallback[k];
    const minT = picked[picked.length - 1] + Math.min(0.65, span / (count * 1.6));
    const maxT = Math.min(span * 0.88, target + span * 0.16);
    const cand = onsets.find(x => x >= Math.max(minT, target - span * 0.14) && x <= maxT);
    picked.push(cand !== undefined ? cand : Math.max(minT, target));
  }
  return picked;
}

// ---------------- dựng timeline + SFX theo hành động + khoảng lặng Silence Drop (100% sáng ấm) ----------------
function build(kb, durs = null, nhips = null) {
  const canh = [], noi = [], am = [], lang = [];
  let t = 0.15;
  kb.canh.forEach((c, i) => {
    const wc = (c.loi || '').trim().split(/\s+/).filter(Boolean).length || 6;
    const isTwist = c.kieu === 'gach_sua';
    const est = Math.max(1.55, Math.min(12, wc / 3.25 + (isTwist ? 0.80 : 0.55)));
    const extraPause = isTwist ? 0.18 : 0;
    const d = (durs && durs[i] > 0.2) ? durs[i] + 0.34 + extraPause : est;
    const t0 = t, t1 = t + d;
    const nhip = nhips && nhips[i];
    noi.push({ t: round3(t0 + (isTwist ? 0.18 : 0.08)), d: round3(durs && durs[i] ? durs[i] : Math.max(0.8, d - 0.34 - extraPause)), loi: c.loi || '', nhip });

    if (i > 0) am.push({ t: round3(t0), ten: 'whoosh', to: c.kieu === 'tranh' ? 0.52 : 0.44 });

    const span = Math.max(0.8, d - 0.22);
    const its = c.items;
    const hasHl = /==[^=]+==/.test(c.hienRaw || '');
    const addTypeSfx = (start, durS, txt) => {
      const nCh = Math.min(10, Math.max(3, Math.round(String(txt || '').replace(/[*=\s]/g, '').length * 0.26)));
      for (let k = 0; k < nCh; k++) am.push({ t: round3(start + (k / nCh) * durS), ten: 'type', to: 0.48 });
    };

    let beats = null;
    if (c.kieu === 'tranh') {
      if (its.mode === 'polaroid' && (its.arts || []).length >= 2) {
        beats = computeBeats(nhip, its.arts.length, span, 0.06, 0.68);
        beats.forEach(bt => am.push({ t: round3(t0 + bt), ten: 'pop', to: 0.80 }));
      } else {
        am.push({ t: round3(t0 + 0.10), ten: 'pop', to: 0.68 });
      }
      if (its.mode === 'can_canh') {
        am.push({ t: round3(t0 + span * 0.34), ten: 'draw', to: 0.82 });
        am.push({ t: round3(t0 + span * 0.50), ten: 'pop', to: 0.72 });
      }
      if (hasHl) am.push({ t: round3(t0 + Math.min(0.95, span * 0.48)), ten: 'marker', to: 0.72 });
    } else if (c.kieu === 'chuong') {
      am.push({ t: round3(t0 + 0.05), ten: 'impact', to: 0.82 });
      am.push({ t: round3(t0 + 0.24), ten: 'draw', to: 0.72 });
      if (hasHl) am.push({ t: round3(t0 + Math.min(0.9, span * 0.45)), ten: 'marker', to: 0.72 });
    } else if (c.kieu === 'bao_chi') {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.76 });
      addTypeSfx(t0 + 0.22, Math.min(0.55, span * 0.22), its.headline);
      am.push({ t: round3(t0 + span * 0.42), ten: 'marker', to: 0.86 });
    } else if (c.kieu === 'bang_ghim') {
      const cards = its.cards || [];
      beats = computeBeats(nhip, Math.max(1, cards.length), span, 0.08, 0.74);
      cards.forEach((_, k) => {
        const at = t0 + beats[k];
        am.push({ t: round3(at), ten: 'pop', to: 0.82 });
        if (k > 0) am.push({ t: round3(at + 0.14), ten: 'draw', to: 0.68 });
      });
    } else if (c.kieu === 'trich_dan') {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.74 });
      am.push({ t: round3(t0 + span * 0.56), ten: 'draw', to: 0.64 });
      if (hasHl) am.push({ t: round3(t0 + span * 0.42), ten: 'marker', to: 0.74 });
    } else if (c.kieu === 'dong_thoi_gian') {
      const stops = its.stops || [];
      am.push({ t: round3(t0 + 0.06), ten: 'draw', to: 0.70 });
      beats = computeBeats(nhip, Math.max(1, stops.length), span, 0.14, 0.76);
      stops.forEach((st, k) => {
        const at = t0 + beats[k];
        am.push({ t: round3(at), ten: 'pop', to: 0.82 });
        if (st && st.text && /==[^=]+==/.test(st.text)) am.push({ t: round3(at + 0.20), ten: 'marker', to: 0.70 });
      });
    } else if (c.kieu === 'bo_dem') {
      am.push({ t: round3(t0 + 0.06), ten: 'impact', to: 0.82 });
      for (let k = 0; k < 6; k++) am.push({ t: round3(t0 + 0.16 + k * 0.11), ten: 'type', to: 0.42 });
      am.push({ t: round3(t0 + 0.86), ten: 'pop', to: 0.78 });
      if (hasHl) am.push({ t: round3(t0 + span * 0.54), ten: 'marker', to: 0.74 });
    } else if (c.kieu === 'long_chu') {
      const lines = its.lines || [];
      beats = computeBeats(nhip, Math.max(1, lines.length), span, 0.08, 0.68);
      lines.forEach((ln, k) => {
        const at = t0 + beats[k];
        am.push({ t: round3(at), ten: 'pop', to: 0.82 });
        if (/==[^=]+==/.test(ln)) am.push({ t: round3(at + 0.24), ten: 'marker', to: 0.74 });
      });
    } else if (c.kieu === 'gach_sua') {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.68 });
      am.push({ t: round3(t0 + span * 0.26), ten: 'draw', to: 0.88 });
      am.push({ t: round3(t0 + span * 0.34), ten: 'impact', to: 0.88 });
      if (hasHl) am.push({ t: round3(t0 + span * 0.56), ten: 'marker', to: 0.74 });
      // Silence Drop chiến lược ngay cú gạch bỏ định kiến (giữ tối đa 2 cú drop cách nhau >= 20s)
      if (!lang.length || (t0 - lang[lang.length - 1].t1) > 20) {
        const dropEnd = Math.min(t1, t0 + Math.max(1.75, Math.min(2.35, d * 0.84)));
        lang.push({ t0: round3(Math.max(0, t0 - 0.18)), t1: round3(dropEnd) });
      }
    } else if (c.kieu === 'duong_cong') {
      am.push({ t: round3(t0 + 0.08), ten: 'draw', to: 0.65 });
      am.push({ t: round3(t0 + span * 0.22), ten: 'draw', to: 0.78 });
      am.push({ t: round3(t0 + span * 0.68), ten: 'pop', to: 0.84 });
      if (hasHl) am.push({ t: round3(t0 + span * 0.76), ten: 'marker', to: 0.72 });
    } else if (c.kieu === 'can_nghieng') {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.76 });
      am.push({ t: round3(t0 + span * 0.36), ten: 'impact', to: 0.74 });
      am.push({ t: round3(t0 + span * 0.44), ten: 'pop', to: 0.84 });
    } else if (c.kieu === 'tang_an') {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.76 });
      am.push({ t: round3(t0 + 0.22), ten: 'draw', to: 0.66 });
      const deep = its.deep || [];
      beats = computeBeats(nhip, Math.max(1, deep.length), span, span * 0.26, 0.76);
      deep.forEach((ln, k) => {
        const at = t0 + beats[k];
        am.push({ t: round3(at), ten: 'pop', to: 0.76 });
        if (/==[^=]+==/.test(ln)) am.push({ t: round3(at + 0.18), ten: 'marker', to: 0.72 });
      });
    } else if (c.kieu === 'hanh_trinh') {
      const stops = its.stops || [];
      beats = computeBeats(nhip, Math.max(1, stops.length), span, 0.08, 0.74);
      stops.forEach((_, k) => {
        const at = t0 + beats[k];
        if (k > 0) am.push({ t: round3(at - 0.16), ten: 'draw', to: 0.66 });
        am.push({ t: round3(at), ten: 'pop', to: 0.82 });
      });
      if (hasHl) am.push({ t: round3(t0 + span * 0.70), ten: 'marker', to: 0.70 });
    } else if (c.kieu === 'truyen_tranh') {
      const panels = its.panels || [];
      beats = computeBeats(nhip, Math.max(1, panels.length), span, 0.08, 0.74);
      panels.forEach((pn, k) => {
        const at = t0 + beats[k];
        am.push({ t: round3(at), ten: 'pop', to: 0.82 });
        if (pn && pn.text && /==[^=]+==/.test(pn.text)) am.push({ t: round3(at + 0.20), ten: 'marker', to: 0.70 });
      });
    } else if (c.kieu === 'ty_le') {
      am.push({ t: round3(t0 + 0.06), ten: 'impact', to: 0.78 });
      am.push({ t: round3(t0 + 0.20), ten: 'draw', to: 0.74 });
      if (hasHl) am.push({ t: round3(t0 + span * 0.52), ten: 'marker', to: 0.74 });
    } else if (c.kieu === 'tieu_de') {
      const ls = its.list || [];
      beats = computeBeats(nhip, Math.max(1, ls.length), span, 0.08, 0.66);
      am.push({ t: round3(t0 + beats[0]), ten: 'pop', to: 0.68 });
      if (ls[1]) am.push({ t: round3(t0 + beats[1]), ten: 'pop', to: 0.76 });
      else am.push({ t: round3(t0 + Math.min(0.8, span * 0.52)), ten: 'draw', to: 0.58 });
      if (hasHl) am.push({ t: round3(t0 + Math.min(0.65, span * 0.42)), ten: 'marker', to: 0.74 });
    } else if (c.kieu === 'so_sanh') {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.78 });
      am.push({ t: round3(t0 + 0.16), ten: 'draw', to: 0.55 });
      am.push({ t: round3(t0 + span * 0.42), ten: 'pop', to: 0.85 });
      if (hasHl) am.push({ t: round3(t0 + span * 0.58), ten: 'marker', to: 0.72 });
    } else if (c.kieu === 'danh_sach') {
      if (its.visual) am.push({ t: round3(t0 + 0.06), ten: 'pop', to: 0.78 });
      const items = its.items || [];
      beats = computeBeats(nhip, items.length, span, 0.10, 0.74);
      items.forEach((line, k) => {
        const at = t0 + beats[k];
        am.push({ t: round3(at), ten: 'draw', to: 0.66 });
        if (/==[^=]+==/.test(line)) am.push({ t: round3(at + 0.18), ten: 'marker', to: 0.70 });
      });
    } else if (c.kieu === 'quy_trinh') {
      const rows = its.rows || [];
      rows.forEach((row, r) => {
        const base = t0 + 0.08 + r * (span / Math.max(1, rows.length));
        const rSpan = span / Math.max(1, rows.length);
        const stepGap = row.length <= 1 ? 0 : (rSpan * 0.58) / (row.length - 1);
        row.forEach((tk, k) => {
          const at = base + k * stepGap;
          if (k > 0) am.push({ t: round3(at - 0.22), ten: 'draw', to: 0.72 });
          am.push({ t: round3(at), ten: 'pop', to: 0.78 });
        });
      });
      if (hasHl) am.push({ t: round3(t0 + span * 0.55), ten: 'marker', to: 0.68 });
    } else if (c.kieu === 'toa_tron') {
      am.push({ t: round3(t0 + 0.06), ten: 'pop', to: 0.78 });
      const ar = its.around || [];
      beats = computeBeats(nhip, ar.length, span, span * 0.20, 0.76);
      ar.forEach((_, k) => am.push({ t: round3(t0 + beats[k]), ten: 'pop', to: 0.80 }));
    } else if (c.kieu === 'vong_cung') {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.8 });
      am.push({ t: round3(t0 + span * 0.30), ten: 'draw', to: 0.75 });
      addTypeSfx(t0 + span * 0.55, 0.5, its.top && its.top.text);
    } else if (c.kieu === 're_nhanh') {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.8 });
      (its.branches || []).forEach((_, k) => {
        const at = t0 + span * (0.26 + k * (0.62 / Math.max(1, (its.branches || []).length)));
        am.push({ t: round3(at), ten: 'draw', to: 0.72 });
        am.push({ t: round3(at + 0.26), ten: 'pop', to: 0.8 });
      });
    } else {
      const ls = its.list || [];
      const isStat = ls.length === 2 && isShortStat(ls[0]) && ls[1].loai === 'chu';
      am.push({ t: round3(t0 + 0.06), ten: isStat ? 'impact' : 'pop', to: isStat ? 0.82 : 0.80 });
      if (isStat) am.push({ t: round3(t0 + 0.28), ten: 'draw', to: 0.68 });
      if (ls[1]) {
        am.push({ t: round3(t0 + span * 0.32), ten: 'pop', to: 0.74 });
        if (ls[1].text && /==[^=]+==/.test(ls[1].text)) am.push({ t: round3(t0 + span * 0.48), ten: 'marker', to: 0.76 });
      } else if (hasHl) {
        am.push({ t: round3(t0 + span * 0.38), ten: 'marker', to: 0.74 });
      }
      if (its.fx === 'dau_x' || its.fx === 'tang_truong') am.push({ t: round3(t0 + span * 0.45), ten: 'draw', to: 0.88 });
    }
    canh.push({ ...c, idx: i, t0: round3(t0), t1: round3(t1), dur: round3(d), beats });
    t = t1;
  });

  if (!lang.length && canh.length >= 5) {
    const pick = canh.find((c, idx) => idx >= 2 && (c.kieu === 'ty_le' || (c.kieu === 'don' && c.items.list && c.items.list.length === 2 && isShortStat(c.items.list[0]))))
      || canh[canh.length - 2];
    if (pick) {
      lang.push({ t0: round3(Math.max(0, pick.t0 - 0.16)), t1: round3(Math.min(pick.t1, pick.t0 + Math.min(1.8, pick.dur * 0.72))) });
    }
  }
  return { kb, canh, noi, am, lang, T: round3(t + 0.55) };
}
const round3 = x => Math.round(x * 1000) / 1000;

// ---------------- tính camera Ken Burns + theo dõi đường hành trình + vật mỏ neo Match-Cut ----------------
function getSceneCam(c, lt, W, H) {
  const doc = H > W;
  const sceneU = cl(lt / Math.max(1.0, c.dur));
  const si = c.idx || 0;
  let camScale = 1.0, camDx = 0, camDy = 0;
  if (c.kieu === 'tranh') {
    const mode = (c.items && c.items.mode) || 'washi';
    if (mode === 'can_canh') {
      camScale = 1.00 + 0.045 * sceneU;
      camDx = (si % 2 === 0 ? -1 : 1) * (14 * sceneU);
      camDy = -6 * sceneU;
    } else if (mode === 'polaroid') {
      camScale = 1.02 - 0.02 * sceneU;
      camDx = 12 - 24 * sceneU;
      camDy = 6 - 12 * sceneU;
    } else {
      camScale = 1.00 + 0.03 * sceneU;
      camDx = (si % 2 === 0 ? 1 : -1) * (10 * sceneU - 5);
      camDy = -4 * sceneU + 2;
    }
  } else if (c.kieu === 'chuong') {
    camScale = 1.00 + 0.045 * sceneU;
    camDy = 8 - 16 * sceneU;
  } else if (c.kieu === 'bao_chi') {
    camScale = 1.00 + 0.072 * ez(sceneU);
    camDy = 10 - 18 * ez(sceneU);
  } else if (c.kieu === 'bang_ghim') {
    camScale = 1.045 - 0.045 * ez(sceneU);
    camDx = doc ? 0 : (28 - 56 * ez(sceneU));
    camDy = doc ? (28 - 56 * ez(sceneU)) : 0;
  } else if (c.kieu === 'trich_dan') {
    camScale = 1.00 + 0.038 * sceneU;
    camDx = (si % 2 === 0 ? 1 : -1) * (8 * sceneU - 4);
  } else if (c.kieu === 'dong_thoi_gian') {
    camScale = 1.03 - 0.02 * sceneU;
    camDx = doc ? 0 : (46 - 92 * ez(sceneU));
    camDy = doc ? (46 - 92 * ez(sceneU)) : 0;
  } else if (c.kieu === 'bo_dem') {
    camScale = 1.00 + 0.048 * ezOutExpo(cl(sceneU * 1.4));
    camDy = -6 * sceneU;
  } else if (c.kieu === 'hanh_trinh') {
    // máy quay bám dọc hành trình chữ S từ đầu chặng tới cuối chặng!
    camScale = 1.05 - 0.04 * ez(sceneU);
    camDx = doc ? Math.sin(sceneU * Math.PI) * 14 : (36 - 72 * ez(sceneU));
    camDy = doc ? (38 - 76 * ez(sceneU)) : Math.sin(sceneU * Math.PI * 1.5) * 14;
  } else if (c.kieu === 'tang_an') {
    // máy quay lặn nhẹ xuống tầng sâu dưới mặt nước!
    camScale = 1.035 - 0.025 * ez(sceneU);
    camDy = 26 - 48 * ez(sceneU);
  } else if (c.kieu === 'duong_cong') {
    camScale = 1.04 - 0.03 * ez(sceneU);
    camDx = 24 - 46 * ez(sceneU);
    camDy = -6 + 12 * ez(sceneU);
  } else if (c.kieu === 'gach_sua' || c.kieu === 'long_chu') {
    camScale = 1.00 + 0.048 * ezOutExpo(cl(sceneU * 1.3)) + 0.015 * sceneU;
    camDx = (si % 2 === 0 ? 1 : -1) * (12 * sceneU - 6);
  } else if (c.kieu === 'quy_trinh' || c.kieu === 'toa_tron') {
    camScale = 1.065 - 0.065 * ezOutExpo(sceneU);
    camDy = (1 - ezOutExpo(sceneU)) * 12;
  } else if (c.kieu === 'so_sanh' || c.kieu === 'can_nghieng') {
    camScale = 1.00 + 0.036 * sceneU;
    camDx = doc ? 0 : (16 - 32 * ez(sceneU));
    camDy = doc ? (14 - 28 * ez(sceneU)) : 0;
  } else if (c.kieu === 'danh_sach' || c.kieu === 'truyen_tranh') {
    camScale = 1.00 + 0.038 * sceneU;
    camDy = 12 - 24 * sceneU;
  } else {
    const dir = si % 2 === 0 ? 1 : -1;
    camScale = (si % 3 === 2) ? (1.055 - 0.05 * sceneU) : (1.00 + 0.056 * sceneU);
    camDx = dir * (22 * sceneU - 11);
    camDy = -8 * sceneU + 4;
  }
  return { camScale, camDx, camDy, sceneU };
}

function getSceneAnchor(c, W, H) {
  if (!c || !c.items) return null;
  const doc = H > W, si = c.idx || 0, it = c.items;
  if (c.kieu === 'don') {
    const ls = it.list || [];
    if (ls.length >= 2 && ls[0] && ls[0].loai === 'anh') {
      if (!doc) {
        const mode = si % 3;
        if (mode === 1 && ls[1].loai === 'chu') return { id: ls[0].id, tk: ls[0], cx: W * 0.72, cy: H * 0.50, bw: W * 0.36, bh: H * 0.62 };
        if (mode === 2 && ls[1].loai === 'chu') return { id: ls[0].id, tk: ls[0], cx: W * 0.73, cy: H * 0.62, bw: W * 0.34, bh: H * 0.54 };
        return { id: ls[0].id, tk: ls[0], cx: W * 0.28, cy: H * 0.50, bw: W * 0.36, bh: H * 0.62 };
      }
      return { id: ls[0].id, tk: ls[0], cx: W * 0.50, cy: H * 0.34, bw: W * 0.72, bh: H * 0.34 };
    }
    if (ls.length === 1 && ls[0] && ls[0].loai === 'anh') {
      return { id: ls[0].id, tk: ls[0], cx: W * 0.50, cy: H * 0.50, bw: doc ? W * 0.68 : W * 0.48, bh: doc ? H * 0.48 : H * 0.64 };
    }
  } else if (c.kieu === 'toa_tron' && it.center && it.center.loai === 'anh') {
    return { id: it.center.id, tk: it.center, cx: W * 0.50, cy: doc ? H * 0.65 : H * 0.64, bw: doc ? W * 0.42 : W * 0.28, bh: doc ? H * 0.22 : H * 0.38 };
  } else if (c.kieu === 'danh_sach' && it.visual && it.visual.loai === 'anh') {
    const flip = !doc && (si % 2 === 1);
    return !doc
      ? { id: it.visual.id, tk: it.visual, cx: flip ? W * 0.77 : W * 0.23, cy: H * 0.50, bw: W * 0.32, bh: H * 0.56 }
      : { id: it.visual.id, tk: it.visual, cx: W * 0.50, cy: H * 0.23, bw: W * 0.54, bh: H * 0.24 };
  }
  return null;
}

// ---------------- vẽ 1 cảnh 3 lớp Parallax — 100% TÔNG SÁNG ẤM & 9 HÌNH THÁI SÁNG TẠO ----------------
function renderScene(g, c, t, W, H, imgs, opts = {}) {
  const doc = H > W;
  const lt = Math.max(0, t - c.t0), span = Math.max(0.8, c.dur - 0.15);
  const si = c.idx || 0;
  const its = c.items;
  const skipId = opts.skipId || '';
  const { camScale, camDx, camDy, sceneU } = getSceneCam(c, lt, W, H);
  const tokOpts = { skipId };

  // LỚP 1 — Hậu cảnh Parallax 0.35×
  if (!opts.skipBackdrop) {
    drawBackdropLayer(g, c, W, H, camDx, camDy, sceneU);
  }

  // LỚP 2 — Nội dung chính 1.0× Camera Ken Burns
  g.save();
  g.translate(W * 0.5 + camDx, H * 0.5 + camDy);
  g.scale(camScale, camScale);
  g.translate(-W * 0.5, -H * 0.5);

  try {
    // ===== A) TRANH / ẢNH TƯ LIỆU — 4 BIẾN THỂ DÀN KHUNG VOX (washi | chia_doi | can_canh | polaroid) =====
    if (c.kieu === 'tranh') {
      const arts = its.arts && its.arts.length ? its.arts : (its.art ? [{ tk: its.art, label: '' }] : []);
      const artTk = arts[0] ? arts[0].tk : null;
      const im = artTk && imgs && imgs[artTk.id];
      const hasCap = !!(its.caption && its.caption.trim());
      const mode = its.mode || 'washi';
      const pArt = cl((lt - 0.03) / 0.58);
      const pCap = cl((lt - 0.24) / cl(span * 0.44, 0.55, 1.4));
      const capRight = !doc && (si % 2 === 1);
      const dir = si % 2 === 0 ? 1 : -1;

      const drawEditorialCapBox = (bx, by, bw, bh, align = 'left', rot = 0) => {
        const uCap = ezOutExpo(cl(pCap * 1.4));
        g.save();
        g.globalAlpha *= cl(uCap * 1.8);
        g.translate(bx + bw / 2, by + bh / 2 + (1 - uCap) * 20);
        if (_style === 'vox' && rot) g.rotate(rot);
        g.save();
        g.shadowColor = 'rgba(36, 48, 60, 0.20)'; g.shadowBlur = 22; g.shadowOffsetY = 10;
        g.fillStyle = _style === 'vox' ? '#FFFDF8' : 'rgba(255, 253, 248, 0.95)';
        if (_style === 'vox') { traceTornRect(g, -bw / 2, -bh / 2, bw, bh, 900 + si * 29, 2.2, 24); g.fill(); }
        else { g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, 12); g.fill(); }
        g.restore();
        g.fillStyle = si % 2 === 0 ? RED : GOLD;
        g.fillRect(-bw / 2 + 6, -bh / 2 + 12, 8, bh - 24);
        drawRichText(g, its.caption, -bw / 2 + 36, 2, doc ? 44 : 52, bw - 56, pCap, align, 850, bh - 20, { kineticScale: true, heroRatio: 1.28, wordPhysics: true });
        g.restore();
      };

      // --- BIẾN THỂ 2: CHIA ĐÔI MÀN HÌNH 55/45 (Editorial Split-Screen) ---
      if (mode === 'chia_doi' && im && (im.naturalWidth || im.width)) {
        const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
        const uIn = ezOutExpo(pArt);
        const photoLeft = !doc && (si % 2 === 0);
        if (!doc) {
          const splitX = photoLeft ? W * 0.54 : W * 0.46;
          const px = photoLeft ? 34 : splitX + 18;
          const pw = photoLeft ? splitX - 52 : W - splitX - 52;
          const py = 44, ph = H - 88;
          g.save();
          g.globalAlpha *= cl(uIn * 1.8);
          g.translate(px + pw / 2 + (photoLeft ? -1 : 1) * (1 - uIn) * 32, py + ph / 2);
          g.save();
          g.shadowColor = 'rgba(30, 38, 48, 0.22)'; g.shadowBlur = 28; g.shadowOffsetX = photoLeft ? 8 : -8; g.shadowOffsetY = 12;
          g.fillStyle = '#FCF9F2';
          traceTornRect(g, -pw / 2, -ph / 2, pw, ph, 610 + si * 23, 3.2, 24); g.fill();
          g.restore();
          const m = 12;
          g.save();
          g.beginPath(); g.rect(-pw / 2 + m, -ph / 2 + m, pw - m * 2, ph - m * 2); g.clip();
          const z = 1.04 + 0.08 * sceneU;
          const k = Math.max((pw - m * 2) / iw, (ph - m * 2) / ih) * z;
          const dw = iw * k, dh = ih * k;
          const panX = dir * (sceneU - 0.5) * Math.min(34, (dw - pw) * 0.45);
          g.drawImage(im, -dw / 2 + panX, -dh / 2, dw, dh);
          g.restore();
          drawWashiTape(g, photoLeft ? pw / 2 - 14 : -pw / 2 + 14, -ph / 2 + 34, 118, 30, photoLeft ? 0.42 : -0.42, si % 2 === 0 ? 'rgba(232,179,57,0.72)' : 'rgba(46,155,136,0.58)');
          g.restore();

          // cột chữ 45% bên còn lại
          const tx = photoLeft ? splitX + 46 : 62;
          const tw = photoLeft ? W - splitX - 102 : splitX - 114;
          drawWashBlob(g, tx + tw * 0.5, H * 0.50, tw * 0.52, H * 0.28, si % 2 === 0 ? 'rgba(230,84,79,0.08)' : 'rgba(46,155,136,0.08)');
          const railX = photoLeft ? splitX + 22 : splitX - 24;
          drawHandLine(g, railX, H * 0.24, railX, H * 0.76, cl((lt - 0.14) / 0.42), si % 2 === 0 ? RED : TEAL, 6);
          if (hasCap && pCap > 0) {
            const mTxt = drawRichText(g, its.caption, tx, H * 0.50, 62, tw, pCap, 'left', 900, H * 0.56, { kineticScale: true, heroRatio: 1.38, wordPhysics: true });
            if (mTxt.width > 40) {
              drawUnderline(g, tx + Math.min(mTxt.width * 0.35, tw * 0.35), H * 0.50 + mTxt.height / 2 + 24, Math.min(mTxt.width * 0.58, tw * 0.55), cl((pCap - 0.55) / 0.45), si % 2 === 0 ? GOLD : RED);
            }
          }
        } else {
          // 9:16 chia đôi trên/dưới
          const px = 44, py = 54, pw = W - 88, ph = H * 0.48;
          g.save();
          g.globalAlpha *= cl(uIn * 1.8);
          g.translate(px + pw / 2, py + ph / 2 + (1 - uIn) * 26);
          g.save();
          g.shadowColor = 'rgba(30, 38, 48, 0.22)'; g.shadowBlur = 24; g.shadowOffsetY = 12;
          g.fillStyle = '#FCF9F2';
          traceTornRect(g, -pw / 2, -ph / 2, pw, ph, 610 + si * 23, 3.2, 24); g.fill();
          g.restore();
          const m = 12;
          g.save(); g.beginPath(); g.rect(-pw / 2 + m, -ph / 2 + m, pw - m * 2, ph - m * 2); g.clip();
          const k = Math.max((pw - m * 2) / iw, (ph - m * 2) / ih) * (1.04 + 0.08 * sceneU);
          g.drawImage(im, -(iw * k) / 2, -(ih * k) / 2, iw * k, ih * k);
          g.restore();
          drawWashiTape(g, 0, ph / 2 - 4, 150, 32, -0.04, 'rgba(232,179,57,0.72)');
          g.restore();
          if (hasCap && pCap > 0) {
            const mTxt = drawRichText(g, its.caption, W * 0.50, H * 0.74, 62, W * 0.84, pCap, 'center', 900, H * 0.30, { kineticScale: true, heroRatio: 1.34, wordPhysics: true });
            if (mTxt.width > 40) drawUnderline(g, W * 0.50, H * 0.74 + mTxt.height / 2 + 24, Math.min(mTxt.width * 0.55, W * 0.42), cl((pCap - 0.55) / 0.45), RED);
          }
        }
        return;
      }

      // --- BIẾN THỂ 3: ZOOM CẬN CẢNH + KHOANH ĐỎ CHỈ MŨI TÊN CHÚ THÍCH GIỮA CẢNH ---
      if (mode === 'can_canh' && im && (im.naturalWidth || im.width)) {
        const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
        const fxFrac = si % 2 === 0 ? 0.38 : 0.62;
        const fyFrac = doc ? 0.44 : 0.45;
        const fw = doc ? W * 0.88 : W * 0.82;
        const fh = doc ? H * 0.49 : H * 0.74;
        const cx = W * 0.50, cy = doc ? H * 0.36 : H * 0.47;
        const m = 14;
        const zoomP = ezInOutCubic(cl((sceneU - 0.08) / 0.82));
        const z = 1.03 + 0.19 * zoomP;
        const pCircle = cl((lt - span * 0.30) / 0.44);
        const pArrow = cl((lt - span * 0.44) / 0.34);
        const pTag = cl((lt - span * 0.52) / 0.38);

        g.save();
        g.globalAlpha *= cl(ezOutExpo(pArt) * 1.9);
        g.translate(cx, cy);
        // khung giấy cắt mép nhẹ
        g.save();
        g.shadowColor = 'rgba(30, 38, 48, 0.24)'; g.shadowBlur = 26; g.shadowOffsetY = 12;
        g.fillStyle = '#FCF9F2';
        traceTornRect(g, -fw / 2, -fh / 2, fw, fh, 520 + si * 31, 3.0, 24); g.fill();
        g.restore();

        const boxW = fw - m * 2, boxH = fh - m * 2;
        const fxLocal = (fxFrac - 0.5) * boxW;
        const fyLocal = (fyFrac - 0.5) * boxH;
        g.save();
        g.beginPath(); g.rect(-boxW / 2, -boxH / 2, boxW, boxH); g.clip();
        const k = Math.max(boxW / iw, boxH / ih) * z;
        const dw = iw * k, dh = ih * k;
        const shiftX = -fxLocal * 0.28 * zoomP;
        const shiftY = -fyLocal * 0.22 * zoomP;
        g.drawImage(im, -dw / 2 + shiftX, -dh / 2 + shiftY, dw, dh);
        // làm tối rất dịu xung quanh vòng spotlight khi khoanh đỏ bật lên
        if (pCircle > 0) {
          const rSpot = Math.min(boxW, boxH) * 0.28;
          const vig = g.createRadialGradient(fxLocal, fyLocal, rSpot * 0.65, fxLocal, fyLocal, Math.max(boxW, boxH) * 0.80);
          vig.addColorStop(0, 'rgba(18, 24, 32, 0)');
          vig.addColorStop(1, `rgba(18, 24, 32, ${(0.34 * ezOutExpo(pCircle)).toFixed(3)})`);
          g.fillStyle = vig; g.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);
        }
        g.restore();
        g.strokeStyle = 'rgba(36, 48, 60, 0.14)'; g.lineWidth = 1.4; g.strokeRect(-boxW / 2, -boxH / 2, boxW, boxH);

        // vòng khoanh bút đỏ vẽ tay + mũi tên chỉ tới thẻ chú thích
        const ringRx = doc ? W * 0.16 : W * 0.115;
        const ringRy = doc ? H * 0.085 : H * 0.145;
        if (pCircle > 0) drawHandCircle(g, fxLocal, fyLocal, ringRx, ringRy, pCircle, RED, 7.5);

        const calloutTxt = its.callout || extractSceneKeyword(c);
        const tagOnRight = fxFrac < 0.5;
        const tagX = doc ? (tagOnRight ? boxW * 0.24 : -boxW * 0.24) : (tagOnRight ? boxW * 0.30 : -boxW * 0.30);
        const tagY = doc ? boxH * 0.30 : -boxH * 0.26;
        if (pArrow > 0) {
          const ax1 = fxLocal + (tagOnRight ? ringRx * 0.92 : -ringRx * 0.92);
          const ay1 = fyLocal + (doc ? ringRy * 0.45 : -ringRy * 0.35);
          const ax2 = tagX + (tagOnRight ? -125 : 125);
          const ay2 = tagY;
          drawArrow(g, ax1, ay1, (ax1 + ax2) / 2, Math.min(ay1, ay2) - 48, ax2, ay2, pArrow, RED, 6.2);
        }
        if (pTag > 0 && calloutTxt) {
          const popT = ezOutBack(pTag, 1.3);
          const tw = Math.min(doc ? 360 : 410, Math.max(210, calloutTxt.replace(/[*=]/g, '').length * 19 + 70));
          const th = 78;
          g.save();
          g.globalAlpha *= cl(pTag * 2.4);
          g.translate(tagX, tagY);
          g.rotate(tagOnRight ? 0.032 : -0.032);
          g.scale(0.86 + 0.14 * popT, 0.86 + 0.14 * popT);
          g.save();
          g.shadowColor = 'rgba(20, 28, 36, 0.24)'; g.shadowBlur = 18; g.shadowOffsetY = 8;
          g.fillStyle = '#FFF8DC';
          traceTornRect(g, -tw / 2, -th / 2, tw, th, 730 + si * 19, 2.0, 18); g.fill();
          g.restore();
          drawWashiTape(g, 0, -th / 2 + 2, 76, 20, -0.05, 'rgba(230, 84, 79, 0.62)');
          drawRichText(g, calloutTxt, 0, 4, doc ? 30 : 34, tw - 34, pTag, 'center', 850, th - 18, { baseColor: INK, accentColor: RED });
          g.restore();
        }
        g.restore();

        // caption chính đặt góc dưới đối diện vòng khoanh để không bao giờ đè nhau
        if (hasCap && pCap > 0) {
          if (!doc) {
            const mPre = measureRichText(g, its.caption, 50, W * 0.46, H * 0.20, 850);
            const bw = Math.min(W * 0.54, Math.max(360, mPre.width * 1.10 + 76));
            const bh = Math.min(H * 0.23, Math.max(100, mPre.height * 1.18 + 38));
            const bx = tagOnRight ? W * 0.92 - bw : W * 0.08;
            drawEditorialCapBox(bx, H * 0.92 - bh, bw, bh, 'left', tagOnRight ? 0.01 : -0.01);
          } else {
            drawRichText(g, its.caption, W * 0.50, H * 0.77, 58, W * 0.84, pCap, 'center', 850, H * 0.22, { kineticScale: true, heroRatio: 1.32, wordPhysics: true });
          }
        }
        return;
      }

      // --- BIẾN THỂ 4: XẾP CHỒNG 1–3 ẢNH POLAROID BẬT LẦN LƯỢT THEO NHỊP CÂU NÓI ---
      if (mode === 'polaroid' && arts.length) {
        if (arts.length >= 2) {
          const n = arts.length;
          const beats = c.beats || arts.map((_, k) => 0.06 + k * (span * 0.66 / n));
          const tilts = [-0.082, 0.056, -0.044];
          arts.forEach((a, k) => {
            const pk = cl((lt - beats[k]) / 0.44);
            if (pk <= 0) return;
            const aim = imgs && imgs[a.tk.id];
            if (!doc) {
              const cw = n === 2 ? W * 0.38 : W * 0.31;
              const ch = n === 2 ? H * 0.58 : H * 0.54;
              const cx = n === 2 ? W * (0.31 + k * 0.38) : W * (0.23 + k * 0.27);
              const cy = (hasCap ? H * 0.42 : H * 0.49) + (k % 2 === 0 ? -18 : 24);
              drawPolaroidFrame(g, aim, cx, cy, cw, ch, tilts[k % tilts.length], a.label, pk, 200 + k * 37, a.tk, t, imgs);
            } else {
              const cw = W * 0.64, ch = H * (n === 2 ? 0.30 : 0.24);
              const cx = W * (k % 2 === 0 ? 0.42 : 0.58);
              const cy = H * (n === 2 ? (0.24 + k * 0.27) : (0.19 + k * 0.20));
              drawPolaroidFrame(g, aim, cx, cy, cw, ch, tilts[k % tilts.length], a.label, pk, 200 + k * 37, a.tk, t, imgs);
            }
          });
          if (hasCap && pCap > 0) {
            if (!doc) {
              const mPre = measureRichText(g, its.caption, 48, W * 0.68, H * 0.16, 850);
              const bw = Math.min(W * 0.76, Math.max(440, mPre.width * 1.12 + 84));
              const bh = Math.min(H * 0.19, Math.max(94, mPre.height * 1.16 + 34));
              drawEditorialCapBox((W - bw) / 2, H * 0.93 - bh, bw, bh, 'left', -0.008);
            } else {
              drawRichText(g, its.caption, W * 0.50, H * 0.84, 54, W * 0.84, pCap, 'center', 850, H * 0.18, { kineticScale: true, heroRatio: 1.28, wordPhysics: true });
            }
          }
          return;
        }
        // 1 ảnh trong chế độ Polaroid xoay vòng: ảnh Polaroid nghiêng lớn + chú thích biên tập & mũi tên chỉ bên cạnh
        const a0 = arts[0];
        const aim0 = imgs && imgs[a0.tk.id];
        const polLeft = !doc && (si % 2 === 0);
        if (!doc) {
          const pcx = polLeft ? W * 0.31 : W * 0.69;
          const pcy = H * 0.50;
          const polLabel = a0.label || extractSceneKeyword(c);
          drawWashBlob(g, pcx, pcy, W * 0.28, H * 0.38, 'rgba(232,179,57,0.12)');
          drawPolaroidFrame(g, aim0, pcx, pcy, W * 0.44, H * 0.70, polLeft ? -0.048 : 0.048, polLabel, pArt, 310 + si * 29, a0.tk, t, imgs);
          if (hasCap && pCap > 0) {
            const tx = polLeft ? W * 0.57 : W * 0.07;
            const tw = W * 0.36;
            const mTxt = drawRichText(g, its.caption, tx, H * 0.47, 58, tw, pCap, 'left', 900, H * 0.54, { kineticScale: true, heroRatio: 1.34, wordPhysics: true });
            if (mTxt.width > 30) {
              drawUnderline(g, tx + Math.min(mTxt.width * 0.36, tw * 0.36), H * 0.47 + mTxt.height / 2 + 22, Math.min(mTxt.width * 0.55, tw * 0.52), cl((pCap - 0.55) / 0.45), RED);
            }
            drawArrow(g, polLeft ? tx + 20 : tx + tw - 20, H * 0.47 + mTxt.height / 2 + 54, W * 0.50, H * 0.74, polLeft ? pcx + W * 0.16 : pcx - W * 0.16, pcy + H * 0.16, cl((lt - span * 0.38) / 0.38), TEAL, 5.2);
          }
        } else {
          drawPolaroidFrame(g, aim0, W * 0.50, H * 0.36, W * 0.78, H * 0.44, -0.038, a0.label || extractSceneKeyword(c), pArt, 310 + si * 29, a0.tk, t, imgs);
          if (hasCap && pCap > 0) {
            drawRichText(g, its.caption, W * 0.50, H * 0.76, 58, W * 0.84, pCap, 'center', 850, H * 0.24, { kineticScale: true, heroRatio: 1.32, wordPhysics: true });
          }
        }
        return;
      }

      // --- BIẾN THỂ 1 (MẶC ĐỊNH): CẮT DÁN GIẤY XÉ WASHI VOX / DOCUMENTARY / MÀU NƯỚC ---
      if (im && (im.naturalWidth || im.width)) {
        if (!doc) {
          if (_style === 'vox') {
            drawFullSceneArt(g, im, capRight ? W * 0.46 : W * 0.54, hasCap ? H * 0.45 : H * 0.50, W * 0.78, hasCap ? H * 0.72 : H * 0.80, pArt, sceneU, dir, si + 1);
          } else if (_style === 'chan_that') {
            drawFullSceneArt(g, im, W * 0.50, hasCap ? H * 0.46 : H * 0.50, W * 0.86, hasCap ? H * 0.76 : H * 0.84, pArt, sceneU, dir, si + 1);
          } else {
            drawFullSceneArt(g, im, W * 0.50, H * 0.50, W * 0.96, H * 0.94, pArt, sceneU, dir, si + 1);
          }
        } else {
          if (_style === 'vox') {
            drawFullSceneArt(g, im, W * 0.50, hasCap ? H * 0.37 : H * 0.48, W * 0.86, hasCap ? H * 0.48 : H * 0.68, pArt, sceneU, dir, si + 1);
          } else if (_style === 'chan_that') {
            drawFullSceneArt(g, im, W * 0.50, hasCap ? H * 0.38 : H * 0.48, W * 0.88, hasCap ? H * 0.50 : H * 0.72, pArt, sceneU, dir, si + 1);
          } else {
            drawFullSceneArt(g, im, W * 0.50, hasCap ? H * 0.39 : H * 0.50, W * 0.96, hasCap ? H * 0.58 : H * 0.84, pArt, sceneU, dir, si + 1);
          }
        }
      } else if (artTk) {
        drawToken(g, artTk, W * 0.50, doc && hasCap ? H * 0.38 : H * 0.48, doc ? W * 0.72 : W * 0.54, doc ? H * 0.38 : H * 0.56, pArt, t, imgs);
      }
      if (hasCap && pCap > 0) {
        if (!doc) {
          if (_style === 'vox' || _style === 'chan_that') {
            const maxW = W * 0.48;
            const mPre = measureRichText(g, its.caption, 54, maxW, H * 0.24, 850);
            const padX = 32, padY = 22;
            const bw = Math.min(W * 0.58, Math.max(360, mPre.width * 1.09 + padX * 2 + 12));
            const bh = Math.min(H * 0.28, Math.max(106, mPre.height * 1.16 + padY * 2));
            const bx = capRight ? W * 0.92 - bw : W * 0.08;
            const by = H * 0.89 - bh;
            drawEditorialCapBox(bx, by, bw, bh, 'left', capRight ? 0.012 : -0.012);
          } else {
            const cx = capRight ? W * 0.71 : W * 0.29;
            const cy = H * 0.77;
            g.save();
            const cloud = g.createRadialGradient(cx, cy, 40, cx, cy, W * 0.34);
            cloud.addColorStop(0, 'rgba(251, 248, 240, 0.92)');
            cloud.addColorStop(0.62, 'rgba(251, 248, 240, 0.78)');
            cloud.addColorStop(1, 'rgba(251, 248, 240, 0)');
            g.fillStyle = cloud;
            g.beginPath(); g.ellipse(cx, cy, W * 0.34, H * 0.19, 0, 0, Math.PI * 2); g.fill();
            g.restore();
            const tx = capRight ? W * 0.91 : W * 0.09;
            const align = capRight ? 'right' : 'left';
            const m = drawRichText(g, its.caption, tx, cy, 60, W * 0.52, pCap, align, 850, H * 0.26, { kineticScale: true, heroRatio: 1.38, wordPhysics: true });
            if (m.width > 40) {
              const uw = Math.min(m.width * 0.48, W * 0.26);
              drawUnderline(g, align === 'left' ? tx + uw / 2 : tx - uw / 2, cy + m.height / 2 + 18, uw, cl((pCap - 0.58) / 0.42), RED);
            }
          }
        } else {
          const cy = H * 0.76;
          if (_style === 'mau_nuoc') {
            g.save();
            const cloud = g.createRadialGradient(W * 0.5, cy, 40, W * 0.5, cy, W * 0.54);
            cloud.addColorStop(0, 'rgba(251, 248, 240, 0.95)');
            cloud.addColorStop(0.70, 'rgba(251, 248, 240, 0.80)');
            cloud.addColorStop(1, 'rgba(251, 248, 240, 0)');
            g.fillStyle = cloud;
            g.beginPath(); g.ellipse(W * 0.5, cy, W * 0.54, H * 0.17, 0, 0, Math.PI * 2); g.fill();
            g.restore();
          }
          const m = drawRichText(g, its.caption, W * 0.50, cy, 60, W * 0.82, pCap, 'center', 850, H * 0.24, { kineticScale: true, heroRatio: 1.36, wordPhysics: true });
          if (m.width > 40) drawUnderline(g, W * 0.50, cy + m.height / 2 + 20, Math.min(m.width * 0.48, W * 0.38), cl((pCap - 0.58) / 0.42), RED);
        }
      }
      return;
    }

    // ===== J) CHƯƠNG — MỞ CHƯƠNG TOÀN MÀN HÌNH (VOX Editorial Chapter Reset) =====
    if (c.kieu === 'chuong') {
      const palettes = [
        { tint: 'rgba(230, 84, 79, 0.11)', accent: RED, secondary: GOLD },
        { tint: 'rgba(46, 155, 136, 0.12)', accent: TEAL, secondary: GOLD },
        { tint: 'rgba(76, 114, 196, 0.12)', accent: BLUE, secondary: RED },
        { tint: 'rgba(232, 179, 57, 0.15)', accent: '#C28212', secondary: TEAL },
      ];
      const pal = palettes[(parseInt(its.num, 10) - 1 + palettes.length) % palettes.length] || palettes[0];
      const pIn = cl((lt - 0.03) / 0.44);
      const pRule = cl((lt - 0.14) / 0.42);
      const pTitle = cl((lt - 0.16) / cl(span * 0.42, 0.55, 1.4));
      const pSub = cl((lt - 0.48) / 0.44);

      // dải màu nước phủ trang tạo nhịp nghỉ thị giác rõ rệt giữa các chương
      g.save();
      g.globalAlpha *= ezOutExpo(pIn);
      g.fillStyle = pal.tint;
      g.fillRect(-W * 0.08, -H * 0.08, W * 1.16, H * 1.16);
      // khung viền tạp chí mảnh tinh tế
      g.strokeStyle = 'rgba(36, 48, 60, 0.15)'; g.lineWidth = 2.2;
      g.strokeRect(doc ? 44 : 68, doc ? 70 : 54, W - (doc ? 88 : 136), H - (doc ? 140 : 108));
      // số chương khổng lồ mờ ở hậu cảnh
      g.font = `900 ${doc ? 420 : 540}px ${F_BOLD}`;
      g.fillStyle = pal.accent;
      g.globalAlpha *= 0.13;
      g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillText(its.num || '01', W - (doc ? 48 : 88) - sceneU * 24, doc ? H * 0.25 : H * 0.34);
      g.restore();

      const lx = doc ? W * 0.10 : W * 0.11;
      const maxW = doc ? W * 0.80 : (its.visual ? W * 0.54 : W * 0.72);
      const badgeY = doc ? H * 0.31 : H * 0.30;

      // nhãn viên thuốc CHƯƠNG 01
      g.save();
      const popB = ezOutBack(pIn, 1.3);
      g.globalAlpha *= cl(pIn * 2.4);
      const badgeTxt = `CHƯƠNG ${its.num || '01'}`;
      g.font = `900 ${doc ? 28 : 30}px ${F_BOLD}`;
      const bw = g.measureText(badgeTxt).width + 48, bh = 54;
      g.translate(lx + bw / 2, badgeY);
      g.scale(0.88 + 0.12 * popB, 0.88 + 0.12 * popB);
      g.fillStyle = pal.accent;
      g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, 999); g.fill();
      g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(badgeTxt, 0, 1);
      g.restore();

      // đường mực ngang kéo dài từ nhãn chương
      drawHandLine(g, lx, badgeY + 52, lx + maxW * 0.88, badgeY + 52, pRule, pal.accent, 5.5);

      const titleY = doc ? H * 0.49 : H * 0.52;
      const mTitle = drawRichText(g, its.title || '', lx, titleY, doc ? 82 : 96, maxW, pTitle, 'left', 900, H * 0.34, { kineticScale: true, heroRatio: 1.36, wordPhysics: true, accentColor: pal.accent });
      if (its.sub && pSub > 0) {
        drawRichText(g, its.sub, lx, titleY + mTitle.height / 2 + 54, doc ? 40 : 44, maxW * 0.94, pSub, 'left', 700, H * 0.18, { baseColor: MUTED });
      }
      if (its.visual) {
        if (!doc) drawToken(g, its.visual, W * 0.78, H * 0.50, W * 0.26, H * 0.44, cl((lt - 0.18) / 0.48), t, imgs, 56, tokOpts);
        else drawToken(g, its.visual, W * 0.50, H * 0.77, W * 0.46, H * 0.20, cl((lt - 0.18) / 0.48), t, imgs, 48, tokOpts);
      }
      return;
    }

    // ===== K) BÁO CHÍ — TRÍCH BÀI BÁO / NGHIÊN CỨU QUÉT BÚT DẠ VÀNG TRỰC TIẾP (VOX Newspaper Clipping) =====
    if (c.kieu === 'bao_chi') {
      const pCard = cl((lt - 0.04) / 0.46);
      const pHead = cl((lt - 0.14) / 0.42);
      const pEx = cl((lt - 0.30) / cl(span * 0.44, 0.55, 1.3));
      const uCard = ezOutExpo(pCard);
      const cw = doc ? W * 0.88 : W * 0.76;
      const ch = doc ? H * 0.72 : H * 0.78;
      const tilt = si % 2 === 0 ? -0.014 : 0.014;

      // tự động quét highlight vàng cho cụm chính nếu người viết chưa bọc ==...==
      let excerpt = its.excerpt || '';
      if (excerpt && !/==[^=]+==/.test(excerpt)) {
        const ws = excerpt.split(/\s+/);
        if (ws.length >= 4) {
          const a = Math.floor(ws.length * 0.2), b = Math.min(ws.length, Math.ceil(ws.length * 0.82));
          excerpt = [...ws.slice(0, a), '==' + ws.slice(a, b).join(' ') + '==', ...ws.slice(b)].join(' ');
        } else {
          excerpt = `==${excerpt}==`;
        }
      }

      g.save();
      g.globalAlpha *= cl(uCard * 2.2);
      g.translate(W * 0.50, H * 0.50 + (1 - uCard) * 32);
      g.rotate(tilt);
      g.scale(0.92 + 0.08 * ezOutBack(pCard, 0.9), 0.92 + 0.08 * ezOutBack(pCard, 0.9));

      // tờ báo cắt xé mép màu giấy in báo ấm + bóng nổi
      g.save();
      g.shadowColor = 'rgba(28, 36, 46, 0.24)'; g.shadowBlur = 32; g.shadowOffsetX = 8; g.shadowOffsetY = 16;
      g.fillStyle = '#FAF5E8';
      traceTornRect(g, -cw / 2, -ch / 2, cw, ch, 810 + si * 17, 3.6, 22); g.fill();
      g.restore();
      g.strokeStyle = 'rgba(156, 142, 118, 0.45)'; g.lineWidth = 1.6;
      traceTornRect(g, -cw / 2, -ch / 2, cw, ch, 810 + si * 17, 3.6, 22); g.stroke();

      // 2 dải băng dính washi giữ mép trên bài báo
      drawWashiTape(g, -cw * 0.30, -ch / 2 + 4, 132, 30, -0.09, 'rgba(232, 179, 57, 0.66)');
      drawWashiTape(g, cw * 0.32, -ch / 2 + 6, 122, 28, 0.11, 'rgba(230, 84, 79, 0.48)');

      const pad = doc ? 44 : 62;
      const inL = -cw / 2 + pad, inR = cw / 2 - pad, inW = inR - inL;
      const mastY = -ch / 2 + (doc ? 56 : 58);

      // dòng Masthead nguồn báo + đường kẻ đôi đặc trưng báo in
      g.font = `900 ${doc ? 24 : 26}px ${F_BOLD}`;
      g.fillStyle = RED; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(String(its.source || 'TƯ LIỆU BIÊN TẬP').toUpperCase(), inL, mastY);
      g.font = `700 ${doc ? 20 : 22}px ${F_BOLD}`; g.fillStyle = MUTED; g.textAlign = 'right';
      g.fillText('ARCHIVED CLIPPING', inR, mastY);

      g.strokeStyle = INK; g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(inL, mastY + 26); g.lineTo(inR, mastY + 26); g.stroke();
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(inL, mastY + 33); g.lineTo(inR, mastY + 33); g.stroke();

      // tiêu đề bài báo đậm nét
      const headY = mastY + (doc ? 112 : 110);
      const mH = drawRichText(g, its.headline || '', inL, headY, doc ? 48 : 54, inW, pHead, 'left', 900, ch * 0.24, { baseColor: INK, accentColor: RED });
      const ruleY = headY + mH.height / 2 + 24;
      g.strokeStyle = 'rgba(36, 48, 60, 0.20)'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(inL, ruleY); g.lineTo(inR, ruleY); g.stroke();

      // các dòng thân bài giả lập mờ phía trên & dưới để câu trích quét highlight bật sáng kiểu VOX!
      const hasThumb = !!(its.visual && imgs && imgs[its.visual.id]);
      const exW = (!doc && hasThumb) ? inW * 0.64 : inW;
      const drawFauxLines = (startY, count, alpha = 0.12) => {
        g.save(); g.fillStyle = `rgba(36, 48, 60, ${alpha})`;
        for (let k = 0; k < count; k++) {
          const wFrac = k === count - 1 ? 0.68 : (0.94 - (k % 2) * 0.05);
          g.beginPath(); g.roundRect(inL, startY + k * 24, exW * wFrac, 11, 4); g.fill();
        }
        g.restore();
      };
      const exCenterY = ruleY + (ch / 2 - ruleY) * (doc ? 0.44 : 0.48);
      const mEx = pEx > 0
        ? drawRichText(g, excerpt, inL, exCenterY, doc ? 44 : 48, exW, pEx, 'left', 800, ch * 0.36, { kineticScale: true, heroRatio: 1.20, wordPhysics: false })
        : { height: 120 };
      const topFauxY = Math.max(ruleY + 20, exCenterY - mEx.height / 2 - 64);
      const botFauxY = Math.min(ch / 2 - 66, exCenterY + mEx.height / 2 + 28);
      if (topFauxY + 34 < exCenterY - mEx.height / 2) drawFauxLines(topFauxY, 2, 0.11);
      if (botFauxY + 34 < ch / 2 - 14) drawFauxLines(botFauxY, 2, 0.10);

      if (hasThumb && !doc) {
        const tw = inW * 0.31, th = ch - (ruleY - (-ch / 2)) - 56;
        const tx = inR - tw / 2, ty = ruleY + th / 2 + 22;
        const aim = imgs[its.visual.id];
        drawPolaroidFrame(g, aim, tx, ty, tw, Math.min(th, tw * 1.12), 0.03, '', cl((lt - 0.20) / 0.45), 850 + si, its.visual, t, imgs);
      }
      g.restore();
      return;
    }

    // ===== L) BẢNG GHIM — ẢNH & THẺ DÁN BẢNG NỐI SỢI CHỈ ĐỎ ĐỘNG (VOX Investigation Pinboard) =====
    if (c.kieu === 'bang_ghim') {
      const cards = its.cards || [], n = Math.max(1, cards.length);
      const beats = c.beats || cards.map((_, k) => 0.08 + k * (span * 0.72 / n));

      // mặt bảng ghim giấy kraft/cork ấm + lưới chấm mảnh
      g.save();
      g.fillStyle = 'rgba(196, 166, 126, 0.16)';
      g.fillRect(-W * 0.08, -H * 0.08, W * 1.16, H * 1.16);
      g.fillStyle = 'rgba(120, 96, 68, 0.15)';
      const step = 46;
      for (let x = 24; x < W; x += step) {
        for (let y = 24; y < H; y += step) {
          g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 2); g.fill();
        }
      }
      g.restore();

      // bố trí các thẻ dạng chòm sao tự nhiên (không cứng lưới) + tọa độ đầu đinh ghim
      const layoutPts = [];
      for (let k = 0; k < n; k++) {
        if (!doc) {
          if (n === 2) {
            layoutPts.push({ x: W * (0.28 + k * 0.44), y: H * (k === 0 ? 0.46 : 0.56), cw: W * 0.34, ch: H * 0.56, tilt: k === 0 ? -0.05 : 0.045 });
          } else if (n === 3) {
            const xs = [W * 0.21, W * 0.50, W * 0.79], ys = [H * 0.42, H * 0.60, H * 0.40], ts = [-0.055, 0.035, -0.042];
            layoutPts.push({ x: xs[k], y: ys[k], cw: W * 0.26, ch: H * 0.49, tilt: ts[k] });
          } else {
            const xs = [W * 0.18, W * 0.40, W * 0.62, W * 0.83], ys = [H * 0.38, H * 0.64, H * 0.36, H * 0.62], ts = [-0.055, 0.045, -0.04, 0.05];
            layoutPts.push({ x: xs[k], y: ys[k], cw: W * 0.215, ch: H * 0.42, tilt: ts[k] });
          }
        } else {
          const u = n === 1 ? 0.5 : k / (n - 1);
          const x = W * (k % 2 === 0 ? 0.36 : 0.64);
          const y = H * (n <= 2 ? (0.32 + u * 0.36) : (0.19 + u * 0.62));
          layoutPts.push({ x, y, cw: W * (n <= 2 ? 0.62 : 0.52), ch: H * (n <= 2 ? 0.30 : (n === 3 ? 0.24 : 0.20)), tilt: k % 2 === 0 ? -0.048 : 0.046 });
        }
      }

      // 1) Vẽ các thẻ ghim Polaroid trước
      const pinCoords = layoutPts.map(pt => ({ px: pt.x + Math.sin(pt.tilt) * (pt.ch * 0.42), py: pt.y - Math.cos(pt.tilt) * (pt.ch * 0.44) }));
      cards.forEach((cd, k) => {
        const pk = cl((lt - beats[k]) / 0.44);
        if (pk <= 0) return;
        const pt = layoutPts[k];
        const aim = cd.visual && imgs && imgs[cd.visual.id];
        if (cd.visual) {
          drawPolaroidFrame(g, aim, pt.x, pt.y, pt.cw, pt.ch, pt.tilt, cd.text || '', pk, 410 + k * 29, cd.visual, t, imgs);
        } else {
          // thẻ ghi chú giấy index có dòng kẻ khi chỉ có chữ
          const pop = ezOutBack(pk, 1.3);
          g.save();
          g.globalAlpha *= cl(pk * 2.4);
          g.translate(pt.x, pt.y + (1 - ezOutExpo(pk)) * 32);
          g.rotate(pt.tilt);
          g.scale(0.86 + 0.14 * pop, 0.86 + 0.14 * pop);
          g.save();
          g.shadowColor = 'rgba(28,36,46,0.22)'; g.shadowBlur = 22; g.shadowOffsetY = 10;
          g.fillStyle = '#FFFDF5'; g.beginPath(); g.roundRect(-pt.cw / 2, -pt.ch / 2, pt.cw, pt.ch, 8); g.fill();
          g.restore();
          g.strokeStyle = 'rgba(230,84,79,0.45)'; g.lineWidth = 2.4;
          g.beginPath(); g.moveTo(-pt.cw / 2 + 16, -pt.ch / 2 + 44); g.lineTo(pt.cw / 2 - 16, -pt.ch / 2 + 44); g.stroke();
          drawRichText(g, cd.text || '', 0, 14, doc ? 38 : 42, pt.cw - 44, pk, 'center', 850, pt.ch - 76, { kineticScale: true, heroRatio: 1.24 });
          g.restore();
        }
      });

      // 2) Vẽ các sợi chỉ đỏ điều tra nối giữa các đinh ghim
      for (let k = 1; k < n; k++) {
        const pYarn = cl((lt - (beats[k] + 0.10)) / 0.44);
        if (pYarn <= 0) continue;
        const a = pinCoords[k - 1], b = pinCoords[k];
        drawRedYarn(g, a.px, a.py, b.px, b.py, pYarn, doc ? 22 : 34);
      }

      // 3) Vẽ đinh ghim 3D đè lên đầu sợi chỉ cho thật như ghim tay
      const pinCols = [RED, GOLD, TEAL, RED];
      cards.forEach((_, k) => {
        const pk = cl((lt - beats[k]) / 0.34);
        if (pk <= 0) return;
        drawPushpin(g, pinCoords[k].px, pinCoords[k].py, pinCols[k % pinCols.length], pk);
      });
      return;
    }

    // ===== M) TRÍCH DẪN — CHÂN DUNG + CÂU NÓI LỚN CỦA NHÂN VẬT (Editorial Pull-Quote) =====
    if (c.kieu === 'trich_dan') {
      const hasPort = !!(its.portrait && imgs && imgs[its.portrait.id]);
      const pPort = cl((lt - 0.04) / 0.48);
      const pQuote = cl((lt - 0.16) / cl(span * 0.48, 0.60, 1.5));
      const pAuth = cl((lt - span * 0.54) / 0.40);

      if (hasPort && !doc) {
        const imP = imgs[its.portrait.id];
        drawWashBlob(g, W * 0.24, H * 0.50, W * 0.22, H * 0.34, 'rgba(232, 179, 57, 0.15)');
        drawPolaroidFrame(g, imP, W * 0.24, H * 0.50, W * 0.33, H * 0.64, -0.032, '', pPort, 910 + si, its.portrait, t, imgs);
        drawWashiTape(g, W * 0.24, H * 0.185, 118, 28, -0.04, 'rgba(230, 84, 79, 0.58)');

        const qx = W * 0.46, qw = W * 0.46;
        // dấu ngoặc kép lớn trang trí kiểu tạp chí
        g.save();
        g.globalAlpha *= 0.24 * ezOutExpo(pPort);
        g.font = `900 220px Georgia, serif`; g.fillStyle = RED; g.textAlign = 'left'; g.textBaseline = 'top';
        g.fillText('“', qx - 24, H * 0.12);
        g.restore();

        const mQ = drawRichText(g, its.quote || '', qx, H * 0.46, 56, qw, pQuote, 'left', 850, H * 0.48, { kineticScale: true, heroRatio: 1.32, wordPhysics: true });
        const authY = H * 0.46 + mQ.height / 2 + 44;
        if (its.author && pAuth > 0) {
          drawHandLine(g, qx, authY - 18, qx + Math.min(220, qw * 0.45), authY - 18, pAuth, RED, 4.5);
          drawRichText(g, `— ${its.author.toUpperCase()}`, qx, authY + 22, 30, qw, pAuth, 'left', 800, 72, { baseColor: MUTED });
        }
      } else if (hasPort && doc) {
        const imP = imgs[its.portrait.id];
        drawWashBlob(g, W * 0.50, H * 0.27, W * 0.36, H * 0.18, 'rgba(232, 179, 57, 0.15)');
        drawPolaroidFrame(g, imP, W * 0.50, H * 0.27, W * 0.56, H * 0.32, -0.028, '', pPort, 910 + si, its.portrait, t, imgs);
        g.save();
        g.globalAlpha *= 0.22 * ezOutExpo(pPort);
        g.font = `900 180px Georgia, serif`; g.fillStyle = RED; g.textAlign = 'center'; g.textBaseline = 'top';
        g.fillText('“', W * 0.50, H * 0.43);
        g.restore();
        const mQ = drawRichText(g, its.quote || '', W * 0.50, H * 0.63, 52, W * 0.84, pQuote, 'center', 850, H * 0.30, { kineticScale: true, heroRatio: 1.28, wordPhysics: true });
        if (its.author && pAuth > 0) {
          const ay = H * 0.63 + mQ.height / 2 + 42;
          drawHandLine(g, W * 0.38, ay - 16, W * 0.62, ay - 16, pAuth, RED, 4.2);
          drawRichText(g, `— ${its.author.toUpperCase()}`, W * 0.50, ay + 24, 30, W * 0.80, pAuth, 'center', 800, 66, { baseColor: MUTED });
        }
      } else {
        // trích dẫn toàn khung không cần ảnh chân dung
        drawWashBlob(g, W * 0.50, H * 0.48, doc ? W * 0.44 : W * 0.36, doc ? H * 0.20 : H * 0.28, 'rgba(230, 84, 79, 0.09)');
        g.save();
        g.globalAlpha *= 0.22 * ezOutExpo(pPort);
        g.font = `900 ${doc ? 220 : 280}px Georgia, serif`; g.fillStyle = RED; g.textAlign = 'center'; g.textBaseline = 'top';
        g.fillText('“', W * 0.50, doc ? H * 0.18 : H * 0.10);
        g.restore();
        const mQ = drawRichText(g, its.quote || '', W * 0.50, H * 0.49, doc ? 60 : 68, W * 0.78, pQuote, 'center', 900, H * 0.44, { kineticScale: true, heroRatio: 1.34, wordPhysics: true });
        if (its.author && pAuth > 0) {
          const ay = H * 0.49 + mQ.height / 2 + 48;
          drawHandLine(g, W * 0.42, ay - 18, W * 0.58, ay - 18, pAuth, RED, 4.5);
          drawRichText(g, `— ${its.author.toUpperCase()}`, W * 0.50, ay + 26, 32, W * 0.74, pAuth, 'center', 800, 72, { baseColor: MUTED });
        }
      }
      return;
    }

    // ===== N) DÒNG THỜI GIAN — CAMERA TRƯỢT NGANG QUA CÁC MỐC (Scrolling Timeline) =====
    if (c.kieu === 'dong_thoi_gian') {
      const stops = its.stops || [], n = Math.max(1, stops.length);
      const beats = c.beats || stops.map((_, k) => 0.14 + k * (span * 0.72 / n));
      const pTrack = cl((lt - 0.04) / 0.48);
      const cols = [BLUE, TEAL, GOLD, RED, INK];

      if (!doc) {
        const axisY = H * 0.52;
        const x0 = W * 0.08, x1 = W * 0.92;
        // trục thời gian vẽ tay + vạch chia thước lịch sử
        drawArrow(g, x0, axisY, W * 0.50, axisY, x1 + 12, axisY, pTrack, INK, 5.5);
        g.save(); g.strokeStyle = 'rgba(36, 48, 60, 0.18)'; g.lineWidth = 2;
        const nTicks = 24;
        for (let k = 0; k <= nTicks; k++) {
          const u = k / nTicks;
          if (u > ezOutExpo(pTrack)) break;
          const tx = x0 + (x1 - x0) * u;
          g.beginPath(); g.moveTo(tx, axisY - 8); g.lineTo(tx, axisY + 8); g.stroke();
        }
        g.restore();

        stops.forEach((st, k) => {
          const pk = cl((lt - beats[k]) / 0.44);
          if (pk <= 0) return;
          const u = n === 1 ? 0.5 : k / (n - 1);
          const x = W * (0.17 + u * 0.66);
          const above = k % 2 === 0;
          const col = k === n - 1 ? RED : cols[k % cols.length];
          const stemLen = 74;
          const pop = ezOutBack(pk, 1.35);

          // thân đứng nối từ trục lên/xuống thẻ mốc
          drawHandLine(g, x, axisY, x, axisY + (above ? -stemLen : stemLen), pk, col, 4.0);
          // chấm tròn trên trục thời gian
          g.save(); g.translate(x, axisY); g.scale(pop, pop);
          g.fillStyle = '#FFFDF8'; g.beginPath(); g.arc(0, 0, 16, 0, Math.PI * 2); g.fill();
          g.strokeStyle = col; g.lineWidth = 5.5; g.stroke();
          g.fillStyle = col; g.beginPath(); g.arc(0, 0, 6.5, 0, Math.PI * 2); g.fill();
          g.restore();

          // huy hiệu năm/mốc thời gian đặt ngay phía đối diện trên trục
          g.save();
          g.globalAlpha *= cl(pk * 2.4);
          const dStr = String(st.date || '').toUpperCase();
          g.font = `900 28px ${F_BOLD}`;
          const dw = Math.max(94, g.measureText(dStr).width + 34), dh = 44;
          const dy = axisY + (above ? 46 : -46);
          g.translate(x, dy); g.scale(0.86 + 0.14 * pop, 0.86 + 0.14 * pop);
          g.fillStyle = col; g.beginPath(); g.roundRect(-dw / 2, -dh / 2, dw, dh, 999); g.fill();
          g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(dStr, 0, 1);
          g.restore();

          // thẻ nội dung mốc (kèm icon nhỏ nếu có), kẹp an toàn trong khung khi camera lia ngang
          const cardW = Math.min(W * 0.245, (W * 0.82) / Math.max(2, Math.ceil(n / 2)) - 20);
          const cardX = cl(x, cardW / 2 + 64, W - cardW / 2 - 64);
          const cardY = axisY + (above ? -stemLen - 108 : stemLen + 108);
          g.save();
          g.globalAlpha *= cl(pk * 2.2);
          g.translate(cardX, cardY + (1 - ezOutExpo(pk)) * (above ? -24 : 24));
          g.save();
          g.shadowColor = 'rgba(30, 38, 48, 0.12)'; g.shadowBlur = 18; g.shadowOffsetY = 7;
          g.fillStyle = '#FFFDF8'; g.beginPath(); g.roundRect(-cardW / 2, -92, cardW, 184, 14); g.fill();
          g.restore();
          g.strokeStyle = 'rgba(36, 48, 60, 0.18)'; g.lineWidth = 2; g.stroke();
          g.fillStyle = col; g.fillRect(-cardW / 2 + 18, -92, cardW - 36, 6);
          if (st.visual) {
            drawToken(g, st.visual, -cardW * 0.30, 4, cardW * 0.34, 128, pk, t, imgs, 34, tokOpts);
            drawRichText(g, st.text || '', -cardW * 0.08, 4, 34, cardW * 0.54, pk, 'left', 800, 148, { kineticScale: true, heroRatio: 1.18 });
          } else {
            drawRichText(g, st.text || '', 0, 4, 36, cardW - 34, pk, 'center', 800, 152, { kineticScale: true, heroRatio: 1.22 });
          }
          g.restore();
        });
      } else {
        // 9:16 trục dọc chạy từ trên xuống dưới
        const axisX = W * 0.22;
        const y0 = H * 0.10, y1 = H * 0.90;
        drawArrow(g, axisX, y0, axisX, H * 0.50, axisX, y1 + 14, pTrack, INK, 5.2);
        stops.forEach((st, k) => {
          const pk = cl((lt - beats[k]) / 0.44);
          if (pk <= 0) return;
          const u = n === 1 ? 0.5 : k / (n - 1);
          const y = H * (0.16 + u * 0.68);
          const col = k === n - 1 ? RED : cols[k % cols.length];
          const pop = ezOutBack(pk, 1.35);

          g.save(); g.translate(axisX, y); g.scale(pop, pop);
          g.fillStyle = '#FFFDF8'; g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.fill();
          g.strokeStyle = col; g.lineWidth = 5; g.stroke();
          g.fillStyle = col; g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.fill();
          g.restore();

          // mốc năm bên trái trục
          g.save();
          g.globalAlpha *= cl(pk * 2.4);
          g.font = `900 28px ${F_BOLD}`; g.fillStyle = col; g.textAlign = 'right'; g.textBaseline = 'middle';
          g.fillText(String(st.date || '').toUpperCase(), axisX - 28, y);
          g.restore();

          drawHandLine(g, axisX + 18, y, axisX + 64, y, pk, col, 3.6);
          const cx = axisX + 74, cw = W - cx - 54, ch = Math.min(200, (H * 0.72) / n - 26);
          g.save();
          g.globalAlpha *= cl(pk * 2.2);
          g.translate(cx + cw / 2 + (1 - ezOutExpo(pk)) * 28, y);
          g.save();
          g.shadowColor = 'rgba(30, 38, 48, 0.12)'; g.shadowBlur = 16; g.shadowOffsetY = 6;
          g.fillStyle = '#FFFDF8'; g.beginPath(); g.roundRect(-cw / 2, -ch / 2, cw, ch, 14); g.fill();
          g.restore();
          g.strokeStyle = 'rgba(36, 48, 60, 0.16)'; g.lineWidth = 2; g.stroke();
          drawRichText(g, st.text || '', -cw / 2 + 24, 0, 38, cw - 48, pk, 'left', 800, ch - 24, { kineticScale: true, heroRatio: 1.20 });
          g.restore();
        });
      }
      return;
    }

    // ===== O) BỘ ĐẾM — SỐ CHẠY LỚN HOẶC THANH SO SÁNH TRỰC QUAN (Animated Counter & Bars) =====
    if (c.kieu === 'bo_dem') {
      const pRoll = cl((lt - 0.08) / cl(span * 0.48, 0.70, 1.5));
      const pRollE = ezOutExpo(pRoll);
      const pTxt = cl((lt - 0.28) / cl(span * 0.40, 0.50, 1.3));

      if (its.kind === 'bars') {
        const bars = its.bars || [], n = Math.max(1, bars.length);
        // chuẩn hóa độ dài thanh (tự quy đổi đơn vị thời gian giây/phút/giờ/ngày/năm nếu so sánh chênh lệch!)
        const unitWeight = suf => {
          const s = khongDau(suf || '');
          if (/ty/.test(s)) return 1e9;
          if (/trieu/.test(s)) return 1e6;
          if (/nghin|ngan|\bk\b/.test(s)) return 1e3;
          if (/nam/.test(s)) return 31536000;
          if (/thang/.test(s)) return 2592000;
          if (/ngay/.test(s)) return 86400;
          if (/gio/.test(s)) return 3600;
          if (/phut/.test(s)) return 60;
          return 1;
        };
        const mags = bars.map(b => Math.max(0.001, Math.abs(b.pv.num || 1) * unitWeight(b.pv.suffix)));
        const maxM = Math.max(...mags), minM = Math.min(...mags);
        const useLog = maxM / Math.max(0.001, minM) > 35;
        const fracs = mags.map(m => {
          if (useLog) {
            const hi = Math.log10(maxM + 1), lo = Math.log10(minM + 1);
            return hi <= lo ? 0.85 : 0.14 + 0.86 * ((Math.log10(m + 1) - lo) / (hi - lo));
          }
          return cl(m / maxM, 0.08, 1.0);
        });

        const topY = its.caption ? (doc ? H * 0.28 : H * 0.29) : (doc ? H * 0.18 : H * 0.16);
        if (its.caption) {
          drawRichText(g, its.caption, W * 0.50, doc ? H * 0.15 : H * 0.15, doc ? 54 : 62, W * 0.84, cl((lt - 0.04) / 0.44), 'center', 900, H * 0.16, { kineticScale: true, heroRatio: 1.32 });
        }
        const bx = doc ? W * 0.09 : W * 0.12;
        const bw = doc ? W * 0.82 : W * 0.76;
        const areaH = (doc ? H * 0.84 : H * 0.86) - topY;
        const rowH = areaH / n;
        const barColors = [RED, TEAL, BLUE, GOLD];

        bars.forEach((b, k) => {
          const pk = ezOutExpo(cl((lt - (0.14 + k * 0.22)) / cl(span * 0.44, 0.65, 1.3)));
          if (pk <= 0) return;
          const ry = topY + rowH * k;
          const col = barColors[k % barColors.length];
          const barH = doc ? Math.min(64, rowH * 0.34) : Math.min(72, rowH * 0.40);
          const barY = ry + (doc ? 54 : 52);

          // nhãn dòng bên trên thanh
          g.save();
          g.globalAlpha *= cl(pk * 2.4);
          g.font = `800 ${doc ? 36 : 40}px ${F_BOLD}`; g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle';
          g.fillText(b.label, bx, ry + 22, bw * 0.68);
          // con số chạy sống ở góc phải
          const valStr = formatCounterVal(b.pv, pk);
          g.font = `900 ${doc ? 40 : 46}px ${F_BOLD}`; g.fillStyle = col; g.textAlign = 'right';
          g.fillText(valStr, bx + bw, ry + 22);
          g.restore();

          // rãnh nền thanh + thanh màu vẽ tay mở rộng
          g.save();
          g.fillStyle = 'rgba(36, 48, 60, 0.09)';
          g.beginPath(); g.roundRect(bx, barY, bw, barH, barH / 2); g.fill();
          const fillW = Math.max(barH, bw * fracs[k] * pk);
          g.fillStyle = col;
          g.beginPath(); g.roundRect(bx, barY, fillW, barH, barH / 2); g.fill();
          // viền mực nhẹ tạo cảm giác vẽ tay
          g.strokeStyle = 'rgba(36, 48, 60, 0.26)'; g.lineWidth = 2.6;
          g.beginPath(); g.roundRect(bx, barY, fillW, barH, barH / 2); g.stroke();
          g.restore();
        });
        return;
      }

      // Chế độ Hero Rolling Counter (số khổng lồ chạy sống 0 -> target + headline + chú thích)
      const valStr = formatCounterVal(its.pv, pRollE);
      const numCol = si % 2 === 0 ? RED : TEAL;
      if (!doc) {
        const cx = W * 0.31, cy = H * 0.50;
        drawWashBlob(g, cx, cy, W * 0.24, H * 0.30, si % 2 === 0 ? 'rgba(230, 84, 79, 0.13)' : 'rgba(46, 155, 136, 0.13)');
        let fz = 164;
        g.save();
        g.font = `900 ${fz}px ${F_BOLD}`;
        const mw = g.measureText(valStr).width;
        if (mw > W * 0.44) fz = Math.max(78, Math.floor(fz * (W * 0.44) / mw));
        g.font = `900 ${fz}px ${F_BOLD}`;
        g.fillStyle = numCol; g.textAlign = 'center'; g.textBaseline = 'middle';
        const popN = 0.86 + 0.14 * ezOutBack(cl(pRoll * 1.4), 1.2);
        g.translate(cx, cy); g.scale(popN, popN);
        g.fillText(valStr, 0, 0);
        const tw = g.measureText(valStr).width;
        g.restore();
        drawUnderline(g, cx, cy + fz * 0.56, Math.min(tw * 0.85, W * 0.38), cl((pRoll - 0.55) / 0.45), GOLD);
        drawSparkles(g, cx, cy, Math.min(tw * 0.55 + 32, W * 0.24), fz * 0.62, cl((pRoll - 0.72) / 0.28), GOLD);
        drawHandLine(g, W * 0.555, H * 0.22, W * 0.555, H * 0.78, cl((lt - 0.16) / 0.40), 'rgba(36, 48, 60, 0.22)', 4);
        if (pTxt > 0) {
          const mH = drawRichText(g, its.headline || '', W * 0.59, its.sub ? H * 0.43 : H * 0.50, 66, W * 0.35, pTxt, 'left', 900, H * 0.44, { kineticScale: true, heroRatio: 1.32, wordPhysics: true });
          if (its.sub) drawRichText(g, its.sub, W * 0.59, H * 0.43 + mH.height / 2 + 52, 40, W * 0.34, cl((pTxt - 0.35) / 0.65), 'left', 700, H * 0.20, { baseColor: MUTED });
        }
      } else {
        const cx = W * 0.50, cy = H * 0.35;
        drawWashBlob(g, cx, cy, W * 0.38, H * 0.16, 'rgba(230, 84, 79, 0.13)');
        let fz = 152;
        g.save();
        g.font = `900 ${fz}px ${F_BOLD}`;
        const mw = g.measureText(valStr).width;
        if (mw > W * 0.84) fz = Math.max(76, Math.floor(fz * (W * 0.84) / mw));
        g.font = `900 ${fz}px ${F_BOLD}`;
        g.fillStyle = numCol; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(valStr, cx, cy);
        const tw = g.measureText(valStr).width;
        g.restore();
        drawUnderline(g, cx, cy + fz * 0.56, Math.min(tw * 0.80, W * 0.66), cl((pRoll - 0.55) / 0.45), GOLD);
        drawSparkles(g, cx, cy, Math.min(tw * 0.52 + 28, W * 0.42), fz * 0.60, cl((pRoll - 0.72) / 0.28), GOLD);
        if (pTxt > 0) {
          const mH = drawRichText(g, its.headline || '', W * 0.50, H * 0.62, 62, W * 0.82, pTxt, 'center', 900, H * 0.24, { kineticScale: true, heroRatio: 1.32, wordPhysics: true });
          if (its.sub) drawRichText(g, its.sub, W * 0.50, H * 0.62 + mH.height / 2 + 52, 40, W * 0.80, cl((pTxt - 0.35) / 0.65), 'center', 700, H * 0.16, { baseColor: MUTED });
        }
      }
      return;
    }

    // ===== B) CHỮ KHỔNG LỒ LỒNG HÌNH TRỰC TIẾP (Inline Graphic Typography: "ĐỪNG [dong_ho] *CHỜ ĐỢI*") =====
    if (c.kieu === 'long_chu') {
      const lines = its.lines || [];
      const n = Math.max(1, lines.length);
      const beats = c.beats || lines.map((_, k) => 0.06 + k * (span * 0.65 / n));
      const bandH = (doc ? H * 0.64 : H * 0.68) / n;
      const startY = doc ? H * 0.18 : H * 0.16;
      drawWashBlob(g, W * 0.50, H * 0.50, doc ? W * 0.44 : W * 0.36, doc ? H * 0.24 : H * 0.32, 'rgba(232, 179, 57, 0.11)');
      lines.forEach((rawLine, k) => {
        const at = beats[k] ?? (0.06 + k * (span * 0.65 / n));
        const pk = cl((lt - at) / cl(span * 0.42, 0.55, 1.3));
        if (pk <= 0) return;
        const ry = startY + bandH * (k + 0.5);
        drawInlineGraphicLine(g, rawLine, W * 0.50, ry, doc ? 64 : (n === 1 ? 94 : 78), doc ? W * 0.84 : W * 0.84, pk, t, imgs);
      });
      return;
    }

    // ===== C) GẠCH BỎ & VIẾT SỬA BẰNG BÚT TAY (Strike & Handwritten Rewrite — cú twist sáng tạo KHÔNG nền đen!) =====
    if (c.kieu === 'gach_sua') {
      const hasVis = !!its.visual;
      const hasMyth = !!(its.myth && its.myth.trim());
      const pMyth = cl((lt - 0.04) / 0.34);
      const pStrike = cl((lt - span * 0.24) / 0.36);
      const pArrow = cl((lt - span * 0.34) / 0.32);
      const pTruth = cl((lt - span * 0.38) / cl(span * 0.42, 0.55, 1.4));
      const mainCx = hasVis && !doc ? W * 0.36 : W * 0.50;
      const maxW = hasVis && !doc ? W * 0.54 : (doc ? W * 0.80 : W * 0.78);

      // vệt màu nước san hô cực ấm phía sau phần viết sửa
      drawWashBlob(g, mainCx, hasMyth ? H * 0.64 : H * 0.50, doc ? W * 0.42 : W * 0.32, doc ? H * 0.16 : H * 0.24, 'rgba(230, 84, 79, 0.10)');

      if (hasMyth) {
        const mythY = doc ? (hasVis ? H * 0.24 : H * 0.30) : H * 0.31;
        g.save();
        g.globalAlpha *= pStrike > 0 ? (1 - 0.48 * ezOutExpo(pStrike)) : 1;
        const mm = drawRichText(g, its.myth, mainCx, mythY, doc ? 54 : 66, maxW, pMyth, 'center', 700, H * 0.20, { baseColor: MUTED, accentColor: MUTED, wordPhysics: false });
        g.restore();
        if (pStrike > 0 && mm.width > 30) {
          const pad = 26;
          drawHandStrike(g, mainCx - mm.width / 2 - pad, mythY - 6, mainCx + mm.width / 2 + pad, mythY + 8, pStrike, RED, doc ? 8 : 10);
        }
        if (pArrow > 0) {
          const ay1 = mythY + (doc ? 54 : 62), ay2 = doc ? (hasVis ? H * 0.43 : H * 0.50) : H * 0.49;
          drawArrow(g, mainCx - 24, ay1, mainCx - 66, (ay1 + ay2) / 2, mainCx - 8, ay2, pArrow, RED, 5.5);
        }
      }

      if (pTruth > 0) {
        const truthY = hasMyth ? (doc ? (hasVis ? H * 0.56 : H * 0.64) : H * 0.66) : H * 0.50;
        g.save();
        g.translate(mainCx, truthY);
        g.rotate(-0.016);
        const mt = drawRichText(g, its.truth || '', 0, 0, doc ? 68 : 80, maxW, pTruth, 'center', 900, H * 0.32, { kineticScale: true, heroRatio: doc ? 1.36 : 1.48, wordPhysics: true });
        if (mt.width > 40) drawUnderline(g, 0, mt.height / 2 + 22, Math.min(mt.width * 0.62, maxW * 0.65), cl((pTruth - 0.55) / 0.45), TEAL);
        // nhãn viết tay nhỏ đặt sạch bên trên khối chữ thật (tính theo mt.height để KHÔNG BAO GIỜ đè chữ!)
        if (hasMyth) {
          g.save();
          g.globalAlpha *= ezOutExpo(pTruth);
          g.translate(-Math.min(mt.width * 0.46, maxW * 0.42), -mt.height / 2 - (doc ? 36 : 38));
          g.rotate(-0.06);
          g.font = `700 ${doc ? 32 : 36}px ${F_HAND}`;
          g.fillStyle = TEAL; g.textAlign = 'left'; g.textBaseline = 'middle';
          g.fillText('Sự thật là:', 0, 0);
          g.restore();
        }
        g.restore();
      }
      if (hasVis) {
        if (!doc) drawToken(g, its.visual, W * 0.78, H * 0.54, W * 0.30, H * 0.50, cl((lt - 0.20) / 0.48), t, imgs, 64, tokOpts);
        else drawToken(g, its.visual, W * 0.50, H * 0.80, W * 0.48, H * 0.22, cl((lt - 0.24) / 0.48), t, imgs, 54, tokOpts);
      }
      return;
    }

    // ===== D) ĐỒ THỊ ĐƯỜNG CONG CÂU CHUYỆN (Live Animated Story Curve / Graph) =====
    if (c.kieu === 'duong_cong') {
      const gx = doc ? W * 0.13 : W * 0.14;
      const gy = doc ? H * 0.24 : H * 0.18;
      const gw = doc ? W * 0.76 : W * 0.72;
      const gh = doc ? H * 0.46 : H * 0.62;
      const pAx = cl((lt - 0.04) / 0.34);
      const pCurve = cl((lt - 0.22) / cl(span * 0.52, 0.75, 1.8));
      const pNote1 = cl((lt - span * 0.42) / 0.40);
      const pNote2 = cl((lt - span * 0.66) / 0.42);

      // vẽ lưới ô sổ tay mờ nhạt bên trong đồ thị
      g.save(); g.strokeStyle = 'rgba(36, 48, 60, 0.06)'; g.lineWidth = 1.6;
      for (let k = 1; k <= 4; k++) {
        const y = gy + (gh * k) / 5;
        g.beginPath(); g.moveTo(gx, y); g.lineTo(gx + gw * ezOutExpo(pAx), y); g.stroke();
      }
      g.restore();

      // vẽ 2 trục X, Y vẽ tay có mũi tên
      drawArrow(g, gx, gy + gh, gx - 4, gy + gh * 0.5, gx, gy - 12, pAx, INK, 4.5);
      drawArrow(g, gx, gy + gh, gx + gw * 0.5, gy + gh + 4, gx + gw + 14, gy + gh, pAx, INK, 4.5);

      // nhãn trục X / Y bằng font viết tay
      if (pAx > 0.3) {
        g.save(); g.globalAlpha *= ezOutExpo((pAx - 0.3) / 0.7);
        g.font = `700 ${doc ? 30 : 34}px ${F_HAND}`; g.fillStyle = MUTED;
        g.textAlign = 'left'; g.fillText(its.yLbl || 'Kết quả', gx + 18, gy + 12);
        g.textAlign = 'right'; g.fillText(its.xLbl || 'Thời gian', gx + gw, gy + gh + 44);
        g.restore();
      }

      // hàm đường cong theo loại shape
      const shape = its.shape || 'thung_lung';
      const evalY = u => {
        if (shape === 'tang') return 0.90 - 0.80 * Math.pow(u, 2.2);
        if (shape === 'giam') return 0.16 + 0.74 * Math.pow(u, 1.55);
        if (shape === 'song') return 0.78 - 0.62 * u + Math.sin(u * Math.PI * 3.2) * 0.13;
        if (shape === 'cat_nhau') return 0.88 - 0.78 * Math.pow(u, 2.1);
        // thung_lung (Valley of Disappointment: đi ngang/chìm nhẹ rồi bứt phá thẳng đứng!)
        return u < 0.52 ? (0.80 + Math.sin((u / 0.52) * Math.PI) * 0.08 - u * 0.10) : (0.75 - 0.67 * Math.pow((u - 0.52) / 0.48, 1.85));
      };

      // đường kỳ vọng tuyến tính nét đứt (so sánh ảo tưởng vs thực tế!)
      if (pAx > 0.5 && (shape === 'thung_lung' || shape === 'cat_nhau' || shape === 'song')) {
        g.save(); g.strokeStyle = 'rgba(100, 116, 139, 0.42)'; g.lineWidth = 3.2; g.setLineDash([12, 10]);
        g.beginPath(); g.moveTo(gx + 10, gy + gh * 0.88); g.lineTo(gx + gw * 0.94 * ezOutExpo(pCurve), gy + gh * (0.88 - 0.72 * ezOutExpo(pCurve))); g.stroke();
        g.restore();
      }

      // vẽ vùng màu nước dưới đường cong + đường cong chính vẽ tay có chấm sáng chạy đầu nét
      if (pCurve > 0.01) {
        const uMax = ezOutExpo(pCurve);
        const N = 48, endI = Math.max(2, Math.round(N * uMax));
        const pts = [];
        for (let i = 0; i <= endI; i++) {
          const u = Math.min(uMax, i / N);
          pts.push([gx + 10 + u * (gw - 26), gy + evalY(u) * gh]);
        }
        // tô mảng màu nước mềm bên dưới đường cong
        g.save();
        const fillG = g.createLinearGradient(0, gy, 0, gy + gh);
        fillG.addColorStop(0, shape === 'giam' ? 'rgba(230, 84, 79, 0.20)' : 'rgba(46, 155, 136, 0.20)');
        fillG.addColorStop(1, 'rgba(251, 248, 240, 0)');
        g.fillStyle = fillG;
        g.beginPath();
        g.moveTo(pts[0][0], gy + gh);
        for (const [x, y] of pts) g.lineTo(x, y);
        g.lineTo(pts[pts.length - 1][0], gy + gh);
        g.closePath(); g.fill();
        g.restore();

        // nét đường cong sống
        g.save();
        g.strokeStyle = shape === 'giam' ? RED : TEAL;
        g.lineWidth = doc ? 7.5 : 8.5; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath();
        pts.forEach(([x, y], i) => { i === 0 ? g.moveTo(x, y) : g.lineTo(x + jn(0.9), y + jn(0.9)); });
        g.stroke();
        // chấm đầu nét phát sáng san hô
        const tip = pts[pts.length - 1];
        g.fillStyle = 'rgba(230, 84, 79, 0.22)'; g.beginPath(); g.arc(tip[0], tip[1], 22, 0, Math.PI * 2); g.fill();
        g.fillStyle = RED; g.beginPath(); g.arc(tip[0], tip[1], 10, 0, Math.PI * 2); g.fill();
        g.restore();
      }

      // 2 chú thích bật lên đúng điểm ngoặt & đỉnh
      if (its.midLbl && pNote1 > 0) {
        const mx = gx + gw * (doc ? 0.48 : 0.42), my = gy + evalY(0.42) * gh + (doc ? 104 : 74);
        drawRichText(g, its.midLbl, mx, my, doc ? 38 : 42, gw * 0.54, pNote1, 'center', 800, 120, { kineticScale: true, heroRatio: 1.24 });
      }
      if (its.endLbl && pNote2 > 0) {
        const ex = doc ? W * 0.50 : gx + gw * 0.72;
        const ey = doc ? gy + gh + 150 : gy + Math.max(52, evalY(0.92) * gh - 12);
        drawRichText(g, its.endLbl, ex, ey, doc ? 50 : 50, doc ? W * 0.80 : gw * 0.46, pNote2, doc ? 'center' : 'right', 850, 160, { kineticScale: true, heroRatio: 1.32 });
      }
      return;
    }

    // ===== E) CÂN BẬP BÊNH CƠ HỌC ĐỘNG (Dynamic Tipping Seesaw Scale) =====
    if (c.kieu === 'can_nghieng') {
      const pivX = W * 0.50, pivY = doc ? H * 0.64 : H * 0.66;
      const beamHalf = doc ? W * 0.34 : W * 0.34;
      const pBase = cl((lt - 0.04) / 0.38);
      const pTilt = cl((lt - span * 0.30) / 0.65);
      // góc nghiêng động: ban đầu thăng bằng 0°, sau đó nghiêng có đàn hồi về bên thắng (+11.5°)
      const rightWins = its.left.tag !== 'dung' && its.left.tag !== 'nang';
      const targetAng = (rightWins ? 1 : -1) * 0.195;
      const ang = targetAng * ezOutBack(pTilt, 1.35);

      // vẽ trụ tam giác ở tâm
      if (pBase > 0) {
        const s = ezOutExpo(pBase);
        const triH = doc ? 110 : 120, triW = doc ? 130 : 148;
        g.save();
        g.fillStyle = 'rgba(76, 114, 196, 0.16)';
        g.strokeStyle = INK; g.lineWidth = 4.5; g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(pivX, pivY);
        g.lineTo(pivX - (triW / 2) * s, pivY + triH * s);
        g.lineTo(pivX + (triW / 2) * s, pivY + triH * s);
        g.closePath(); g.fill(); g.stroke();
        drawHandLine(g, pivX - triW * 0.9, pivY + triH, pivX + triW * 0.9, pivY + triH, pBase, 'rgba(36,48,60,0.28)', 4);
        g.restore();
      }

      // thanh đòn bẩy gỗ/mực xoay theo góc nghiêng
      g.save();
      g.translate(pivX, pivY);
      g.rotate(ang);
      g.fillStyle = '#E8D5B5'; g.strokeStyle = INK; g.lineWidth = 4.2;
      g.beginPath(); g.roundRect(-beamHalf, -11, beamHalf * 2, 22, 10); g.fill(); g.stroke();
      // chốt tròn vàng ở tâm
      g.fillStyle = GOLD; g.beginPath(); g.arc(0, 0, 14, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();

      // tính tọa độ 2 đầu đĩa cân theo góc nghiêng thực tế
      const drawPan = (side, dir, prog, isHeavy) => {
        if (prog <= 0) return;
        const px = pivX + Math.cos(ang) * (dir * beamHalf * 0.84);
        const py = pivY + Math.sin(ang) * (dir * beamHalf * 0.84);
        const boxW = doc ? W * 0.40 : W * 0.30;
        const boxH = doc ? H * 0.24 : H * 0.34;
        if (isHeavy) drawWashBlob(g, px, py - boxH * 0.52, boxW * 0.56, boxH * 0.55, 'rgba(46, 155, 136, 0.14)');
        else drawWashBlob(g, px, py - boxH * 0.52, boxW * 0.48, boxH * 0.46, 'rgba(230, 84, 79, 0.08)');
        if (side.visual) {
          const lx = doc ? cl(px, W * 0.25, W * 0.75) : px;
          drawToken(g, side.visual, px, py - boxH * 0.50, boxW * 0.78, boxH * 0.66, prog, t, imgs, 54, tokOpts);
          if (side.text) {
            drawRichText(g, side.text, lx, py - boxH * 1.00, doc ? 36 : 44, doc ? W * 0.40 : boxW * 1.02, cl((prog - 0.15) / 0.85), 'center', 800, 130, { kineticScale: true, heroRatio: 1.22 });
          }
        } else {
          const lx = doc ? cl(px, W * 0.25, W * 0.75) : px;
          drawRichText(g, side.text || '', lx, py - boxH * 0.55, doc ? 42 : 52, doc ? W * 0.40 : boxW * 0.98, prog, 'center', 850, boxH * 0.85, { kineticScale: true, heroRatio: 1.28 });
        }
      };
      drawPan(its.left, -1, cl((lt - 0.10) / 0.45), !rightWins);
      drawPan(its.right, 1, cl((lt - span * 0.24) / 0.48), rightWins);
      return;
    }

    // ===== F) MẶT CẮT TẦNG ẨN 10% NỔI / 90% CHÌM (Waterline Cross-Section) =====
    if (c.kieu === 'tang_an') {
      const waterY = doc ? H * 0.34 : H * 0.35;
      const pTop = cl((lt - 0.05) / 0.45);
      const pWave = cl((lt - 0.16) / 0.46);
      const deep = its.deep || [];
      const beats = c.beats || deep.map((_, k) => span * (0.28 + k * (0.58 / Math.max(1, deep.length))));

      // tầng nước màu nước ngọc lam mềm phía dưới mặt nước
      g.save();
      g.globalAlpha *= ezOutExpo(pWave);
      const seaG = g.createLinearGradient(0, waterY, 0, H * 1.1);
      seaG.addColorStop(0, 'rgba(46, 155, 136, 0.14)');
      seaG.addColorStop(0.55, 'rgba(76, 114, 196, 0.13)');
      seaG.addColorStop(1, 'rgba(36, 48, 60, 0.14)');
      g.fillStyle = seaG;
      g.beginPath();
      g.moveTo(-W * 0.1, H * 1.12);
      for (let x = -W * 0.1; x <= W * 1.1; x += 28) {
        const wy = waterY + Math.sin(x * 0.015 + t * 2.2) * 8;
        g.lineTo(x, wy);
      }
      g.lineTo(W * 1.1, H * 1.12);
      g.closePath(); g.fill();
      // nét sóng vẽ tay mặt nước
      g.strokeStyle = TEAL; g.lineWidth = 4.6; g.lineCap = 'round';
      g.beginPath();
      for (let x = -W * 0.05; x <= W * 1.05 * ezOutExpo(pWave); x += 22) {
        const wy = waterY + Math.sin(x * 0.015 + t * 2.2) * 8 + jn(0.9);
        x <= -W * 0.04 ? g.moveTo(x, wy) : g.lineTo(x, wy);
      }
      g.stroke();
      g.restore();

      // phần nổi (10%): nhỏ gọn, thoáng phía trên mặt nước
      const top = its.top || {};
      if (top.visual && top.text) {
        const vx = doc ? W * 0.27 : W * 0.34, tx = doc ? W * 0.42 : W * 0.44;
        drawToken(g, top.visual, vx, waterY * 0.54, doc ? W * 0.26 : W * 0.16, waterY * 0.72, pTop, t, imgs, 48, tokOpts);
        drawRichText(g, top.text, tx, waterY * 0.55, doc ? 44 : 52, doc ? W * 0.50 : W * 0.46, pTop, 'left', 800, waterY * 0.72, { kineticScale: true, heroRatio: 1.32 });
      } else if (top.visual) {
        drawToken(g, top.visual, W * 0.50, waterY * 0.54, doc ? W * 0.40 : W * 0.24, waterY * 0.78, pTop, t, imgs, 54, tokOpts);
      } else {
        drawRichText(g, top.text || '', W * 0.50, waterY * 0.54, doc ? 50 : 58, W * 0.80, pTop, 'center', 850, waterY * 0.72, { kineticScale: true, heroRatio: 1.36 });
      }

      // nhãn viết tay góc trái mặt nước
      g.save(); g.globalAlpha *= ezOutExpo(pWave);
      g.font = `700 ${doc ? 28 : 30}px ${F_HAND}`; g.fillStyle = TEAL; g.textAlign = 'left';
      g.fillText('Phần chìm bên dưới ↓', doc ? W * 0.08 : W * 0.09, waterY + 46);
      g.restore();

      // các tầng ẩn (90%) bên dưới mặt nước bật sáng lần lượt
      const areaTop = waterY + 84, areaH = H * 0.90 - areaTop;
      const n = Math.max(1, deep.length);
      const rowH = areaH / n;
      deep.forEach((line, k) => {
        const at = beats[k] ?? (span * (0.28 + k * (0.58 / n)));
        const pk = cl((lt - at) / 0.44);
        if (pk <= 0) return;
        const ry = areaTop + rowH * (k + 0.5);
        const lx = doc ? W * 0.14 : W * 0.18;
        // chấm tròn chiều sâu + nét nối
        g.save();
        g.globalAlpha *= ezOutExpo(pk);
        g.fillStyle = k === n - 1 ? RED : BLUE;
        g.beginPath(); g.arc(lx, ry, 11 * ezOutBack(pk), 0, Math.PI * 2); g.fill();
        if (k < n - 1) drawHandLine(g, lx, ry + 16, lx, ry + rowH - 16, pk, 'rgba(76, 114, 196, 0.35)', 3.0);
        g.restore();
        drawRichText(g, line, lx + 34, ry, doc ? 46 : 54, doc ? W * 0.72 : W * 0.68, pk, 'left', 800, rowH * 0.84, { kineticScale: true, heroRatio: 1.24 });
      });
      return;
    }

    // ===== G) HÀNH TRÌNH ĐƯỜNG UỐN LƯỢN CHỮ S (Winding S-Path Camera Journey) =====
    if (c.kieu === 'hanh_trinh') {
      const stops = its.stops || [], n = Math.max(1, stops.length);
      const beats = c.beats || stops.map((_, k) => 0.08 + k * (span * 0.72 / n));
      // tạo tọa độ các cột mốc dọc đường chữ S (ngang trên 16:9, dọc ziczac trên 9:16)
      const pts = stops.map((_, k) => {
        const u = n === 1 ? 0.5 : k / (n - 1);
        if (!doc) {
          const x = W * (0.16 + u * 0.68);
          const y = H * (0.50 + (k % 2 === 0 ? -0.15 : 0.15));
          return { x, y };
        }
        const x = W * (k % 2 === 0 ? 0.30 : 0.70);
        const y = H * (0.18 + u * 0.64);
        return { x, y };
      });
      // vẽ đường nét đứt uốn lượn nối giữa các chặng
      for (let k = 1; k < pts.length; k++) {
        const pSeg = cl((lt - (beats[k] - 0.24)) / 0.42);
        if (pSeg <= 0) continue;
        const a = pts[k - 1], b = pts[k];
        const cx = (a.x + b.x) / 2 + (doc ? (k % 2 === 0 ? -70 : 70) : 0);
        const cy = (a.y + b.y) / 2 + (doc ? 0 : (k % 2 === 0 ? 75 : -75));
        g.save();
        g.strokeStyle = 'rgba(76, 114, 196, 0.55)'; g.lineWidth = 5.5; g.lineCap = 'round'; g.setLineDash([14, 12]);
        const steps = Math.max(4, Math.round(24 * ezOutExpo(pSeg)));
        g.beginPath();
        for (let i = 0; i <= steps; i++) {
          const uu = (i / 24) * ezOutExpo(pSeg);
          const x = (1 - uu) * (1 - uu) * a.x + 2 * (1 - uu) * uu * cx + uu * uu * b.x;
          const y = (1 - uu) * (1 - uu) * a.y + 2 * (1 - uu) * uu * cy + uu * uu * b.y;
          i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.stroke();
        g.restore();
      }
      // vẽ ghim cột mốc + đồ vật + nhãn tại từng điểm dừng
      stops.forEach((st, k) => {
        const pk = cl((lt - beats[k]) / 0.46);
        if (pk <= 0) return;
        const pt = pts[k];
        const isLast = k === n - 1;
        const col = isLast ? RED : (k % 2 === 0 ? TEAL : BLUE);
        const pop = ezOutBack(pk, 1.4);
        // chấm ghim đánh số 01, 02...
        g.save();
        g.translate(pt.x, pt.y);
        g.scale(pop, pop);
        g.fillStyle = col; g.beginPath(); g.arc(0, 0, 24, 0, Math.PI * 2); g.fill();
        g.font = `900 22px ${F_BOLD}`; g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(k + 1), 0, 1);
        g.restore();

        // đặt đồ vật & chữ lệch khỏi tâm ghim để không đè lên đường nối hay đè nhau
        if (!doc) {
          const above = k % 2 === 0;
          const offY = above ? -155 : 155;
          if (st.visual) {
            drawToken(g, st.visual, pt.x, pt.y + (above ? -150 : 142), W * 0.18, H * 0.23, pk, t, imgs, 44, tokOpts);
            if (st.text) drawRichText(g, st.text, pt.x, pt.y + (above ? 86 : -86), 38, W * 0.26, pk, 'center', 800, 110, { kineticScale: true, heroRatio: 1.20 });
          } else {
            drawRichText(g, st.text || '', pt.x, pt.y + offY * 0.72, 44, W * 0.28, pk, 'center', 800, 150, { kineticScale: true, heroRatio: 1.24 });
          }
        } else {
          const onLeft = k % 2 === 0;
          const tx = onLeft ? W * 0.64 : W * 0.36;
          if (st.visual) {
            drawToken(g, st.visual, tx, pt.y - 68, W * 0.32, H * 0.115, pk, t, imgs, 40, tokOpts);
            if (st.text) drawRichText(g, st.text, tx, pt.y + 82, 36, W * 0.44, pk, 'center', 800, 100, { kineticScale: true, heroRatio: 1.18 });
          } else {
            drawRichText(g, st.text || '', tx, pt.y, 44, W * 0.46, pk, 'center', 800, 140, { kineticScale: true, heroRatio: 1.24 });
          }
        }
      });
      return;
    }

    // ===== H) TRUYỆN TRANH / CẮT DÁN GIẤY NOTE WASHI (Editorial Scrapbook Collage — 2–4 ô bật nối tiếp) =====
    if (c.kieu === 'truyen_tranh') {
      const panels = its.panels || [], n = Math.max(1, panels.length);
      const beats = c.beats || panels.map((_, k) => 0.06 + k * (span * 0.72 / n));
      const tilts = [-0.032, 0.026, -0.022, 0.030];
      const tapes = ['rgba(232, 179, 57, 0.64)', 'rgba(46, 155, 136, 0.54)', 'rgba(230, 84, 79, 0.54)', 'rgba(76, 114, 196, 0.52)'];
      const tints = ['#FFFDF7', '#FFF9EC', '#F4FBF8', '#FFF5F3'];

      panels.forEach((pn, k) => {
        const pk = cl((lt - beats[k]) / 0.46);
        if (pk <= 0) return;
        let cx, cy, pw, ph;
        if (!doc) {
          if (n <= 3) {
            pw = W * (n === 2 ? 0.36 : 0.255); ph = H * 0.64;
            cx = n === 1 ? W * 0.5 : (n === 2 ? W * (0.29 + k * 0.42) : W * (0.20 + k * 0.30));
            cy = H * 0.52 + (k % 2 === 0 ? -14 : 16);
          } else {
            pw = W * 0.38; ph = H * 0.36;
            cx = (k % 2 === 0 ? W * 0.28 : W * 0.72);
            cy = (k < 2 ? H * 0.30 : H * 0.71);
          }
        } else {
          if (n <= 3) {
            pw = W * 0.78; ph = H * (n === 2 ? 0.36 : 0.25);
            cx = W * 0.50 + (k % 2 === 0 ? -14 : 14);
            cy = H * (n === 2 ? (0.30 + k * 0.40) : (0.20 + k * 0.30));
          } else {
            pw = W * 0.42; ph = H * 0.34;
            cx = k % 2 === 0 ? W * 0.27 : W * 0.73;
            cy = k < 2 ? H * 0.30 : H * 0.69;
          }
        }
        const pop = ezOutBack(pk, 1.3);
        g.save();
        g.globalAlpha *= cl(pk * 2.6);
        g.translate(cx, cy + (1 - ezOutExpo(pk)) * 42);
        g.rotate(tilts[k % tilts.length]);
        g.scale(0.84 + 0.16 * pop, 0.84 + 0.16 * pop);
        // tờ giấy note thủ công có bóng nhẹ + viền nét mực
        g.save();
        g.shadowColor = 'rgba(36, 48, 60, 0.13)'; g.shadowBlur = 22; g.shadowOffsetY = 9;
        g.fillStyle = tints[k % tints.length];
        g.beginPath(); g.roundRect(-pw / 2, -ph / 2, pw, ph, 10); g.fill();
        g.restore();
        g.strokeStyle = 'rgba(36, 48, 60, 0.30)'; g.lineWidth = 2.6;
        g.beginPath(); g.roundRect(-pw / 2, -ph / 2, pw, ph, 10); g.stroke();
        // dải băng dính washi màu dán trên đỉnh giấy note
        drawWashiTape(g, 0, -ph / 2 + 2, Math.min(130, pw * 0.36), 28, (k % 2 === 0 ? -0.07 : 0.06), tapes[k % tapes.length]);
        // số thứ tự ô truyện tranh
        g.font = `700 24px ${F_HAND}`; g.fillStyle = MUTED; g.textAlign = 'left'; g.textBaseline = 'top';
        g.fillText(`0${k + 1}`, -pw / 2 + 18, -ph / 2 + 16);

        if (pn.visual && pn.text) {
          if (doc && n <= 3) {
            drawToken(g, pn.visual, -pw * 0.25, 4, pw * 0.40, ph * 0.78, pk, t, imgs, 44, tokOpts);
            drawRichText(g, pn.text, pw * 0.02, 4, 42, pw * 0.44, cl((pk - 0.12) / 0.88), 'left', 800, ph * 0.76, { kineticScale: true, heroRatio: 1.22 });
          } else {
            drawToken(g, pn.visual, 0, -ph * 0.12, pw * 0.76, ph * 0.56, pk, t, imgs, 44, tokOpts);
            drawRichText(g, pn.text, 0, ph * 0.30, doc ? 36 : 40, pw * 0.86, cl((pk - 0.12) / 0.88), 'center', 800, ph * 0.28, { kineticScale: true, heroRatio: 1.20 });
          }
        } else if (pn.visual) {
          drawToken(g, pn.visual, 0, 4, pw * 0.78, ph * 0.78, pk, t, imgs, 48, tokOpts);
        } else {
          drawRichText(g, pn.text || '', 0, 4, doc ? 44 : 46, pw * 0.84, pk, 'center', 850, ph * 0.76, { kineticScale: true, heroRatio: 1.28 });
        }
        g.restore();
      });
      return;
    }

    // ===== I) VÒNG TRÒN TỈ LỆ MÀU NƯỚC (Hand-Drawn Progress Ring) =====
    if (c.kieu === 'ty_le') {
      const pRing = cl((lt - 0.06) / cl(span * 0.55, 0.75, 1.6));
      const pTxt = cl((lt - 0.24) / cl(span * 0.42, 0.55, 1.4));
      const ringCol = its.pct >= 70 ? TEAL : RED;
      if (!doc) {
        const rx = W * 0.30, ry = H * 0.50, r = Math.min(W, H) * 0.21;
        drawWashBlob(g, rx, ry, r * 1.45, r * 1.35, 'rgba(232, 179, 57, 0.13)');
        drawProgressRing(g, rx, ry, r, its.pct || 80, pRing, ringCol);
        drawSparkles(g, rx, ry, r * 1.28, r * 1.28, cl((pRing - 0.72) / 0.28), GOLD);
        if (pTxt > 0) {
          const m = drawRichText(g, its.headline || '', W * 0.52, its.sub ? H * 0.43 : H * 0.50, 72, W * 0.41, pTxt, 'left', 850, H * 0.48, { kineticScale: true, heroRatio: 1.44, wordPhysics: true });
          if (its.sub) drawRichText(g, its.sub, W * 0.52, H * 0.43 + m.height / 2 + 54, 44, W * 0.40, cl((pTxt - 0.35) / 0.65), 'left', 700, H * 0.20, { baseColor: MUTED });
        }
      } else {
        const rx = W * 0.50, ry = H * 0.36, r = W * 0.24;
        drawWashBlob(g, rx, ry, r * 1.45, r * 1.35, 'rgba(232, 179, 57, 0.13)');
        drawProgressRing(g, rx, ry, r, its.pct || 80, pRing, ringCol);
        drawSparkles(g, rx, ry, r * 1.28, r * 1.28, cl((pRing - 0.72) / 0.28), GOLD);
        if (pTxt > 0) {
          const m = drawRichText(g, its.headline || '', W * 0.50, H * 0.66, 62, W * 0.80, pTxt, 'center', 850, H * 0.24, { kineticScale: true, heroRatio: 1.36, wordPhysics: true });
          if (its.sub) drawRichText(g, its.sub, W * 0.50, H * 0.66 + m.height / 2 + 48, 42, W * 0.78, cl((pTxt - 0.35) / 0.65), 'center', 700, H * 0.14, { baseColor: MUTED });
        }
      }
      return;
    }

    // 1) TIÊU ĐỀ / MỞ CHƯƠNG (Kinetic Typography tương phản cỡ + phá vỡ căn giữa luân phiên 3 góc biên tập)
    if (c.kieu === 'tieu_de') {
      const ls = its.list || [];
      const heroRatio = doc ? 1.42 : 1.60;
      const kinOpts = { kineticScale: true, heroRatio, defaultFirstAccent: true, wordPhysics: true };
      const layoutMode = doc ? 2 : (si % 3); // 0: góc trên-trái, 1: dồn mép phải, 2: tâm cổ điển
      const blobX = layoutMode === 0 ? W * 0.28 : (layoutMode === 1 ? W * 0.72 : W * 0.50);
      drawWashBlob(g, blobX, H * 0.48, doc ? W * 0.42 : W * 0.34, doc ? H * 0.16 : H * 0.24, si % 2 === 0 ? 'rgba(232,179,57,0.13)' : 'rgba(46,155,136,0.11)');

      if (ls.length <= 1) {
        const typeDur = cl(span * 0.48, 0.75, 2.0);
        const p = cl((lt - 0.05) / typeDur);
        const align = layoutMode === 0 ? 'left' : (layoutMode === 1 ? 'right' : 'center');
        const tx = layoutMode === 0 ? W * 0.12 : (layoutMode === 1 ? W * 0.88 : W * 0.50);
        const ty = layoutMode === 0 ? H * 0.43 : (layoutMode === 1 ? H * 0.54 : H * 0.49);
        const maxW = layoutMode === 2 ? (doc ? W * 0.78 : W * 0.82) : W * 0.74;
        if (layoutMode === 0) drawHandLine(g, W * 0.095, H * 0.24, W * 0.095, H * 0.64, cl((lt - 0.03) / 0.40), RED, 5.5);
        else if (layoutMode === 1) drawHandLine(g, W * 0.905, H * 0.34, W * 0.905, H * 0.74, cl((lt - 0.03) / 0.40), TEAL, 5.5);
        const m = drawRichText(g, ls[0] ? ls[0].text : '', tx, ty, doc ? 76 : 92, maxW, p, align, 850, H * 0.48, kinOpts);
        const pu = cl((lt - typeDur * 0.68) / 0.38);
        if (pu > 0 && m.width > 40) {
          const uw = Math.min(m.width * 0.56, W * 0.36);
          const ux = align === 'left' ? tx + uw / 2 : (align === 'right' ? tx - uw / 2 : W / 2);
          drawUnderline(g, ux, ty + m.height / 2 + 26, uw, pu, layoutMode === 1 ? TEAL : RED);
          drawSparkles(g, align === 'left' ? tx + m.width * 0.5 : (align === 'right' ? tx - m.width * 0.5 : W / 2), ty, Math.min(m.width * 0.54 + 34, W * 0.44), m.height * 0.54 + 24, cl((lt - typeDur * 0.82) / 0.35), GOLD);
        }
      } else {
        const beats = c.beats || [0.05, Math.min(1.1, span * 0.36)];
        const align = layoutMode === 0 ? 'left' : (layoutMode === 1 ? 'right' : 'center');
        const tx = layoutMode === 0 ? W * 0.12 : (layoutMode === 1 ? W * 0.88 : W * 0.50);
        const maxW = layoutMode === 2 ? W * 0.82 : W * 0.74;
        const p1 = cl((lt - beats[0]) / cl(span * 0.28, 0.45, 1.1));
        const p2 = cl((lt - (beats[1] ?? span * 0.36)) / cl(span * 0.40, 0.70, 1.6));
        if (layoutMode === 0) drawHandLine(g, W * 0.095, H * 0.26, W * 0.095, H * 0.72, cl((lt - 0.03) / 0.42), TEAL, 5.0);
        drawRichText(g, ls[0].text || '', tx, doc ? H * 0.36 : H * 0.33, doc ? 46 : 52, maxW, p1, align, 700, H * 0.16, { baseColor: MUTED });
        if (p2 > 0) {
          const y2 = doc ? H * 0.53 : H * 0.54;
          const m = drawRichText(g, ls[1].text || '', tx, y2, doc ? 76 : 92, maxW, p2, align, 850, H * 0.38, kinOpts);
          const pu = cl((lt - ((beats[1] ?? span * 0.36) + 0.55)) / 0.36);
          if (pu > 0 && m.width > 40) {
            const uw = Math.min(m.width * 0.50, W * 0.36);
            const ux = align === 'left' ? tx + uw / 2 : (align === 'right' ? tx - uw / 2 : W / 2);
            drawUnderline(g, ux, y2 + m.height / 2 + 28, uw, pu, TEAL);
          }
        }
      }
      return;
    }

    // 2) SO SÁNH (Chia đôi nền giấy màu nước dịu + đường kẻ dọc vẽ tay + easing có lực)
    if (c.kieu === 'so_sanh') {
      const pL = cl((lt - 0.05) / 0.48);
      const pDiv = cl((lt - 0.12) / 0.40);
      const pR = cl((lt - span * 0.36) / 0.48);
      if (!doc) {
        g.save(); g.globalAlpha *= ezOutExpo(cl(pL * 1.6));
        g.fillStyle = 'rgba(230, 84, 79, 0.052)'; g.fillRect(-W * 0.08, -H * 0.08, W * 0.58, H * 1.16); g.restore();
        g.save(); g.globalAlpha *= ezOutExpo(cl(pR * 1.6));
        g.fillStyle = 'rgba(46, 155, 136, 0.058)'; g.fillRect(W * 0.50, -H * 0.08, W * 0.58, H * 1.16); g.restore();
        drawHandLine(g, W * 0.50, H * 0.12, W * 0.50, H * 0.88, pDiv, 'rgba(36, 48, 60, 0.32)', 4.2);
      } else {
        g.save(); g.globalAlpha *= ezOutExpo(cl(pL * 1.6));
        g.fillStyle = 'rgba(230, 84, 79, 0.052)'; g.fillRect(-W * 0.08, -H * 0.08, W * 1.16, H * 0.58); g.restore();
        g.save(); g.globalAlpha *= ezOutExpo(cl(pR * 1.6));
        g.fillStyle = 'rgba(46, 155, 136, 0.058)'; g.fillRect(-W * 0.08, H * 0.50, W * 1.16, H * 0.58); g.restore();
        drawHandLine(g, W * 0.12, H * 0.50, W * 0.88, H * 0.50, pDiv, 'rgba(36, 48, 60, 0.32)', 4.2);
      }

      const drawSide = (side, cx, topY, bw, bh, prog, isRight) => {
        if (prog <= 0) return;
        const badgeR = doc ? 30 : 34;
        const by = topY + badgeR + 6;
        if (isRight) drawCheck(g, cx, by, badgeR, cl((prog - 0.08) / 0.70), TEAL);
        else drawCrossBadge(g, cx, by, badgeR, cl((prog - 0.08) / 0.70));

        const bodyTop = by + badgeR + 18;
        const bodyH = (topY + bh) - bodyTop;
        if (side.visual && side.text) {
          drawToken(g, side.visual, cx, bodyTop + bodyH * 0.38, bw * 0.78, bodyH * 0.62, prog, t, imgs, 64, tokOpts);
          drawRichText(g, side.text, cx, bodyTop + bodyH * 0.84, doc ? 46 : 50, bw * 0.88, cl((prog - 0.16) / 0.84), 'center', 800, bodyH * 0.28, { kineticScale: true, heroRatio: 1.24 });
        } else if (side.visual) {
          drawToken(g, side.visual, cx, bodyTop + bodyH * 0.48, bw * 0.80, bodyH * 0.82, prog, t, imgs, 64, tokOpts);
        } else {
          const m = drawRichText(g, side.text || '', cx, bodyTop + bodyH * 0.44, doc ? 56 : 62, bw * 0.86, prog, 'center', 800, bodyH * 0.72, { kineticScale: true, heroRatio: 1.32 });
          if (m.width > 30) drawUnderline(g, cx, bodyTop + bodyH * 0.44 + m.height / 2 + 18, Math.min(m.width * 0.45, bw * 0.45), cl((prog - 0.4) / 0.6), isRight ? TEAL : RED);
        }
      };

      if (!doc) {
        drawSide(its.left, W * 0.25, H * 0.13, W * 0.42, H * 0.74, pL, false);
        drawSide(its.right, W * 0.75, H * 0.13, W * 0.42, H * 0.74, pR, true);
      } else {
        drawSide(its.left, W * 0.50, H * 0.09, W * 0.86, H * 0.38, pL, false);
        drawSide(its.right, W * 0.50, H * 0.53, W * 0.86, H * 0.38, pR, true);
      }
      return;
    }

    // 3) DANH SÁCH (Ghi chú vẽ tay trực tiếp lên giấy + nhảy từng ý khớp nhịp giọng đọc nhip_cau!)
    if (c.kieu === 'danh_sach') {
      const items = its.items || [], n = Math.max(1, items.length);
      const hasVis = !!its.visual;
      const flip = hasVis && !doc && (si % 2 === 1);
      const pV = cl((lt - 0.04) / 0.48);
      const pRail = cl((lt - 0.06) / 0.42);
      let listX, listY, listW, listH;
      if (hasVis && !doc) {
        const vx = flip ? W * 0.77 : W * 0.23;
        drawWashBlob(g, vx, H * 0.50, W * 0.19, H * 0.28, 'rgba(46, 155, 136, 0.10)');
        drawToken(g, its.visual, vx, H * 0.50, W * 0.32, H * 0.56, pV, t, imgs, 64, tokOpts);
        listX = flip ? W * 0.08 : W * 0.43; listY = H * 0.16; listW = W * 0.49; listH = H * 0.68;
        const railX = flip ? W * 0.59 : W * 0.405;
        drawHandLine(g, railX, H * 0.18, railX, H * 0.82, pRail, 'rgba(46, 155, 136, 0.35)', 4.0);
      } else if (hasVis && doc) {
        drawWashBlob(g, W * 0.50, H * 0.24, W * 0.30, H * 0.13, 'rgba(46, 155, 136, 0.10)');
        drawToken(g, its.visual, W * 0.50, H * 0.23, W * 0.54, H * 0.24, pV, t, imgs, 64, tokOpts);
        drawHandLine(g, W * 0.14, H * 0.38, W * 0.86, H * 0.38, pRail, 'rgba(46, 155, 136, 0.35)', 3.8);
        listX = W * 0.08; listY = H * 0.42; listW = W * 0.84; listH = H * 0.46;
      } else {
        listX = doc ? W * 0.08 : W * 0.16; listY = doc ? H * 0.20 : H * 0.16;
        listW = doc ? W * 0.84 : W * 0.68; listH = doc ? H * 0.60 : H * 0.68;
        drawHandLine(g, listX - 18, listY + 12, listX - 18, listY + listH - 12, pRail, 'rgba(46, 155, 136, 0.35)', 4.0);
      }

      const rowH = listH / n;
      const beats = c.beats || items.map((_, k) => span * (0.10 + k * (0.68 / n)));
      items.forEach((line, k) => {
        const at = beats[k] ?? (span * (0.10 + k * (0.68 / n)));
        const pi = cl((lt - at) / 0.42);
        if (pi <= 0) return;
        const ry = listY + rowH * (k + 0.5);
        const cr = doc ? 23 : 25;
        const chkX = listX + (doc ? 30 : 34);
        drawCheck(g, chkX, ry, cr, pi, TEAL);
        const textX = chkX + cr + (doc ? 24 : 28);
        const textMaxW = (listX + listW - 14) - textX;
        drawRichText(g, line, textX, ry, doc ? 45 : 50, textMaxW, pi, 'left', 750, rowH * 0.84, { kineticScale: true, heroRatio: 1.22 });
        if (k < n - 1) {
          drawHandLine(g, textX, ry + rowH * 0.48, listX + listW - 24, ry + rowH * 0.48, cl((pi - 0.3) / 0.7), 'rgba(36, 48, 60, 0.11)', 2.0);
        }
      });
      return;
    }

    // 4) QUY TRÌNH (Mũi tên vẽ tay 6fps + đồ vật draw-on lần lượt + camera lùi nhẹ mở toàn cảnh)
    if (c.kieu === 'quy_trinh') {
      const rows = its.rows || [];
      if (doc && rows.length === 1 && rows[0].length >= 2) {
        const row = rows[0], n = row.length;
        const ys = n === 2 ? [H * 0.31, H * 0.70] : [H * 0.20, H * 0.51, H * 0.82];
        row.forEach((tk, k) => {
          const at = 0.06 + k * (span * 0.30);
          if (k > 0) {
            const y1 = ys[k - 1] + H * (n === 2 ? 0.13 : 0.105);
            const y2 = ys[k] - H * (n === 2 ? 0.13 : 0.105);
            drawArrow(g, W * 0.5, y1, W * 0.5 + 14, (y1 + y2) / 2, W * 0.5, y2, cl((lt - (at - 0.22)) / 0.38), BLUE, 6.5);
          }
          const pb = cl((lt - at) / 0.46);
          if (pb > 0) drawToken(g, tk, W * 0.5, ys[k], W * 0.64, H * (n === 2 ? 0.24 : 0.20), pb, t, imgs, 54, tokOpts);
        });
        return;
      }
      rows.forEach((row, r) => {
        const base = 0.06 + r * (span / Math.max(1, rows.length));
        const rSpan = span / Math.max(1, rows.length);
        const ry = rows.length === 1 ? H * 0.50 : (r === 0 ? H * 0.30 : H * 0.72);
        const n = row.length;
        const stepGap = n <= 1 ? 0 : (rSpan * 0.56) / (n - 1);
        row.forEach((tk, k) => {
          const cx = n === 1 ? W * 0.5 : n === 2 ? (k === 0 ? W * 0.26 : W * 0.74) : W * (0.18 + k * 0.32);
          const at = base + k * stepGap;
          if (k > 0) {
            const px = n === 2 ? W * 0.40 : W * (0.18 + (k - 1) * 0.32) + W * 0.105;
            const qx = cx - (n === 2 ? W * 0.14 : W * 0.105);
            drawArrow(g, px, ry, (px + qx) / 2, ry - 14, qx, ry, cl((lt - (at - 0.24)) / 0.38), BLUE, doc ? 5.5 : 6.5);
          }
          const pb = cl((lt - at) / 0.46);
          if (pb > 0) drawToken(g, tk, cx, ry, W * (n === 2 ? 0.30 : 0.22), H * (rows.length === 2 ? 0.32 : 0.48), pb, t, imgs, doc ? 46 : 58, tokOpts);
        });
      });
      return;
    }

    // 5) TỎA TRÒN (Tâm màu nước nhẹ + các nhánh mũi tên vẽ tay 6fps tỏa cung khớp nhịp)
    if (c.kieu === 'toa_tron') {
      const p0 = cl((lt - 0.05) / 0.46);
      const cy = doc ? H * 0.65 : H * 0.64;
      drawWashBlob(g, W * 0.5, cy, doc ? W * 0.26 : W * 0.18, doc ? H * 0.14 : H * 0.22, 'rgba(232,179,57,0.12)');
      drawToken(g, its.center, W * 0.5, cy, doc ? W * 0.42 : W * 0.28, doc ? H * 0.22 : H * 0.38, p0, t, imgs, 64, tokOpts);
      const ar = its.around || [], n = ar.length;
      const beats = c.beats || ar.map((_, k) => span * (0.18 + k * (0.64 / Math.max(1, n))));
      ar.forEach((tk, k) => {
        const at = beats[k] ?? (span * (0.18 + k * (0.64 / Math.max(1, n))));
        const pb = cl((lt - at) / 0.44);
        if (pb <= 0) return;
        const u = n === 1 ? 0.5 : k / (n - 1);
        const ang = doc ? (-Math.PI * 0.84 + u * Math.PI * 0.68) : (-Math.PI * 0.90 + u * Math.PI * 0.80);
        const rx = doc ? W * 0.36 : W * 0.34, ry = doc ? H * 0.30 : H * 0.36;
        const tx = W * 0.5 + Math.cos(ang) * rx, ty = cy + Math.sin(ang) * ry;
        const r0x = W * 0.5 + Math.cos(ang) * (doc ? W * 0.19 : W * 0.14);
        const r0y = cy + Math.sin(ang) * (doc ? H * 0.11 : H * 0.16);
        const r1x = tx - Math.cos(ang) * (doc ? W * 0.12 : W * 0.09);
        const r1y = ty - Math.sin(ang) * (doc ? H * 0.08 : H * 0.12);
        drawArrow(g, r0x, r0y, (r0x + r1x) / 2, (r0y + r1y) / 2 - 14, r1x, r1y, cl((lt - (at - 0.18)) / 0.34), 'rgba(76, 114, 196, 0.65)', 4.5);
        drawToken(g, tk, tx, ty, doc ? W * 0.24 : W * 0.19, doc ? H * 0.13 : H * 0.24, pb, t, imgs, 44, tokOpts);
      });
      return;
    }

    // --- các alias bố cục cũ ---
    if (c.kieu === 'vong_cung') {
      const p0 = cl((lt - 0.05) / 0.48);
      const pA = cl((lt - span * 0.24) / Math.min(0.5, span * 0.30));
      const pT = cl((lt - span * 0.50) / Math.min(0.5, span * 0.30));
      const bx = W * 0.5, by = doc ? H * 0.60 : H * 0.62, ty = doc ? H * 0.27 : H * 0.22;
      drawToken(g, its.base, bx, by, doc ? W * 0.56 : W * 0.32, doc ? H * 0.26 : H * 0.42, p0, t, imgs, 64, tokOpts);
      const dx = doc ? W * 0.26 : W * 0.15, spanX = doc ? W * 0.42 : W * 0.29, tipGap = doc ? 220 : 270;
      drawArrow(g, bx - dx, by + 10, bx - spanX, (by + ty) * 0.46, bx - tipGap, ty + 14, pA, BLUE, doc ? 5.5 : 6.5);
      drawArrow(g, bx + dx, by + 10, bx + spanX, (by + ty) * 0.46, bx + tipGap, ty + 14, pA, BLUE, doc ? 5.5 : 6.5);
      if (pT > 0) drawToken(g, its.top, bx, ty, W * 0.56, H * 0.18, pT, t, imgs, doc ? 76 : 94, tokOpts);
      return;
    }

    if (c.kieu === 're_nhanh') {
      const p0 = cl((lt - 0.05) / 0.48);
      const bs = its.branches || [];
      if (!doc) {
        drawToken(g, its.root, W * 0.23, H * 0.50, W * 0.30, H * 0.54, p0, t, imgs, 64, tokOpts);
        bs.forEach((tk, k) => {
          const at = span * (0.24 + k * (0.60 / Math.max(1, bs.length)));
          const y = bs.length === 1 ? H * 0.50 : bs.length === 2 ? (k === 0 ? H * 0.28 : H * 0.72) : H * (0.22 + k * 0.28);
          const pa = cl((lt - at) / 0.36), pb = cl((lt - at - 0.22) / 0.46);
          drawArrow(g, W * 0.39, H * 0.50 + (y - H * 0.5) * 0.3, W * 0.53, y + (k === 0 ? -45 : 45), W * 0.65, y, pa, BLUE, 6);
          if (pb > 0) drawToken(g, tk, W * 0.80, y, W * 0.28, H * 0.34, pb, t, imgs, 54, tokOpts);
        });
      } else {
        drawToken(g, its.root, W * 0.5, H * 0.24, W * 0.56, H * 0.24, p0, t, imgs, 64, tokOpts);
        bs.forEach((tk, k) => {
          const at = span * (0.24 + k * (0.60 / Math.max(1, bs.length)));
          const x = bs.length === 1 ? W * 0.5 : (k === 0 ? W * 0.28 : W * 0.72);
          const pa = cl((lt - at) / 0.36), pb = cl((lt - at - 0.22) / 0.46);
          drawArrow(g, W * 0.5 + (x - W * 0.5) * 0.28, H * 0.37, x, H * 0.48, x, H * 0.55, pa, BLUE, 5.5);
          if (pb > 0) drawToken(g, tk, x, H * 0.68, W * 0.40, H * 0.24, pb, t, imgs, 48, tokOpts);
        });
      }
      return;
    }

    if (c.kieu === 'hang_ngang') {
      const ls = its.list || [], n = ls.length;
      ls.forEach((tk, k) => {
        const at = 0.06 + k * (span / Math.max(1, n));
        const pb = cl((lt - at) / (tk.loai === 'chu' ? 0.50 : 0.46));
        if (pb <= 0) return;
        if (!doc || n <= 2) {
          const x = n === 1 ? W * 0.5 : n === 2 ? (k === 0 ? W * 0.29 : W * 0.71) : W * (0.20 + k * 0.30);
          drawToken(g, tk, x, H * 0.50, W * (0.78 / n), H * 0.54, pb, t, imgs, doc ? 50 : 60, tokOpts);
        } else {
          const y = H * (0.22 + k * (0.56 / (n - 1)));
          drawToken(g, tk, W * 0.5, y, W * 0.74, H * 0.22, pb, t, imgs, 52, tokOpts);
        }
      });
      return;
    }

    // 6) ĐƠN THÔNG MINH 3 CHẾ ĐỘ (Kinetic tương phản cỡ + 3 góc biên tập bất đối xứng luân phiên)
    const ls = its.list || [];
    const p0 = cl((lt - 0.04) / 0.48);
    const p1 = cl((lt - span * 0.26) / cl(span * 0.40, 0.55, 1.5));
    const donTextOpts = { kineticScale: true, heroRatio: doc ? 1.40 : 1.54, wordPhysics: true };

    if (ls.length === 2 && isShortStat(ls[0]) && ls[1].loai === 'chu') {
      // Chế độ C: Con số lớn nảy mạnh + vòng khoanh bút đỏ vẽ tay + câu chốt tương phản cỡ
      const statY = doc ? H * 0.40 : H * 0.41;
      drawWashBlob(g, W / 2, statY, doc ? W * 0.32 : W * 0.22, doc ? H * 0.14 : H * 0.22, 'rgba(230, 84, 79, 0.11)');
      const m = drawRichText(g, ls[0].text, W / 2, statY, doc ? 152 : 186, W * 0.78, cl(p0 * 1.25), 'center', 900, H * 0.32, { baseColor: RED });
      drawHandCircle(g, W / 2, statY, Math.max(m.width * 0.74, 135), Math.max(m.height * 0.64, 106), cl((lt - 0.22) / 0.48), RED, 6.5);
      drawSparkles(g, W / 2, statY, Math.max(m.width * 0.84, 162), Math.max(m.height * 0.74, 126), cl((lt - 0.56) / 0.34), GOLD);
      if (p1 > 0) drawRichText(g, ls[1].text, W / 2, doc ? H * 0.63 : H * 0.69, doc ? 56 : 64, W * 0.80, p1, 'center', 800, H * 0.25, donTextOpts);
    } else if (ls.length >= 2) {
      // Chế độ B: 3 bố cục biên tập luân phiên (0: trái hình-phải chữ, 1: trái chữ-phải hình, 2: chéo góc trên-trái / dưới-phải)
      const mode = !doc && ls[0].loai !== 'chu' && ls[1].loai === 'chu' ? (si % 3) : 0;
      if (!doc) {
        if (mode === 1) {
          drawWashBlob(g, W * 0.72, H * 0.50, W * 0.20, H * 0.30, 'rgba(232,179,57,0.12)');
          drawToken(g, ls[0], W * 0.72, H * 0.50, W * 0.36, H * 0.62, p0, t, imgs, 84, tokOpts);
          if (p1 > 0) {
            const m = drawRichText(g, ls[1].text, W * 0.49, H * 0.50, 74, W * 0.41, p1, 'right', 800, H * 0.62, donTextOpts);
            if (m.width > 40) drawUnderline(g, W * 0.49 - m.width * 0.32, H * 0.50 + m.height / 2 + 24, Math.min(m.width * 0.55, W * 0.24), cl((p1 - 0.62) / 0.38), TEAL);
          }
        } else if (mode === 2) {
          // phá căn giữa kiểu tạp chí: chữ dồn góc trên-trái có đường kẻ biên, đồ vật cân bằng ở góc dưới-phải
          drawWashBlob(g, W * 0.73, H * 0.62, W * 0.19, H * 0.27, 'rgba(76,114,196,0.10)');
          drawHandLine(g, W * 0.095, H * 0.18, W * 0.095, H * 0.58, cl((lt - 0.04) / 0.42), RED, 5.2);
          if (p1 > 0) {
            const m = drawRichText(g, ls[1].text, W * 0.12, H * 0.38, 76, W * 0.46, p1, 'left', 850, H * 0.48, donTextOpts);
            if (m.width > 40) drawUnderline(g, W * 0.12 + Math.min(m.width * 0.30, W * 0.18), H * 0.38 + m.height / 2 + 22, Math.min(m.width * 0.50, W * 0.24), cl((p1 - 0.62) / 0.38), RED);
          }
          drawToken(g, ls[0], W * 0.73, H * 0.62, W * 0.34, H * 0.54, p0, t, imgs, 84, tokOpts);
        } else {
          const rIsText = ls[1].loai === 'chu';
          drawWashBlob(g, W * 0.28, H * 0.50, W * 0.20, H * 0.30, 'rgba(46,155,136,0.11)');
          drawToken(g, ls[0], W * 0.28, H * 0.50, W * 0.36, H * 0.62, p0, t, imgs, 84, tokOpts);
          if (p1 > 0) {
            if (rIsText) {
              const m = drawRichText(g, ls[1].text, W * 0.51, H * 0.50, 74, W * 0.42, p1, 'left', 800, H * 0.62, donTextOpts);
              if (m.width > 40) drawUnderline(g, W * 0.51 + m.width * 0.30, H * 0.50 + m.height / 2 + 24, Math.min(m.width * 0.55, W * 0.24), cl((p1 - 0.62) / 0.38), RED);
            } else {
              drawToken(g, ls[1], W * 0.72, H * 0.50, W * 0.36, H * 0.62, p1, t, imgs, 84, tokOpts);
            }
          }
        }
      } else {
        drawWashBlob(g, W * 0.50, H * 0.34, W * 0.34, H * 0.16, 'rgba(232,179,57,0.12)');
        drawToken(g, ls[0], W * 0.50, H * 0.34, W * 0.72, H * 0.34, p0, t, imgs, 72, tokOpts);
        if (p1 > 0) {
          if (ls[1].loai === 'chu') {
            const docAlign = si % 3 === 1 ? 'left' : 'center';
            const dx = docAlign === 'left' ? W * 0.10 : W * 0.50;
            drawRichText(g, ls[1].text, dx, H * 0.68, 66, W * 0.80, p1, docAlign, 800, H * 0.30, donTextOpts);
          } else {
            drawToken(g, ls[1], W * 0.50, H * 0.68, W * 0.84, H * 0.30, p1, t, imgs, 76, tokOpts);
          }
        }
      }
    } else if (ls[0]) {
      drawWashBlob(g, W * 0.50, H * 0.50, doc ? W * 0.36 : W * 0.24, doc ? H * 0.22 : H * 0.32, si % 2 === 0 ? 'rgba(232,179,57,0.13)' : 'rgba(76,114,196,0.10)');
      drawToken(g, ls[0], W * 0.50, H * 0.50, doc ? W * 0.68 : W * 0.48, doc ? H * 0.48 : H * 0.64, p0, t, imgs, doc ? 74 : 88, ls[0].loai === 'chu' ? donTextOpts : tokOpts);
      if (ls[0].loai === 'anh' && !its.fx) {
        drawSparkles(g, W * 0.50, H * 0.50, doc ? W * 0.32 : W * 0.22, doc ? H * 0.22 : H * 0.29, cl((lt - 0.42) / 0.38), GOLD);
      }
    }

    if (its.fx === 'dau_x') {
      const px = cl((lt - span * 0.44) / 0.36);
      if (px > 0) drawRedX(g, W * 0.5, H * 0.5, Math.min(W, H) * 0.28, px);
    } else if (its.fx === 'tang_truong') {
      const pg = cl((lt - span * 0.42) / 0.42);
      if (pg > 0) drawGreenUp(g, W, H, pg);
    }
  } finally {
    g.restore();
    // LỚP 3 — Tiền cảnh Parallax 1.38× (hạt bụi giấy tinh tế + nhãn biên xoay dọc)
    drawForegroundLayer(g, c, t, W, H, camDx, camDy);
  }
}

function stripTtsTags(s) {
  return String(s || '')
    .replace(/<\/?en>/gi, '')
    .replace(/\[(?:cười|cuoi|chuckle|thở dài|tho dai|sigh|hắng giọng|hang giong|clear throat)\]|<\|emotion_\d+\|>/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------------- phụ đề tùy chọn (tắt mặc định) ----------------
function drawSub(g, tl, t, W, H) {
  const q = tl.noi.find(n => t >= n.t - 0.05 && t < n.t + n.d + 0.25);
  const cleanLoi = q ? stripTtsTags(q.loi) : '';
  if (!cleanLoi) return;
  const words = cleanLoi.split(/\s+/), chunks = [];
  for (let i = 0; i < words.length; i += 7) chunks.push(words.slice(i, i + 7));
  const u = cl((t - q.t) / Math.max(0.2, q.d));
  const ci = Math.min(chunks.length - 1, Math.floor(u * chunks.length));
  const line = chunks[ci].join(' ');
  const sz = W > H ? 38 : 42;
  g.save(); g.font = `700 ${sz}px ${F_BOLD}`;
  const tw = Math.min(W * 0.86, g.measureText(line).width + 52), th = sz + 28;
  const x = (W - tw) / 2, y = H - (W > H ? 92 : 200);
  g.fillStyle = 'rgba(36, 48, 60, 0.88)'; g.beginPath(); g.roundRect(x, y, tw, th, 16); g.fill();
  g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(line, W / 2, y + th / 2 + 1, W * 0.82);
  g.restore();
}

// ---------------- vẽ khung hình hoàn chỉnh: Chuyển cảnh liên kết 100% sáng ấm (Match-Morph / Quét giấy / Whip-Pan / Zoom) ----------------
function draw(ctx, tl, t, opts = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  _g = ctx; _boil = Math.floor(t * 6); _seed = (_boil * 2654435761 + 17) >>> 0;
  _style = normStyle(opts.phong_cach || (tl && tl.kb && tl.kb.phong_cach) || 'vox');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!tl || !tl.canh.length) {
    ctx.drawImage(getPaper(W, H), -BG_BLEED, -BG_BLEED);
    return;
  }

  let idx = tl.canh.length - 1;
  for (let i = 0; i < tl.canh.length; i++) if (t < tl.canh[i].t1) { idx = i; break; }
  const c = tl.canh[idx];
  const TRANS = 0.36;
  const into = t - c.t0, left = c.t1 - t;

  if (idx > 0 && into < TRANS) {
    const prev = tl.canh[idx - 1];
    const u = ezOutExpo(into / TRANS);
    const uMorph = ezInOutCubic(into / TRANS);

    // A) Nếu 2 cảnh kề nhau dùng chung 1 đồ vật -> Giữ vật mỏ neo (Anchor Match-Morph)!
    const a1 = getSceneAnchor(prev, W, H);
    const a2 = getSceneAnchor(c, W, H);
    if (a1 && a2 && a1.id === a2.id) {
      drawBackdropLayer(ctx, c, W, H, (1 - u) * 32, 0, u * 0.2);
      ctx.save(); ctx.globalAlpha = 1 - u; ctx.translate(-38 * u, 0);
      renderScene(ctx, prev, prev.t1 - 0.02, W, H, opts.imgs, { skipBackdrop: true, skipId: a1.id });
      ctx.restore();
      ctx.save(); ctx.globalAlpha = u; ctx.translate(38 * (1 - u), 0);
      renderScene(ctx, c, t, W, H, opts.imgs, { skipBackdrop: true, skipId: a2.id });
      ctx.restore();
      const mx = a1.cx + (a2.cx - a1.cx) * uMorph;
      const my = a1.cy + (a2.cy - a1.cy) * uMorph;
      const mw = a1.bw + (a2.bw - a1.bw) * uMorph;
      const mh = a1.bh + (a2.bh - a1.bh) * uMorph;
      drawToken(ctx, a2.tk, mx, my, mw, mh, 1, t, opts.imgs, 64);
    } else if (c.kieu === 'tranh' || c.kieu === 'gach_sua' || c.kieu === 'chuong' || c.kieu === 'bao_chi') {
      // B) Quét lật trang giấy ấm kèm dải highlight vàng/san hô (cho cảnh tranh, gạch sửa, mở chương & báo chí)
      renderScene(ctx, prev, prev.t1 - 0.02, W, H, opts.imgs);
      const slant = W * 0.09;
      const edgeX = -slant + (W + slant * 2) * u;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-slant, 0);
      ctx.lineTo(edgeX + slant * 0.5, 0);
      ctx.lineTo(edgeX - slant * 0.5, H);
      ctx.lineTo(-slant, H);
      ctx.closePath();
      ctx.clip();
      renderScene(ctx, c, t, W, H, opts.imgs);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = (c.kieu === 'gach_sua' || c.kieu === 'chuong') ? RED : GOLD;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(edgeX + slant * 0.5, -10);
      ctx.lineTo(edgeX - slant * 0.5, H + 10);
      ctx.stroke();
      ctx.restore();
    } else {
      // C) Luân phiên 3 kiểu chuyển cảnh có lực trên 1 tờ giấy liền: Whip-Pan Ngang, Whip-Pan Dọc, Zoom-Through
      const mode = idx % 3;
      const panShift = (1 - u) * (mode === 0 ? 54 : 0);
      const panShiftY = (1 - u) * (mode === 1 ? 42 : 0);
      drawBackdropLayer(ctx, c, W, H, panShift, panShiftY, u * 0.15);

      if (mode === 0) {
        const dist = (W > H ? W * 0.22 : W * 0.30) * (idx % 2 === 0 ? 1 : -1);
        ctx.save(); ctx.globalAlpha = cl(1 - u * 1.15); ctx.translate(-dist * u, 0);
        renderScene(ctx, prev, prev.t1 - 0.02, W, H, opts.imgs, { skipBackdrop: true });
        ctx.restore();
        ctx.save(); ctx.globalAlpha = cl(u * 1.25); ctx.translate(dist * (1 - u), 0);
        renderScene(ctx, c, t, W, H, opts.imgs, { skipBackdrop: true });
        ctx.restore();
      } else if (mode === 1) {
        const distY = H * 0.18;
        ctx.save(); ctx.globalAlpha = cl(1 - u * 1.15); ctx.translate(0, -distY * u);
        renderScene(ctx, prev, prev.t1 - 0.02, W, H, opts.imgs, { skipBackdrop: true });
        ctx.restore();
        ctx.save(); ctx.globalAlpha = cl(u * 1.25); ctx.translate(0, distY * (1 - u));
        renderScene(ctx, c, t, W, H, opts.imgs, { skipBackdrop: true });
        ctx.restore();
      } else {
        ctx.save(); ctx.globalAlpha = cl(1 - u * 1.2);
        const s1 = 1 + 0.11 * u;
        ctx.translate(W * 0.5, H * 0.5); ctx.scale(s1, s1); ctx.translate(-W * 0.5, -H * 0.5);
        renderScene(ctx, prev, prev.t1 - 0.02, W, H, opts.imgs, { skipBackdrop: true });
        ctx.restore();
        ctx.save(); ctx.globalAlpha = cl(u * 1.25);
        const s2 = 0.90 + 0.10 * u;
        ctx.translate(W * 0.5, H * 0.5); ctx.scale(s2, s2); ctx.translate(-W * 0.5, -H * 0.5);
        renderScene(ctx, c, t, W, H, opts.imgs, { skipBackdrop: true });
        ctx.restore();
      }
    }
  } else {
    ctx.save();
    if (idx === tl.canh.length - 1 && left < 0.2) ctx.globalAlpha = cl(left / 0.2, 0.25, 1);
    renderScene(ctx, c, t, W, H, opts.imgs);
    ctx.restore();
  }
  if (opts.phude ?? tl.kb.phude) drawSub(ctx, tl, t, W, H);
}

// ---------------- ảnh bìa sáng rõ (YouTube 16:9 / Shorts 9:16) ----------------
function findHeroObject(tl, imgs) {
  const hasImg = id => imgs && imgs[id] && (imgs[id].naturalWidth || imgs[id].width);
  if (tl && tl.canh) {
    const picks = [];
    for (const c of tl.canh) {
      const it = c.items || {};
      if (c.kieu === 'tranh' && it.art && it.art.loai === 'anh') picks.push(it.art.id);
      else if (c.kieu === 'trich_dan' && it.portrait && it.portrait.loai === 'anh') picks.push(it.portrait.id);
      else if (c.kieu === 'bang_ghim' && it.cards && it.cards[0] && it.cards[0].visual && it.cards[0].visual.loai === 'anh') picks.push(it.cards[0].visual.id);
      else if (c.kieu === 'toa_tron' && it.center && it.center.loai === 'anh') picks.push(it.center.id);
      else if (c.kieu === 'don' && it.fx !== 'dau_x' && it.list && it.list[0] && it.list[0].loai === 'anh') picks.push(it.list[0].id);
      else if (c.kieu === 'hanh_trinh' && it.stops && it.stops.length) {
        const last = it.stops[it.stops.length - 1];
        if (last && last.visual && last.visual.loai === 'anh') picks.push(last.visual.id);
      } else if (c.kieu === 'truyen_tranh' && it.panels && it.panels[0] && it.panels[0].visual) picks.push(it.panels[0].visual.id);
      else if (c.kieu === 'quy_trinh' && it.rows && it.rows[0]) {
        const last = it.rows[0][it.rows[0].length - 1];
        if (last && last.loai === 'anh') picks.push(last.id);
      } else if (c.kieu === 'so_sanh' && it.right && it.right.visual && it.right.visual.loai === 'anh') picks.push(it.right.visual.id);
      else if (c.kieu === 'danh_sach' && it.visual && it.visual.loai === 'anh') picks.push(it.visual.id);
    }
    for (const id of picks) if (hasImg(id)) return { loai: 'anh', id, mode: 'auto' };
  }
  if (tl && tl.kb && tl.kb.anh) {
    for (const id of Object.keys(tl.kb.anh)) if (hasImg(id)) return { loai: 'anh', id, mode: 'auto' };
  }
  for (const id of OBJECTS) if (hasImg(id)) return { loai: 'anh', id, mode: 'auto' };
  return null;
}

function bia(ctx, tl, opts = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  _g = ctx; _boil = 1; _seed = 77;
  _style = normStyle(opts.phong_cach || (tl && tl.kb && tl.kb.phong_cach) || 'vox');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(getPaper(W, H), -BG_BLEED, -BG_BLEED);
  const doc = H > W;
  const title = (tl && tl.kb && tl.kb.ten) || 'Sổ Tay Vẽ Tay';
  const hero = findHeroObject(tl, opts.imgs);
  const isHeroScene = !!(hero && ((tl && tl.kb && tl.kb.anhTranh && tl.kb.anhTranh[hero.id]) || isFullSceneId(hero.id)));

  const styledTitle = /\*|==/.test(title) ? title : title.replace(/^(\S+(?:\s+\S+)?)/, '*$1*');
  if (isHeroScene && opts.imgs && opts.imgs[hero.id]) {
    if (_style === 'vox' || _style === 'chan_that') {
      drawFullSceneArt(ctx, opts.imgs[hero.id], W * 0.50, doc ? H * 0.38 : H * 0.44, doc ? W * 0.88 : W * 0.80, doc ? H * 0.48 : H * 0.68, 1, 0.5, 1, 77);
      const cy = doc ? H * 0.77 : H * 0.78;
      const bw = doc ? W * 0.88 : W * 0.82, bh = doc ? H * 0.22 : H * 0.23;
      const hr = title.length > 26 ? 1.20 : 1.32;
      ctx.save();
      ctx.translate(W * 0.50, cy);
      if (_style === 'vox') ctx.rotate(-0.01);
      ctx.save();
      ctx.shadowColor = 'rgba(36, 48, 60, 0.24)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
      ctx.fillStyle = '#FFFDF8';
      if (_style === 'vox') { traceTornRect(ctx, -bw / 2, -bh / 2, bw, bh, 771, 2.4, 24); ctx.fill(); }
      else { ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 14); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = RED;
      ctx.fillRect(-bw / 2 + 8, -bh / 2 + 16, 10, bh - 32);
      drawRichText(ctx, styledTitle, 10, 2, doc ? 64 : 74, bw - 68, 1, 'center', 900, bh - 28, { kineticScale: true, heroRatio: hr, wordPhysics: false });
      ctx.restore();
      return;
    }
    drawFullSceneArt(ctx, opts.imgs[hero.id], W * 0.50, doc ? H * 0.42 : H * 0.50, W * 0.96, doc ? H * 0.56 : H * 0.94, 1, 0.5, 1, 77);
    const cy = doc ? H * 0.77 : H * 0.72;
    ctx.save();
    const cld = ctx.createRadialGradient(W * 0.5, cy, 40, W * 0.5, cy, W * 0.46);
    cld.addColorStop(0, 'rgba(251, 248, 240, 0.94)'); cld.addColorStop(0.7, 'rgba(251, 248, 240, 0.80)'); cld.addColorStop(1, 'rgba(251, 248, 240, 0)');
    ctx.fillStyle = cld; ctx.beginPath(); ctx.ellipse(W * 0.5, cy, W * 0.46, H * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const m = drawRichText(ctx, styledTitle, W * 0.50, cy, doc ? 76 : 92, W * 0.82, 1, 'center', 900, H * 0.30, { kineticScale: true, heroRatio: 1.38, wordPhysics: false });
    drawUnderline(ctx, W * 0.50, cy + m.height / 2 + 24, Math.min(m.width * 0.55, W * 0.40), 1, RED);
    return;
  }

  if (!doc) {
    if (hero) {
      drawWashBlob(ctx, W * 0.25, H * 0.52, W * 0.21, H * 0.34, 'rgba(232, 179, 57, 0.16)');
      drawToken(ctx, hero, W * 0.25, H * 0.52, W * 0.34, H * 0.62, 1, 0.5, opts.imgs);
      drawSparkles(ctx, W * 0.25, H * 0.52, W * 0.18, H * 0.30, 1, GOLD);
      drawHandLine(ctx, W * 0.44, H * 0.18, W * 0.44, H * 0.82, 1, 'rgba(36, 48, 60, 0.22)', 3.6);
      const m = drawRichText(ctx, styledTitle, W * 0.48, H * 0.49, 86, W * 0.46, 1, 'left', 900, H * 0.62, { kineticScale: true, heroRatio: 1.38, wordPhysics: false });
      drawUnderline(ctx, W * 0.48 + Math.min(m.width, W * 0.34) * 0.45, H * 0.49 + m.height / 2 + 26, Math.min(m.width * 0.7, W * 0.32), 1, RED);
    } else {
      const m = drawRichText(ctx, styledTitle, W * 0.50, H * 0.49, 96, W * 0.80, 1, 'center', 900, H * 0.56, { kineticScale: true, heroRatio: 1.42, wordPhysics: false });
      drawUnderline(ctx, W * 0.50, H * 0.49 + m.height / 2 + 26, Math.min(m.width * 0.55, W * 0.36), 1, RED);
    }
  } else {
    const m = drawRichText(ctx, styledTitle, W * 0.50, hero ? H * 0.26 : H * 0.48, 78, W * 0.84, 1, 'center', 900, H * 0.30, { kineticScale: true, heroRatio: 1.34, wordPhysics: false });
    drawUnderline(ctx, W * 0.50, (hero ? H * 0.26 : H * 0.48) + m.height / 2 + 24, Math.min(m.width * 0.55, W * 0.44), 1, RED);
    if (hero) {
      drawWashBlob(ctx, W * 0.50, H * 0.65, W * 0.36, H * 0.20, 'rgba(232, 179, 57, 0.16)');
      drawToken(ctx, hero, W * 0.50, H * 0.65, W * 0.66, H * 0.36, 1, 0.5, opts.imgs);
      drawSparkles(ctx, W * 0.50, H * 0.65, W * 0.32, H * 0.18, 1, GOLD);
    }
  }
}

// ---------------- tự ghép bài đăng & SEO khi AI chưa viết kèm ----------------
function baiDang(kb, khungOverride) {
  const D = (kb && kb.dang) || {};
  const ten = (kb && kb.ten) || 'Sổ Tay Vẽ Tay';
  const canh = (kb && kb.canh) || [];
  const lois = canh.map(c => stripTtsTags(c.loi)).filter(Boolean);
  const fullText = khongDau(ten + ' ' + lois.join(' '));
  const khung = khungOverride || (kb && kb.khung) || 'ngang';
  const isDoc = khung === 'doc';

  const hook = lois[0] || ten;
  const sub = lois[1] || '';
  const twistScene = canh.find(c => c.kieu === 'gach_sua' && c.loi);
  const midQuote = (twistScene && stripTtsTags(twistScene.loi)) || lois[Math.floor(lois.length * 0.5)] || '';

  const tags = ['#sotayvetay', '#phattrienbanthan', '#tuduy'];
  if (/hoc|sach|kien thuc|tri tue|thong minh|iq/.test(fullText)) tags.push('#hoctap', '#kienthuc');
  if (/thoi quen|ky luat|tri hoan|tap trung|thoi gian/.test(fullText)) tags.push('#thoiquen', '#kyluat');
  if (/tien|tai chinh|dau tu|giau|ngheo/.test(fullText)) tags.push('#taichinh', '#tuduytaichinh');
  if (/cong viec|su nghiep|thanh cong|muc tieu|uoc mo|tuong lai/.test(fullText)) tags.push('#thanhcong', '#dongluc');
  if (/tam ly|cam xuc|ap luc|lo au|sai lam|that bai/.test(fullText)) tags.push('#tamlyhoc', '#baihoccuocsong');
  if (tags.length < 5) tags.push('#baihoccuocsong', '#kynangsong');
  const uniqTags = [...new Set(tags)].slice(0, 6);
  const ytTags = isDoc ? [...uniqTags.slice(0, 5), '#shorts'] : uniqTags;

  const hoi = /hoc|sai lam|ngoc/.test(fullText)
    ? 'Bạn đã từng ngại hỏi vì sợ người khác nghĩ mình kém chưa? Kể cho mình nghe ở bình luận nhé!'
    : /tri hoan|hoan hao|thoi quen|ky luat/.test(fullText)
      ? 'Thói quen nhỏ nào từng giúp bạn thay đổi rõ rệt nhất? Chia sẻ bên dưới nhé!'
      : /tuong lai|muc tieu|uoc mo|20 nam/.test(fullText)
        ? 'Điều gì bạn từng chắc chắn 100% trước đây, nhưng giờ lại nghĩ hoàn toàn khác?'
        : 'Bạn tâm đắc nhất ý nào trong video này? Để lại góc nhìn của bạn ở phần bình luận nhé!';

  const ytTitle = ten.length <= 68 ? ten : (ten.slice(0, 65).replace(/\s+\S*$/, '') + '...');
  const ytDef = `TIÊU ĐỀ: ${ytTitle}\n\n${hook}${sub ? ' ' + sub : ''}\n\n${midQuote && midQuote !== hook && midQuote !== sub ? midQuote + '\n\n' : ''}Video tóm gọn góc nhìn trực quan theo phong cách Sổ tay vẽ tay để bạn dễ nhớ và áp dụng ngay hôm nay.\n\n${hoi}\nĐăng ký kênh để xem thêm nhiều bài học tư duy ngắn gọn, dễ hiểu.\n\n${ytTags.join(' ')}`;

  const ttCore = `${ten} — ${midQuote && midQuote.length < 95 ? midQuote : hook}`;
  const ttTrim = ttCore.length > 135 ? ttCore.slice(0, 132).replace(/\s+\S*$/, '') + '...' : ttCore;
  const ttDef = `${ttTrim}\n\n${uniqTags.slice(0, 5).join(' ')}`;

  const fbDef = `${ten.toUpperCase()}\n\n${hook}\n${sub ? '\n' + sub + '\n' : ''}\n${midQuote && midQuote !== hook && midQuote !== sub ? '“' + midQuote + '”\n\n' : ''}Xem hết video ngắn này để thấy bức tranh trọn vẹn hơn nhé.\n\n${hoi}\n\n${uniqTags.join(' ')}`.replace(/\n{3,}/g, '\n\n');

  return {
    yt: D.yt || ytDef,
    tt: D.tt || ttDef,
    fb: D.fb || fbDef,
    ghim: D.ghim || hoi,
    bia: D.bia || '',
    tuAI: !!(D.yt || D.tt || D.fb),
  };
}

const tuDien = () => ({
  do_vat: [...OBJECTS],
  meta: OBJECT_META,
  nhom: OBJECT_GROUPS,
  nhan_vi: OBJECT_VI,
  mo_ta: { ...OBJECT_DESCS },
  bo_cuc: [
    'tranh', 'tranh chia đôi', 'tranh cận cảnh', 'tranh xếp chồng',
    'chương', 'báo chí', 'bảng ghim', 'trích dẫn', 'dòng thời gian', 'bộ đếm',
    'lồng chữ', 'gạch sửa', 'đường cong', 'cân nghiêng', 'tầng ẩn', 'hành trình', 'truyện tranh', 'tỉ lệ',
    'tiêu đề', 'đơn', 'so sánh', 'danh sách',
  ],
  nguoi: [],
  icon: [...OBJECTS],
});

window.GC = {
  parse, build, draw, bia, baiDang, loiCua, tuDien, isFullSceneId,
  OBJECTS, OBJECT_DESCS, OBJECT_META, OBJECT_VI, OBJECT_GROUPS,
  matteWhiteCanvas, cropAlphaCanvas,
  POSES: new Set(),
  ICONS: OBJECTS,
};
})();
