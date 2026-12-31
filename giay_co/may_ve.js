// Máy vẽ Sổ tay vẽ tay (Modern Bright Sketchbook): nền giấy sáng ấm #FBF8F0, đồ vật vẽ tay có màu trong suốt,
// 6 bố cục chuẩn (tieu_de, don, so_sanh, quy_trinh, toa_tron, danh_sach), từ khóa nhấn san hô *...* & highlight vàng ==...==.
// Chạy giống hệt nhau trên trình duyệt (xem thử trực tiếp) và Playwright (dựng MP4 ngang 16:9 / dọc 9:16).
(() => {
const PAPER = '#FBF8F0';
const CARD = '#FFFFFF';
const CARD_LINE = '#E4DDD0';
const INK = '#24303C';
const MUTED = '#64748B';
const RED = '#E6544F';       // san hô (từ khóa *...*, dấu X, cột Sai)
const TEAL = '#2E9B88';      // ngọc lam (tích đúng, tăng trưởng, cột Đúng)
const GOLD = '#E8B339';      // vàng nắng (dùng làm nền highlight, KHÔNG dùng chữ nhỏ)
const HL_WASH = 'rgba(248, 212, 92, 0.46)';
const BLUE = '#4C72C4';      // xanh dương phụ trợ
// Bảng màu Đảo cực (nền bảng than chì ấm có vân giấy mờ, chỉ bật khi kịch bản ghi rõ "--- CẢNH: đảo cực")
const DARK_BG = '#1A2029';
const DARK_INK = '#FBF8F0';
const DARK_MUTED = '#94A3B8';
const DARK_RED = '#FF6B66';
const DARK_TEAL = '#3FD0B5';
const DARK_GOLD = '#F6C64E';
const DARK_HL = 'rgba(246, 198, 78, 0.30)';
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
const isDarkScene = c => !!(c && c.kieu === 'dao_cuc');
const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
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

// ---------------- nền giấy mỹ thuật & bảng than chì đảo cực (dư lề 90px cho Parallax 3 lớp) ----------------
const BG_CACHE = new Map();
const BG_BLEED = 90;
let PAPER_TILE = null;
let DARK_TILE = null;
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

function getDarkPaperTile() {
  if (DARK_TILE) return DARK_TILE;
  const sz = 256, tc = document.createElement('canvas'); tc.width = sz; tc.height = sz;
  const tg = tc.getContext('2d'), id = tg.createImageData(sz, sz), d = id.data;
  const R = srng(4409);
  const coarse = new Float32Array(64 * 64);
  for (let i = 0; i < coarse.length; i++) coarse[i] = (R() - 0.5) * 10;
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const cx = (x >> 2) & 63, cy = (y >> 2) & 63;
      const v = coarse[cy * 64 + cx] * 0.55 + (R() - 0.5) * 9 + Math.sin(x * 0.24 + y * 0.07) * 1.2;
      const o = (y * sz + x) << 2;
      d[o] = cl(26 + v, 14, 48);
      d[o + 1] = cl(32 + v, 18, 56);
      d[o + 2] = cl(41 + v * 1.05, 24, 68);
      d[o + 3] = 255;
    }
  }
  tg.putImageData(id, 0, 0);
  for (let i = 0; i < 55; i++) {
    const x = R() * sz, y = R() * sz, len = 6 + R() * 16, ang = R() * Math.PI * 2;
    tg.strokeStyle = `rgba(251,248,240,${0.025 + R() * 0.03})`; tg.lineWidth = 0.7;
    tg.beginPath(); tg.moveTo(x, y); tg.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); tg.stroke();
  }
  DARK_TILE = tc;
  return tc;
}

function getPaper(W, H, dark = false) {
  const bw = W + BG_BLEED * 2, bh = H + BG_BLEED * 2;
  const key = (dark ? 'D' : 'L') + bw + 'x' + bh;
  if (BG_CACHE.has(key)) return BG_CACHE.get(key);
  const c = document.createElement('canvas'); c.width = bw; c.height = bh;
  const g = c.getContext('2d');
  const pat = g.createPattern(dark ? getDarkPaperTile() : getPaperTile(), 'repeat');
  g.fillStyle = pat || (dark ? DARK_BG : PAPER);
  g.fillRect(0, 0, bw, bh);
  if (!dark) {
    const w1 = g.createRadialGradient(bw * 0.14, bh * 0.16, 10, bw * 0.14, bh * 0.16, Math.max(bw, bh) * 0.50);
    w1.addColorStop(0, 'rgba(232, 179, 57, 0.068)'); w1.addColorStop(1, 'rgba(232, 179, 57, 0)');
    g.fillStyle = w1; g.fillRect(0, 0, bw, bh);
    const w2 = g.createRadialGradient(bw * 0.86, bh * 0.84, 10, bw * 0.86, bh * 0.84, Math.max(bw, bh) * 0.52);
    w2.addColorStop(0, 'rgba(46, 155, 136, 0.058)'); w2.addColorStop(1, 'rgba(46, 155, 136, 0)');
    g.fillStyle = w2; g.fillRect(0, 0, bw, bh);
    const edge = g.createRadialGradient(bw * 0.5, bh * 0.48, Math.min(bw, bh) * 0.28, bw * 0.5, bh * 0.5, Math.hypot(bw, bh) * 0.60);
    edge.addColorStop(0, 'rgba(255, 253, 248, 0.18)');
    edge.addColorStop(0.7, 'rgba(244, 236, 220, 0)');
    edge.addColorStop(1, 'rgba(186, 166, 136, 0.15)');
    g.fillStyle = edge; g.fillRect(0, 0, bw, bh);
  } else {
    const spot = g.createRadialGradient(bw * 0.50, bh * 0.46, 20, bw * 0.50, bh * 0.48, Math.max(bw, bh) * 0.54);
    spot.addColorStop(0, 'rgba(255, 107, 102, 0.10)');
    spot.addColorStop(0.55, 'rgba(30, 41, 59, 0.04)');
    spot.addColorStop(1, 'rgba(7, 10, 15, 0.42)');
    g.fillStyle = spot; g.fillRect(0, 0, bw, bh);
  }
  BG_CACHE.set(key, c);
  return c;
}

// ---------------- Lớp 1 (Hậu cảnh mờ) & Lớp 3 (Tiền cảnh Parallax + Nhãn biên dọc) ----------------
const BACKDROP_WORD_CACHE = new Map();
function getBackdropWordCanvas(label, isDark) {
  const txt = String(label || '').trim().toUpperCase().slice(0, 16);
  if (!txt) return null;
  const key = (isDark ? 'D|' : 'L|') + txt;
  if (BACKDROP_WORD_CACHE.has(key)) return BACKDROP_WORD_CACHE.get(key);
  if (BACKDROP_WORD_CACHE.size > 40) BACKDROP_WORD_CACHE.clear();
  // vẽ lên canvas nhỏ hơn + làm mềm rộng hơn -> hiệu ứng depth-of-field dịu mắt, không bao giờ tranh chữ chính
  const cw = 320, ch = 112;
  const oc = document.createElement('canvas'); oc.width = cw; oc.height = ch;
  const og = oc.getContext('2d');
  let sz = 66;
  og.font = `900 ${sz}px ${F_BOLD}`;
  const mw = og.measureText(txt).width;
  if (mw > cw - 36) sz = Math.max(26, Math.floor(sz * (cw - 36) / mw));
  og.font = `900 ${sz}px ${F_BOLD}`;
  og.textAlign = 'center'; og.textBaseline = 'middle';
  og.fillStyle = isDark ? 'rgba(251, 248, 240, 0.16)' : 'rgba(36, 48, 60, 0.15)';
  const offsets = [[0, 0], [-3.5, -2], [3.5, -2], [-3.5, 2], [3.5, 2], [0, -3.5], [0, 3.5], [-5, 0], [5, 0]];
  for (const [ox, oy] of offsets) og.fillText(txt, cw / 2 + ox, ch / 2 + oy);
  BACKDROP_WORD_CACHE.set(key, oc);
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

function drawBackdropLayer(g, c, W, H, isDark, camDx, camDy, sceneU) {
  // 1a) Giấy mỹ thuật trượt chậm 0.35× camera (tách biệt mặt phẳng hậu cảnh)
  const px = cl(camDx * 0.35, -BG_BLEED + 6, BG_BLEED - 6);
  const py = cl(camDy * 0.35, -BG_BLEED + 6, BG_BLEED - 6);
  g.drawImage(getPaper(W, H, isDark), -BG_BLEED + px, -BG_BLEED + py);

  // 1b) Chữ watermark siêu lớn mờ hậu cảnh chạy chậm ngược chiều Parallax
  const kw = extractSceneKeyword(c);
  const wc = getBackdropWordCanvas(kw, isDark);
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
    g.globalAlpha *= isDark ? 0.12 : 0.095;
    g.drawImage(wc, W * 0.5 - bw / 2 + driftX, H * 0.5 - bh / 2 + driftY, bw, bh);
    g.restore();
  }
}

function drawForegroundLayer(g, c, t, W, H, isDark, camDx, camDy) {
  const doc = H > W;
  const si = (c && c.idx) || 0;
  // 3a) Hạt bụi giấy & chấm mực tiền cảnh trôi nhanh 1.38× camera tạo chiều sâu 3D tinh tế
  const R = srng(3101 + si * 97);
  g.save();
  for (let i = 0; i < 10; i++) {
    // chỉ đặt ở vùng rìa để không bao giờ che chữ trung tâm
    const edgeBand = i % 4;
    let x = R() * W, y = R() * H;
    if (edgeBand === 0) y = H * (0.04 + R() * 0.12);
    else if (edgeBand === 1) y = H * (0.84 + R() * 0.12);
    else if (edgeBand === 2) x = W * (0.03 + R() * 0.10);
    else x = W * (0.87 + R() * 0.10);
    const fx = x + camDx * 1.38 + Math.sin(t * 0.7 + i * 1.7) * 5;
    const fy = y + camDy * 1.38 + Math.cos(t * 0.6 + i * 2.1) * 4;
    const r = 2.0 + R() * 3.2;
    g.fillStyle = isDark
      ? (i % 3 === 0 ? 'rgba(255, 107, 102, 0.22)' : 'rgba(251, 248, 240, 0.14)')
      : (i % 3 === 0 ? 'rgba(232, 179, 57, 0.26)' : 'rgba(36, 48, 60, 0.11)');
    g.beginPath(); g.arc(fx, fy, r, 0, Math.PI * 2); g.fill();
  }

  // 3b) Nhãn biên xoay dọc 90° kiểu tạp chí (chỉ dùng cho số cảnh/từ khóa ngắn, KHÔNG dùng đọc nội dung chính)
  const kw = extractSceneKeyword(c);
  const numStr = String(si + 1).padStart(2, '0');
  const tagTxt = isDark ? `${numStr}  ·  ĐẢO CỰC` : (kw && kw !== numStr ? `${numStr}  ·  ${kw.toUpperCase()}` : `${numStr}  ·  GHI CHÚ`);
  const onRight = si % 2 === 1;
  const mx = (onRight ? W - (doc ? 34 : 44) : (doc ? 34 : 44)) + camDx * 0.55;
  const my = H * 0.50 + camDy * 0.45;
  g.translate(mx, my);
  g.rotate(-Math.PI / 2);
  g.font = `700 ${doc ? 16 : 17}px ${F_BOLD}`;
  g.fillStyle = isDark ? 'rgba(251, 248, 240, 0.34)' : 'rgba(36, 48, 60, 0.28)';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(tagTxt, 0, 0);
  const tw = g.measureText(tagTxt).width;
  g.strokeStyle = isDark ? 'rgba(255, 107, 102, 0.48)' : 'rgba(230, 84, 79, 0.36)';
  g.lineWidth = 2.2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-tw / 2 - 36, 0); g.lineTo(-tw / 2 - 12, 0); g.stroke();
  g.beginPath(); g.moveTo(tw / 2 + 12, 0); g.lineTo(tw / 2 + 36, 0); g.stroke();
  g.restore();
}

// miếng giấy kem cắt tay dán phía sau đồ vật khi xuất hiện trên nền tối (đảo cực) để viền mực nổi bật
function drawStickerBacking(g, cx, cy, dw, dh) {
  const rx = dw * 0.53 + 14, ry = dh * 0.52 + 14, N = 32;
  g.save();
  g.shadowColor = 'rgba(0, 0, 0, 0.36)'; g.shadowBlur = 24; g.shadowOffsetY = 8;
  g.fillStyle = PAPER;
  g.beginPath();
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const wob = 1 + Math.sin(a * 5 + 0.6) * 0.026 + Math.cos(a * 3 - 0.4) * 0.020;
    const x = cx + Math.cos(a) * rx * wob + jn(0.8);
    const y = cy + Math.sin(a) * ry * wob + jn(0.8);
    i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
  }
  g.closePath(); g.fill();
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
    const sw = w.sp ? g.measureText(' ').width : 0;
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
        const pad = 12;
        g.save();
        g.rotate(-0.018);
        drawCard(g, -dw / 2 - pad, imgY - dh / 2 - pad, dw + pad * 2, dh + pad * 2 + 12, { radius: 14 });
        g.beginPath(); g.roundRect(-dw / 2, imgY - dh / 2, dw, dh, 8); g.clip();
        g.drawImage(pc, -dw / 2, imgY - dh / 2, dw, dh);
        g.restore();
      } else if (p.kind === 'multiply') {
        if (textOpts && textOpts.onDark) drawStickerBacking(g, 0, imgY, dw, dh);
        g.save();
        g.globalCompositeOperation = 'multiply';
        g.drawImage(pc, -dw / 2, imgY - dh / 2, dw, dh);
        g.restore();
      } else {
        if (textOpts && textOpts.onDark) {
          drawStickerBacking(g, 0, imgY, dw, dh);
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
        }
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

// ---------------- đọc kịch bản (7 bố cục chuẩn: thêm "đảo cực" + alias tương thích) ----------------
const LAYOUT_MAP = {
  // 7 bố cục chuẩn
  'tieu de': 'tieu_de', 'chu': 'tieu_de', 'mo dau': 'tieu_de', 'muc': 'tieu_de', 'phan': 'tieu_de', 'thoi quen': 'tieu_de', 'chuong': 'tieu_de',
  'don': 'don', 'canh don': 'don', 'canh': 'don', 'trai phai': 'don', 'hai ben': 'don', 'trich dan': 'don', 'con so': 'don',
  'so sanh': 'so_sanh', 'doi chieu': 'so_sanh', 'sai dung': 'so_sanh',
  'quy trinh': 'quy_trinh', 'chuoi': 'quy_trinh', 'mui ten': 'quy_trinh',
  'toa tron': 'toa_tron', 'xung quanh': 'toa_tron',
  'danh sach': 'danh_sach', 'checklist': 'danh_sach', 'liet ke': 'danh_sach',
  'dao cuc': 'dao_cuc', 'dao nguoc': 'dao_cuc', 'nen toi': 'dao_cuc', 'phan bien': 'dao_cuc', 'twist': 'dao_cuc',
  // alias bố cục cũ vẫn hoạt động nếu kịch bản cũ dùng
  'vong cung': 'vong_cung',
  're nhanh': 're_nhanh', 'phan nhanh': 're_nhanh',
  'hang ngang': 'hang_ngang', 'ba hinh': 'hang_ngang', 'chan dung': 'hang_ngang',
  'tang truong': 'tang_truong',
  'gach bo': 'gach_bo',
};

function parse(text) {
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/^```.*$/gm, '');
  const kb = { ten: 'Sổ Tay Vẽ Tay', khung: 'ngang', giong: 'Hải Đăng', nhac: 'nhe_nhang', phude: false, canh: [], anh: {}, anhRieng: {}, bao: [] };
  let cur = null;
  const pushCur = () => {
    if (!cur) return;
    if (!cur.loi && !cur.hienRaw) return;
    cur.items = parseHien(cur.kieu, cur.hienRaw, kb.anh, kb.anhRieng, kb.bao, kb.canh.length + 1);
    kb.canh.push(cur);
    cur = null;
  };
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const mh = line.match(/^[-=*]{2,}\s*(?:CẢNH|CANH)\s*:?\s*(.*)$/i);
    if (mh) {
      pushCur();
      const kRaw = khongDau(mh[1] || 'don').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
      cur = { kieu: LAYOUT_MAP[kRaw] || 'don', loi: '', hienRaw: '' };
      continue;
    }
    const cleanLine = line.replace(/^[-•*]\s*/, '');
    const bareImg = cleanLine.match(/^@([a-z0-9_]+)\s*=\s*(.+)$/i);
    if (bareImg) {
      const id = bareImg[1].toLowerCase();
      kb.anh[id] = bareImg[2].trim();
      if (!OBJECTS.has(id)) kb.anhRieng[id] = bareImg[2].trim();
      continue;
    }
    const mm = cleanLine.match(/^([^:]{2,16}):\s*(.*)$/);
    if (mm) {
      const k = khongDau(mm[1]).trim(), v = mm[2].trim();
      if (!cur) {
        if (k === 'ten' || k === 'tieu de') kb.ten = v;
        else if (k === 'khung') kb.khung = /doc/.test(khongDau(v)) ? 'doc' : /ca/.test(khongDau(v)) ? 'ca_hai' : 'ngang';
        else if (k === 'giong') kb.giong = v;
        else if (k === 'nhac') kb.nhac = khongDau(v).replace(/\s+/g, '_') || 'tat';
        else if (k === 'phu de') kb.phude = !/^(tat|khong|0|no|off)$/.test(khongDau(v));
        else if (k === 'anh' || k === 'hinh anh') {
          const am = v.match(/^@?([a-z0-9_]+)\s*[:=]\s*(.+)$/i);
          if (am) {
            const id = am[1].toLowerCase();
            kb.anh[id] = am[2].trim();
            if (!OBJECTS.has(id)) kb.anhRieng[id] = am[2].trim();
          }
        }
        continue;
      }
      if (k === 'loi' || k === 'ke' || k === 'doc') { cur.loi = (cur.loi ? cur.loi + ' ' : '') + v; continue; }
      if (k === 'hien' || k === 'hinh' || k === 'bo cuc') { cur.hienRaw = (cur.hienRaw ? cur.hienRaw + ' ; ' : '') + v; continue; }
      if (k === 'anh' || k === 'hinh anh') {
        const am = v.match(/^@?([a-z0-9_]+)\s*[:=]\s*(.+)$/i);
        if (am) {
          const id = am[1].toLowerCase();
          kb.anh[id] = am[2].trim();
          if (!OBJECTS.has(id)) kb.anhRieng[id] = am[2].trim();
        }
        continue;
      }
    }
    if (cur) cur.loi = (cur.loi ? cur.loi + ' ' : '') + line;
  }
  pushCur();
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

function parseHien(kieu, raw, anhMap, anhRiengMap, warnArr, sceneIdx) {
  let s = String(raw || '').trim();
  let extraFx = '';
  if (/\+\s*dau_x\b/i.test(s)) { extraFx = 'dau_x'; s = s.replace(/\+\s*dau_x\b/i, '').trim(); }
  else if (/\+\s*tang_truong\b/i.test(s)) { extraFx = 'tang_truong'; s = s.replace(/\+\s*tang_truong\b/i, '').trim(); }
  const reg = tk => {
    if (tk && tk.loai === 'anh') {
      if (!anhMap[tk.id]) anhMap[tk.id] = tk.mo_ta || OBJECT_DESCS[tk.id] || tk.id.replace(/_/g, ' ');
      if (!tk.builtin && !anhRiengMap[tk.id]) anhRiengMap[tk.id] = anhMap[tk.id];
    }
    return tk;
  };

  if (kieu === 'so_sanh') {
    const sides = s.split(/\s*\|\s*/).filter(Boolean).slice(0, 2).map(x => parseSideSpec(x, reg, warnArr, sceneIdx));
    return { left: sides[0] || { tag: 'sai', visual: null, text: '' }, right: sides[1] || { tag: 'dung', visual: null, text: '' }, fx: extraFx };
  }
  if (kieu === 'danh_sach') {
    // hỗ trợ optional "but_so : Mục 1 | Mục 2 | Mục 3" hoặc "Mục 1 | Mục 2 | Mục 3"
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

// ---------------- dựng timeline + SFX theo hành động + khoảng lặng Silence Drop ----------------
function build(kb, durs = null, nhips = null) {
  const canh = [], noi = [], am = [], lang = [];
  let t = 0.15;
  kb.canh.forEach((c, i) => {
    const wc = (c.loi || '').trim().split(/\s+/).filter(Boolean).length || 6;
    const isDark = isDarkScene(c);
    // cho phép cảnh cực ngắn 1.5s khi câu LỜI ngắn 4-8 tiếng (phá nhịp điệu), thay vì ép tối thiểu 2.6s
    const est = Math.max(1.55, Math.min(12, wc / 3.25 + (isDark ? 0.85 : 0.55)));
    const extraPause = isDark ? 0.22 : 0;
    const d = (durs && durs[i] > 0.2) ? durs[i] + 0.34 + extraPause : est;
    const t0 = t, t1 = t + d;
    const nhip = nhips && nhips[i];
    noi.push({ t: round3(t0 + (isDark ? 0.22 : 0.08)), d: round3(durs && durs[i] ? durs[i] : Math.max(0.8, d - 0.34 - extraPause)), loi: c.loi || '', nhip });

    // SFX chuyển cảnh mềm mại: whip-pan whoosh nhẹ trên chuyển cảnh, impact trầm khi vào cảnh đảo cực
    if (i > 0) {
      am.push({ t: round3(t0), ten: 'whoosh', to: isDark ? 0.65 : 0.44 });
    }
    if (isDark) {
      am.push({ t: round3(t0 + 0.04), ten: 'impact', to: 0.92 });
      // Silence Drop: tắt nhạc nền đột ngột ngay trước & trong câu đảo cực (1.8-2.4s) rồi fade-in lại ở cảnh sau
      const dropEnd = Math.min(t1, t0 + Math.max(1.85, Math.min(2.45, d * 0.88)));
      lang.push({ t0: round3(Math.max(0, t0 - 0.20)), t1: round3(dropEnd) });
    }

    const span = Math.max(0.8, d - 0.22);
    const its = c.items;
    const hasHl = /==[^=]+==/.test(c.hienRaw || '');
    const addTypeSfx = (start, durS, txt) => {
      const nCh = Math.min(10, Math.max(3, Math.round(String(txt || '').replace(/[*=\s]/g, '').length * 0.26)));
      for (let k = 0; k < nCh; k++) am.push({ t: round3(start + (k / nCh) * durS), ten: 'type', to: 0.48 });
    };

    let beats = null;
    if (isDark) {
      const ls = its.list || [];
      beats = computeBeats(nhip, Math.max(1, ls.length), span, 0.14, 0.72);
      ls.forEach((tk, k) => {
        const at = t0 + beats[k];
        if (k > 0) am.push({ t: round3(at), ten: 'pop', to: 0.84 });
        if (tk && tk.text && /==[^=]+==/.test(tk.text)) am.push({ t: round3(at + 0.18), ten: 'marker', to: 0.76 });
      });
      if (ls.length <= 1) am.push({ t: round3(t0 + Math.min(0.85, span * 0.55)), ten: 'draw', to: 0.62 });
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
          am.push({ t: round3(at), ten: tk.loai === 'chu' ? 'pop' : 'pop', to: 0.78 });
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

  // Nếu kịch bản không có cảnh "đảo cực" nhưng dài >= 5 cảnh -> vẫn đặt 1 khoảng lặng tinh tế ở cảnh số liệu lớn hoặc câu chốt kế cuối
  if (!lang.length && canh.length >= 5) {
    const pick = canh.find((c, idx) => idx >= 2 && c.kieu === 'don' && c.items.list && c.items.list.length === 2 && isShortStat(c.items.list[0]))
      || canh[canh.length - 2];
    if (pick) {
      lang.push({ t0: round3(Math.max(0, pick.t0 - 0.16)), t1: round3(Math.min(pick.t1, pick.t0 + Math.min(1.8, pick.dur * 0.72))) });
    }
  }
  return { kb, canh, noi, am, lang, T: round3(t + 0.55) };
}
const round3 = x => Math.round(x * 1000) / 1000;

// ---------------- tính camera Ken Burns + vị trí vật mỏ neo (cho chuyển cảnh Match-Cut liên kết) ----------------
function getSceneCam(c, lt, W, H) {
  const doc = H > W;
  const sceneU = cl(lt / Math.max(1.0, c.dur));
  const si = c.idx || 0;
  let camScale = 1.0, camDx = 0, camDy = 0;
  if (c.kieu === 'dao_cuc') {
    // đảo cực: đẩy máy quay tiến mạnh bằng easeOutExpo rồi trôi chậm đầy kịch tính
    camScale = 1.00 + 0.055 * ezOutExpo(cl(sceneU * 1.4)) + 0.02 * sceneU;
    camDx = (si % 2 === 0 ? 1 : -1) * (10 * sceneU - 5);
    camDy = -5 * sceneU;
  } else if (c.kieu === 'quy_trinh' || c.kieu === 'toa_tron') {
    camScale = 1.065 - 0.065 * ezOutExpo(sceneU);
    camDy = (1 - ezOutExpo(sceneU)) * 12;
  } else if (c.kieu === 'so_sanh') {
    camScale = 1.00 + 0.036 * sceneU;
    camDx = doc ? 0 : (18 - 36 * ez(sceneU));
    camDy = doc ? (14 - 28 * ez(sceneU)) : 0;
  } else if (c.kieu === 'danh_sach') {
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
  if (c.kieu === 'don' || c.kieu === 'dao_cuc') {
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

// ---------------- vẽ 1 cảnh 3 lớp Parallax + Kinetic Typography + Đảo cực ----------------
function renderScene(g, c, t, W, H, imgs, opts = {}) {
  const doc = H > W;
  const lt = Math.max(0, t - c.t0), span = Math.max(0.8, c.dur - 0.15);
  const si = c.idx || 0;
  const its = c.items;
  const isDark = isDarkScene(c);
  const skipId = opts.skipId || '';
  const { camScale, camDx, camDy, sceneU } = getSceneCam(c, lt, W, H);
  const tokOpts = { skipId, onDark: isDark };

  // LỚP 1 — Hậu cảnh Parallax 0.35× (vân giấy + chữ watermark mờ chạy chậm ngược chiều)
  if (!opts.skipBackdrop) {
    drawBackdropLayer(g, c, W, H, isDark, camDx, camDy, sceneU);
  }

  // LỚP 2 — Nội dung chính 1.0× Camera Ken Burns
  g.save();
  g.translate(W * 0.5 + camDx, H * 0.5 + camDy);
  g.scale(camScale, camScale);
  g.translate(-W * 0.5, -H * 0.5);

  try {
    // 0) ĐẢO CỰC NỀN TỐI (CHỈ kích hoạt khi kịch bản ghi rõ "--- CẢNH: đảo cực")
    if (isDark) {
      const ls = its.list || [];
      const heroRatio = doc ? 1.44 : 1.62;
      const darkTextOpts = { baseColor: DARK_INK, accentColor: DARK_RED, hlColor: DARK_HL, kineticScale: true, heroRatio, wordPhysics: true };
      const beats = c.beats || [0.12];

      if (ls.length === 2 && isShortStat(ls[0]) && ls[1].loai === 'chu') {
        // Đảo cực dạng Con số sốc + câu phản biện
        const statY = doc ? H * 0.40 : H * 0.41;
        const p0 = cl((lt - 0.06) / 0.48);
        const p1 = cl((lt - Math.min(0.7, span * 0.30)) / cl(span * 0.42, 0.55, 1.4));
        drawWashBlob(g, W / 2, statY, doc ? W * 0.36 : W * 0.25, doc ? H * 0.16 : H * 0.24, 'rgba(255, 107, 102, 0.18)');
        const m = drawRichText(g, ls[0].text, W / 2, statY, doc ? 156 : 190, W * 0.80, p0, 'center', 900, H * 0.32, { baseColor: DARK_RED, accentColor: DARK_GOLD, hlColor: DARK_HL });
        drawHandCircle(g, W / 2, statY, Math.max(m.width * 0.74, 138), Math.max(m.height * 0.64, 108), cl((lt - 0.22) / 0.45), DARK_GOLD, 6.5);
        if (p1 > 0) drawRichText(g, ls[1].text, W / 2, doc ? H * 0.63 : H * 0.69, doc ? 58 : 68, W * 0.80, p1, 'center', 800, H * 0.26, darkTextOpts);
      } else if (ls.length >= 2 && ls[0].loai === 'anh') {
        // Đảo cực có đồ vật -> dán giấy kem cắt tay sau đồ vật để nét mực nổi bần bật
        const p0 = cl((lt - 0.08) / 0.50);
        const p1 = cl((lt - Math.min(0.65, span * 0.28)) / cl(span * 0.44, 0.6, 1.5));
        if (!doc) {
          drawToken(g, ls[0], W * 0.27, H * 0.50, W * 0.35, H * 0.60, p0, t, imgs, 84, tokOpts);
          if (p1 > 0) {
            const m = drawRichText(g, ls[1].text || '', W * 0.49, H * 0.50, 72, W * 0.44, p1, 'left', 850, H * 0.62, { ...darkTextOpts, heroRatio: 1.42 });
            if (m.width > 40) drawUnderline(g, W * 0.49 + m.width * 0.32, H * 0.50 + m.height / 2 + 24, Math.min(m.width * 0.55, W * 0.24), cl((p1 - 0.62) / 0.38), DARK_RED);
          }
        } else {
          drawToken(g, ls[0], W * 0.50, H * 0.34, W * 0.66, H * 0.33, p0, t, imgs, 72, tokOpts);
          if (p1 > 0) drawRichText(g, ls[1].text || '', W * 0.50, H * 0.68, 62, W * 0.78, p1, 'center', 850, H * 0.30, { ...darkTextOpts, heroRatio: 1.38 });
        }
      } else if (ls.length >= 2 && ls.every(x => x.loai === 'chu')) {
        // Đảo cực nhiều vế nhanh (tách bằng "|") -> nhảy nhịp kinetic từng vế theo beats, làm mờ nhẹ vế cũ để mắt khóa vào vế mới
        const n = ls.length;
        const activeIdx = beats.reduce((acc, bt, k) => (lt >= bt ? k : acc), 0);
        const slotH = (doc ? H * 0.56 : H * 0.62) / n;
        const startY = (doc ? H * 0.22 : H * 0.19);
        const alignMode = !doc && (si % 2 === 0) ? 'left' : 'center';
        const tx = alignMode === 'left' ? W * 0.12 : W * 0.50;
        const maxW = alignMode === 'left' ? W * 0.76 : W * 0.82;
        if (alignMode === 'left') drawHandLine(g, W * 0.095, startY + 12, W * 0.095, startY + slotH * n - 12, cl((lt - 0.05) / 0.45), DARK_RED, 5.0);
        ls.forEach((tk, k) => {
          const bt = beats[k] ?? (0.10 + k * (span * 0.7 / n));
          const pk = cl((lt - bt) / 0.42);
          if (pk <= 0) return;
          const isCur = k === activeIdx;
          g.save();
          g.globalAlpha *= isCur ? 1.0 : 0.42;
          drawRichText(g, tk.text || '', tx, startY + slotH * (k + 0.5), doc ? 60 : 72, maxW, pk, alignMode, 850, slotH * 0.86, {
            ...darkTextOpts,
            heroRatio: doc ? 1.32 : 1.46,
            defaultFirstAccent: k === n - 1,
          });
          g.restore();
        });
      } else {
        // Đảo cực 1 câu chốt độc bản kiểu poster biên tập phá căn giữa
        const txt = ls[0] ? (ls[0].text || '') : '';
        const typeDur = cl(span * 0.48, 0.65, 1.8);
        const p = cl((lt - 0.08) / typeDur);
        const leftEditorial = !doc && (si % 2 === 0);
        const tx = leftEditorial ? W * 0.12 : W * 0.50;
        const ty = leftEditorial ? H * 0.46 : H * 0.49;
        const maxW = leftEditorial ? W * 0.76 : W * 0.82;
        if (leftEditorial) {
          drawHandLine(g, W * 0.092, H * 0.25, W * 0.092, H * 0.69, cl((lt - 0.04) / 0.42), DARK_RED, 6.0);
        }
        const m = drawRichText(g, txt, tx, ty, doc ? 78 : 96, maxW, p, leftEditorial ? 'left' : 'center', 900, H * 0.50, {
          ...darkTextOpts,
          defaultFirstAccent: true,
        });
        const pu = cl((lt - typeDur * 0.68) / 0.36);
        if (pu > 0 && m.width > 40) {
          const ux = leftEditorial ? tx + Math.min(m.width * 0.42, W * 0.24) : W * 0.50;
          drawUnderline(g, ux, ty + m.height / 2 + 28, Math.min(m.width * 0.56, W * 0.38), pu, DARK_RED);
          drawSparkles(g, leftEditorial ? tx + m.width * 0.5 : W * 0.5, ty, Math.min(m.width * 0.54 + 34, W * 0.44), m.height * 0.54 + 26, cl((lt - typeDur * 0.82) / 0.32), DARK_GOLD);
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
    drawForegroundLayer(g, c, t, W, H, isDark, camDx, camDy);
  }
}

// ---------------- phụ đề tùy chọn (tắt mặc định) ----------------
function drawSub(g, tl, t, W, H) {
  const q = tl.noi.find(n => t >= n.t - 0.05 && t < n.t + n.d + 0.25);
  if (!q || !q.loi.trim()) return;
  const words = q.loi.trim().split(/\s+/), chunks = [];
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

// ---------------- vẽ khung hình hoàn chỉnh: Chuyển cảnh liên kết (Match-Morph / Wipe Đảo cực / Whip-Pan / Zoom-Through) ----------------
function draw(ctx, tl, t, opts = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  _g = ctx; _boil = Math.floor(t * 6); _seed = (_boil * 2654435761 + 17) >>> 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!tl || !tl.canh.length) {
    ctx.drawImage(getPaper(W, H, false), -BG_BLEED, -BG_BLEED);
    return;
  }

  let idx = tl.canh.length - 1;
  for (let i = 0; i < tl.canh.length; i++) if (t < tl.canh[i].t1) { idx = i; break; }
  const c = tl.canh[idx];
  const TRANS = 0.36;
  const into = t - c.t0, left = c.t1 - t;

  if (idx > 0 && into < TRANS) {
    const prev = tl.canh[idx - 1];
    const pDark = isDarkScene(prev), cDark = isDarkScene(c);
    const u = ezOutExpo(into / TRANS);
    const uMorph = ezInOutCubic(into / TRANS);

    // A) Nếu 2 cảnh kề nhau dùng chung 1 đồ vật và cùng nền -> Giữ vật mỏ neo (Anchor Match-Morph)!
    const a1 = pDark === cDark ? getSceneAnchor(prev, W, H) : null;
    const a2 = pDark === cDark ? getSceneAnchor(c, W, H) : null;
    if (a1 && a2 && a1.id === a2.id) {
      drawBackdropLayer(ctx, c, W, H, cDark, (1 - u) * 32, 0, u * 0.2);
      ctx.save(); ctx.globalAlpha = 1 - u; ctx.translate(-38 * u, 0);
      renderScene(ctx, prev, prev.t1 - 0.02, W, H, opts.imgs, { skipBackdrop: true, skipId: a1.id });
      ctx.restore();
      ctx.save(); ctx.globalAlpha = u; ctx.translate(38 * (1 - u), 0);
      renderScene(ctx, c, t, W, H, opts.imgs, { skipBackdrop: true, skipId: a2.id });
      ctx.restore();
      // vật mỏ neo trượt + phóng mượt từ vị trí cũ sang vị trí mới!
      const mx = a1.cx + (a2.cx - a1.cx) * uMorph;
      const my = a1.cy + (a2.cy - a1.cy) * uMorph;
      const mw = a1.bw + (a2.bw - a1.bw) * uMorph;
      const mh = a1.bh + (a2.bh - a1.bh) * uMorph;
      drawToken(ctx, a2.tk, mx, my, mw, mh, 1, t, opts.imgs, 64, { onDark: cDark });
    } else if (pDark !== cDark) {
      // B) Đổi cực Sáng <-> Tối: Quét màn chéo biên tập (Editorial Slanted Color Wipe) kèm mép san hô/vàng!
      renderScene(ctx, prev, prev.t1 - 0.02, W, H, opts.imgs);
      const slant = W * 0.10;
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
      // dải mép sáng san hô / vàng chạy theo lưỡi quét
      ctx.save();
      ctx.strokeStyle = cDark ? DARK_RED : GOLD;
      ctx.lineWidth = 11;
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
      drawBackdropLayer(ctx, c, W, H, cDark, panShift, panShiftY, u * 0.15);

      if (mode === 0) {
        // Whip-Pan ngang trên cùng nền giấy liên tục
        const dist = (W > H ? W * 0.22 : W * 0.30) * (idx % 2 === 0 ? 1 : -1);
        ctx.save(); ctx.globalAlpha = cl(1 - u * 1.15); ctx.translate(-dist * u, 0);
        renderScene(ctx, prev, prev.t1 - 0.02, W, H, opts.imgs, { skipBackdrop: true });
        ctx.restore();
        ctx.save(); ctx.globalAlpha = cl(u * 1.25); ctx.translate(dist * (1 - u), 0);
        renderScene(ctx, c, t, W, H, opts.imgs, { skipBackdrop: true });
        ctx.restore();
      } else if (mode === 1) {
        // Whip-Pan dọc kéo xuống tờ ghi chú kế tiếp
        const distY = H * 0.18;
        ctx.save(); ctx.globalAlpha = cl(1 - u * 1.15); ctx.translate(0, -distY * u);
        renderScene(ctx, prev, prev.t1 - 0.02, W, H, opts.imgs, { skipBackdrop: true });
        ctx.restore();
        ctx.save(); ctx.globalAlpha = cl(u * 1.25); ctx.translate(0, distY * (1 - u));
        renderScene(ctx, c, t, W, H, opts.imgs, { skipBackdrop: true });
        ctx.restore();
      } else {
        // Zoom-Through mượt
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
      if (c.kieu === 'toa_tron' && it.center && it.center.loai === 'anh') picks.push(it.center.id);
      else if (c.kieu === 'don' && it.fx !== 'dau_x' && it.list && it.list[0] && it.list[0].loai === 'anh') picks.push(it.list[0].id);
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
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(getPaper(W, H, false), -BG_BLEED, -BG_BLEED);
  const doc = H > W;
  const title = (tl && tl.kb && tl.kb.ten) || 'Sổ Tay Vẽ Tay';
  const hero = findHeroObject(tl, opts.imgs);

  const styledTitle = /\*|==/.test(title) ? title : title.replace(/^(\S+(?:\s+\S+)?)/, '*$1*');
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

const tuDien = () => ({
  do_vat: [...OBJECTS],
  meta: OBJECT_META,
  nhom: OBJECT_GROUPS,
  nhan_vi: OBJECT_VI,
  mo_ta: { ...OBJECT_DESCS },
  bo_cuc: ['tiêu đề', 'đơn', 'so sánh', 'quy trình', 'tỏa tròn', 'danh sách', 'đảo cực'],
  nguoi: [],
  icon: [...OBJECTS],
});

window.GC = {
  parse, build, draw, bia, loiCua, tuDien,
  OBJECTS, OBJECT_DESCS, OBJECT_META, OBJECT_VI, OBJECT_GROUPS,
  matteWhiteCanvas, cropAlphaCanvas,
  POSES: new Set(),
  ICONS: OBJECTS,
};
})();
