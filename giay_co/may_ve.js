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
const F_BOLD = '"GC Chu", Montserrat, "Segoe UI", system-ui, sans-serif';
const F_HAND = '"GC Tay", "Patrick Hand", cursive, sans-serif';

const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ez = x => { x = cl(x); return x * x * (3 - 2 * x); };
const ezOut = x => { x = cl(x); return 1 - (1 - x) ** 3; };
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

// ---------------- nền giấy mỹ thuật sáng ấm #FBF8F0 (cache theo kích thước) ----------------
const BG_CACHE = new Map();
function getPaper(W, H) {
  const key = W + 'x' + H;
  if (BG_CACHE.has(key)) return BG_CACHE.get(key);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  // nền sáng ấm rất dịu, thoáng mắt, không viền tối nặng
  const rad = g.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.10, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62);
  rad.addColorStop(0, '#FDFBF6');
  rad.addColorStop(0.65, PAPER);
  rad.addColorStop(1, '#F3ECDD');
  g.fillStyle = rad; g.fillRect(0, 0, W, H);
  // 2 lớp vân giấy mịn cực nhẹ (2–3% độ mờ) để có chiều sâu tự nhiên, không bị trơ như slide trắng
  const R = srng(31415);
  for (let i = 0; i < 650; i++) {
    g.fillStyle = R() > 0.45 ? `rgba(148,130,104,${0.018 + R() * 0.025})` : `rgba(255,255,255,${0.18 + R() * 0.14})`;
    const r = 0.7 + R() * 1.9;
    g.beginPath(); g.arc(R() * W, R() * H, r, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 160; i++) {
    const x = R() * W, y = R() * H, len = 10 + R() * 32, ang = R() * Math.PI * 2;
    g.strokeStyle = `rgba(155,136,112,${0.016 + R() * 0.022})`; g.lineWidth = 0.8 + R() * 0.7;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
  }
  BG_CACHE.set(key, c);
  return c;
}

// ---------------- nét vẽ tay tinh gọn cho đồ họa biên tập ----------------
let _g, _seed = 1;
const jn = (amp = 1.0) => { _seed = (Math.imul(_seed, 1664525) + 1013904223) >>> 0; return ((_seed / 4294967296) - 0.5) * 2 * amp; };
function setStroke(w = 3.6, col = INK) { _g.strokeStyle = col; _g.lineWidth = w; _g.lineCap = 'round'; _g.lineJoin = 'round'; }

function wLine(x1, y1, x2, y2, w = 3.4, col = INK, amp = 0.9) {
  setStroke(w, col);
  const mx = (x1 + x2) / 2 + jn(amp * 1.2), my = (y1 + y2) / 2 + jn(amp * 1.2);
  _g.beginPath(); _g.moveTo(x1 + jn(amp * 0.4), y1 + jn(amp * 0.4)); _g.quadraticCurveTo(mx, my, x2 + jn(amp * 0.4), y2 + jn(amp * 0.4)); _g.stroke();
}
function wOval(cx, cy, rx, ry, w = 3.2, col = INK, fill = null, amp = 0.7) {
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

// thẻ sổ tay hiện đại (có thể thêm chấm bi siêu mờ bên trong cho danh_sach / so_sanh)
function drawCard(g, x, y, w, h, opts = {}) {
  const { radius = 26, accent = '', dots = false, fill = CARD, border = CARD_LINE } = opts;
  g.save();
  // đổ bóng mềm sạch
  g.shadowColor = 'rgba(36, 48, 60, 0.08)';
  g.shadowBlur = 24;
  g.shadowOffsetY = 8;
  g.fillStyle = fill;
  g.beginPath(); g.roundRect(x, y, w, h, radius); g.fill();
  g.restore();

  g.save();
  g.beginPath(); g.roundRect(x, y, w, h, radius); g.clip();
  if (dots) {
    g.fillStyle = 'rgba(100, 116, 139, 0.14)';
    const step = 28;
    for (let py = y + 26; py < y + h - 14; py += step) {
      for (let px = x + 26; px < x + w - 14; px += step) {
        g.beginPath(); g.arc(px, py, 1.35, 0, Math.PI * 2); g.fill();
      }
    }
  }
  if (accent) {
    g.fillStyle = accent;
    g.fillRect(x, y, w, 9);
  }
  g.restore();

  g.save();
  g.strokeStyle = border; g.lineWidth = 2.2;
  g.beginPath(); g.roundRect(x, y, w, h, radius); g.stroke();
  g.restore();
}

// mũi tên cong vẽ dần theo tiến độ 0..1
function drawArrow(g, x1, y1, cx, cy, x2, y2, prog, col = INK, lw = 5.5) {
  const p = ez(prog); if (p <= 0.01) return;
  const N = Math.max(4, Math.round(36 * p));
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  let px = x1, py = y1, lx = x1, ly = y1;
  for (let i = 0; i <= N; i++) {
    const uu = Math.min(p, i / 36);
    const x = (1 - uu) * (1 - uu) * x1 + 2 * (1 - uu) * uu * cx + uu * uu * x2;
    const y = (1 - uu) * (1 - uu) * y1 + 2 * (1 - uu) * uu * cy + uu * uu * y2;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    if (i === N - 1) { px = x; py = y; }
    lx = x; ly = y;
  }
  g.stroke();
  if (p > 0.72) {
    const hp = ezOut((p - 0.72) / 0.28), ang = Math.atan2(ly - py, lx - px), sz = 22 * hp;
    g.beginPath();
    g.moveTo(lx + sz * Math.cos(ang + 2.55), ly + sz * Math.sin(ang + 2.55));
    g.lineTo(lx, ly);
    g.lineTo(lx + sz * Math.cos(ang - 2.55), ly + sz * Math.sin(ang - 2.55));
    g.stroke();
  }
  g.restore();
}

// dấu X đỏ san hô quẹt đậm
function drawRedX(g, cx, cy, sz, prog) {
  const p = cl(prog); if (p <= 0) return;
  const r = sz * 0.5;
  g.save(); g.strokeStyle = RED; g.lineWidth = Math.max(12, sz * 0.11); g.lineCap = 'round';
  const p1 = ez(p / 0.5);
  if (p1 > 0) {
    g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx - r + 2 * r * p1, cy - r + 2 * r * p1); g.stroke();
  }
  const p2 = ez((p - 0.45) / 0.55);
  if (p2 > 0) {
    g.beginPath(); g.moveTo(cx + r, cy - r); g.lineTo(cx + r - 2 * r * p2, cy - r + 2 * r * p2); g.stroke();
  }
  g.restore();
}

// dấu tích ngọc lam vẽ tay theo tiến độ 0..1
function drawCheck(g, cx, cy, r, prog, col = TEAL) {
  const p = cl(prog); if (p <= 0) return;
  g.save();
  // vòng tròn nền nhẹ
  g.globalAlpha *= ezOut(cl(p * 2.2));
  g.fillStyle = col === TEAL ? 'rgba(46, 155, 136, 0.14)' : 'rgba(230, 84, 79, 0.14)';
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = col; g.lineWidth = Math.max(4, r * 0.22); g.lineCap = 'round'; g.lineJoin = 'round';
  const x0 = cx - r * 0.42, y0 = cy + r * 0.04;
  const x1 = cx - r * 0.10, y1 = cy + r * 0.36;
  const x2 = cx + r * 0.48, y2 = cy - r * 0.34;
  const p1 = ezOut(cl(p / 0.45));
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x0 + (x1 - x0) * p1, y0 + (y1 - y0) * p1);
  if (p > 0.4) {
    const p2 = ezOut(cl((p - 0.4) / 0.6));
    g.lineTo(x1 + (x2 - x1) * p2, y1 + (y2 - y1) * p2);
  }
  g.stroke();
  g.restore();
}

// huy hiệu X tròn (cho cột Sai trong so_sanh)
function drawCrossBadge(g, cx, cy, r, prog) {
  const p = cl(prog); if (p <= 0) return;
  g.save();
  g.globalAlpha *= ezOut(cl(p * 2.2));
  g.fillStyle = 'rgba(230, 84, 79, 0.14)';
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = RED; g.lineWidth = Math.max(4, r * 0.22); g.lineCap = 'round';
  const d = r * 0.36;
  const p1 = ezOut(cl(p / 0.5));
  g.beginPath(); g.moveTo(cx - d, cy - d); g.lineTo(cx - d + 2 * d * p1, cy - d + 2 * d * p1); g.stroke();
  if (p > 0.42) {
    const p2 = ezOut(cl((p - 0.42) / 0.58));
    g.beginPath(); g.moveTo(cx + d, cy - d); g.lineTo(cx + d - 2 * d * p2, cy - d + 2 * d * p2); g.stroke();
  }
  g.restore();
}

// 2 mũi tên ngọc lam tăng trưởng hai bên
function drawGreenUp(g, W, H, prog) {
  const p = ezOut(prog); if (p <= 0) return;
  const xs = W > H ? [W * 0.14, W * 0.86] : [W * 0.12, W * 0.88];
  const y0 = H * 0.72, y1 = H * 0.28, curY = y0 + (y1 - y0) * p;
  g.save(); g.strokeStyle = TEAL; g.fillStyle = TEAL; g.lineWidth = W > H ? 14 : 12; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const x of xs) {
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x, curY + 20); g.stroke();
    const hs = (W > H ? 34 : 28) * Math.min(1, p * 1.4);
    g.beginPath(); g.moveTo(x, curY - hs * 0.4); g.lineTo(x - hs * 0.78, curY + hs * 0.88); g.lineTo(x + hs * 0.78, curY + hs * 0.88); g.closePath(); g.fill();
  }
  g.restore();
}

// nét gạch chân vẽ tay nhẹ dưới tiêu đề chính
function drawUnderline(g, cx, y, width, prog, col = RED) {
  const p = ezOut(cl(prog)); if (p <= 0.01) return;
  const x1 = cx - width / 2, x2 = x1 + width * p;
  g.save(); g.strokeStyle = col; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x1, y); g.quadraticCurveTo((x1 + x2) / 2, y - 5 * p, x2, y + 1); g.stroke();
  g.restore();
}

// ---------------- chữ nhấn san hô (*...*) + highlight vàng nắng (==...==) ----------------
function parseRich(str, defaultFirstAccent = false) {
  const s = String(str || '').trim();
  const segs = [];
  if (!s) return segs;
  const hasMarkup = /\*[^*]+\*|==[^=]+==/.test(s);
  if (hasMarkup) {
    // tách theo ==...== trước, sau đó tách *...* bên trong mỗi đoạn để hỗ trợ lồng nhau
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

function buildRichLines(g, text, size, maxW, weight, defaultFirstAccent = false) {
  const chars = [];
  for (const sg of parseRich(text, defaultFirstAccent)) {
    for (const ch of [...sg.t]) chars.push({ ch, red: sg.red, hl: sg.hl });
  }
  if (!chars.length) return [];
  g.font = `${weight} ${size}px ${F_BOLD}`;
  const lines = []; let line = [];
  const pushWord = word => {
    if (!word.length) return;
    let current = word;
    while (current.length) {
      const joined = [...line, ...current].map(c => c.ch).join('').trimEnd();
      if (line.length && g.measureText(joined).width > maxW) { lines.push(line); line = []; continue; }
      if (g.measureText(current.map(c => c.ch).join('')).width <= maxW) { line = [...line, ...current]; return; }
      let fit = 1;
      while (fit < current.length && g.measureText(current.slice(0, fit + 1).map(c => c.ch).join('')).width <= maxW) fit++;
      if (line.length) { lines.push(line); line = []; continue; }
      lines.push(current.slice(0, fit)); current = current.slice(fit);
    }
  };
  let word = [];
  for (const c of chars) {
    if (/\s/.test(c.ch)) { pushWord(word); word = []; if (line.length) line.push(c); }
    else word.push(c);
  }
  pushWord(word);
  if (line.length) lines.push(line);
  return lines;
}

function measureRichText(g, text, size, maxW, maxH, weight = 800, defaultFirstAccent = false) {
  const safeW = Math.max(1, Number.isFinite(maxW) ? maxW : 1e6);
  const safeH = Math.max(1, Number.isFinite(maxH) ? maxH : 1e6);
  let fitted = size, lines = [];
  for (let pass = 0; pass < 8; pass++) {
    lines = buildRichLines(g, text, fitted, safeW, weight, defaultFirstAccent);
    const lh = fitted * 1.24;
    if (!lines.length || lines.length * lh <= safeH || fitted <= 16) break;
    fitted = Math.max(16, Math.floor(fitted * Math.min(0.92, safeH / (lines.length * lh))));
  }
  g.font = `${weight} ${fitted}px ${F_BOLD}`;
  const width = lines.reduce((m, ln) => Math.max(m, g.measureText(ln.map(c => c.ch).join('').trimEnd()).width), 0);
  return { size: fitted, lines, lineHeight: fitted * 1.24, width, height: lines.length * fitted * 1.24 };
}

function drawRichText(g, text, cx, cy, size, maxW, prog = 1, align = 'center', weight = 800, maxH = Infinity, opts = {}) {
  const { defaultFirstAccent = false, baseColor = INK, accentColor = RED } = opts;
  const layout = measureRichText(g, text, size, maxW, maxH, weight, defaultFirstAccent);
  const lines = layout.lines;
  if (!lines.length) return { width: 0, height: 0, size: layout.size };
  const totalChars = lines.reduce((a, b) => a + b.length, 0);
  const visCount = Math.max(0, Math.round(totalChars * cl(prog)));
  const lh = layout.lineHeight;
  const y0 = cy - ((lines.length - 1) * lh) / 2;

  g.save();
  g.font = `${weight} ${layout.size}px ${F_BOLD}`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';

  let seen = 0;
  lines.forEach((ln, li) => {
    const str = ln.map(c => c.ch).join('').trimEnd();
    const lw = g.measureText(str).width;
    const xStart = align === 'center' ? cx - lw / 2 : (align === 'right' ? cx - lw : cx);
    const y = y0 + li * lh;

    // 1) Tính tọa độ từng ký tự để vẽ vệt bút highlight vàng ==...== phía sau trước (ôm trọn dấu tiếng Việt)
    let x = xStart;
    const runs = [];
    let curRun = null;
    let lineSeen = seen;
    for (let ci = 0; ci < ln.length; ci++) {
      const ch = ln[ci];
      const cw = g.measureText(ch.ch).width;
      const visible = lineSeen < visCount;
      if (visible && ch.hl) {
        if (!curRun) curRun = { x0: x, x1: x + cw };
        else curRun.x1 = x + cw;
      } else if (curRun) {
        runs.push(curRun); curRun = null;
      }
      x += cw;
      lineSeen++;
    }
    if (curRun) runs.push(curRun);

    // vẽ vệt highlight vàng nắng mềm phía sau chữ (đủ cao ôm dấu tiếng Việt như Ắ, Ợ, ệ)
    if (runs.length) {
      const padX = Math.max(6, layout.size * 0.14);
      const topY = y - layout.size * 0.56;
      const boxH = layout.size * 1.14;
      g.fillStyle = HL_WASH;
      for (const r of runs) {
        g.beginPath();
        g.roundRect(r.x0 - padX, topY, (r.x1 - r.x0) + padX * 2, boxH, Math.max(6, layout.size * 0.16));
        g.fill();
      }
    }

    // 2) Vẽ chữ sắc nét đè lên trên
    x = xStart;
    for (let ci = 0; ci < ln.length; ci++) {
      const ch = ln[ci];
      const cw = g.measureText(ch.ch).width;
      if (seen < visCount) {
        g.fillStyle = ch.red ? accentColor : baseColor;
        g.fillText(ch.ch, x, y);
      }
      x += cw;
      seen++;
    }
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

// ---------------- vẽ 1 phần tử (object / text / callout) với nhịp xuất hiện êm ----------------
function drawToken(g, tk, cx, cy, boxW, boxH, prog, t, imgs, fontSz = 64, textOpts = {}) {
  if (!tk || prog <= 0) return;
  if (tk.loai === 'chu') {
    const al = ezOut(cl(prog * 3.5));
    g.save(); g.globalAlpha *= al;
    drawRichText(g, tk.text, cx, cy, fontSz, boxW * 0.94, prog, textOpts.align || 'center', textOpts.weight || 800, boxH * 0.90, textOpts);
    g.restore();
    return;
  }
  // xuất hiện mượt 0.32s: mờ dần + trồi lên nhẹ 10px, KHÔNG nảy kiểu hoạt hình
  const u = ezOut(cl(prog));
  const dy = (1 - u) * 12;
  const sc = 0.96 + 0.04 * u;
  g.save();
  g.globalAlpha *= u;
  g.translate(cx, cy + dy);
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
      if (p.kind === 'photo') {
        const pad = 12;
        g.save();
        g.rotate(-0.018);
        drawCard(g, -dw / 2 - pad, imgY - dh / 2 - pad, dw + pad * 2, dh + pad * 2 + 12, { radius: 14 });
        g.beginPath(); g.roundRect(-dw / 2, imgY - dh / 2, dw, dh, 8); g.clip();
        g.drawImage(pc, -dw / 2, imgY - dh / 2, dw, dh);
        g.restore();
      } else if (p.kind === 'multiply') {
        g.save();
        g.globalCompositeOperation = 'multiply';
        g.drawImage(pc, -dw / 2, imgY - dh / 2, dw, dh);
        g.restore();
      } else {
        // bóng chạm giấy nhẹ bên dưới vật thể
        g.save();
        g.fillStyle = 'rgba(36, 48, 60, 0.07)';
        g.beginPath();
        g.ellipse(0, imgY + dh * 0.48, dw * 0.34, Math.max(5, dh * 0.045), 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
        g.drawImage(pc, -dw / 2, imgY - dh / 2, dw, dh);
      }
    } else {
      const pw = Math.min(boxW * 0.72, 280), ph = Math.min(imgH * 0.72, 220);
      drawCard(g, -pw / 2, imgY - ph / 2, pw, ph, { radius: 18, accent: GOLD, dots: true });
      g.font = `700 24px ${F_BOLD}`; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('@' + tk.id, 0, imgY - 12);
      g.font = `500 18px ${F_BOLD}`; g.fillStyle = MUTED; g.fillText('(chưa có ảnh)', 0, imgY + 18);
    }
    if (hasLabel) {
      drawRichText(g, tk.label, 0, boxH * 0.38, Math.min(36, fontSz * 0.62), boxW * 0.94, prog, 'center', 700, boxH * 0.24);
    }
  } else if (tk.loai === 'callout') {
    const baseW = tk.ten === 'khung_chu' ? 290 : 300, baseH = tk.ten === 'dam_may' ? 230 : 200;
    const s = Math.min(boxW / baseW, boxH / baseH);
    drawCalloutIcon(tk.ten, 0, 0, s, tk.extra);
  } else if (tk.loai === 'legacy_missing') {
    const pw = Math.min(boxW * 0.72, 310), ph = Math.min(boxH * 0.56, 180);
    drawCard(g, -pw / 2, -ph / 2, pw, ph, { radius: 18, accent: RED, dots: false });
    g.font = `700 22px ${F_BOLD}`; g.fillStyle = RED; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`Đã bỏ "${tk.ten}"`, 0, -14);
    g.font = `500 17px ${F_BOLD}`; g.fillStyle = MUTED; g.fillText('Hãy đổi sang đồ vật mới', 0, 18);
  }
  g.restore();
}

// ---------------- đọc kịch bản (6 bố cục chuẩn + alias tương thích) ----------------
const LAYOUT_MAP = {
  // 6 bố cục chuẩn
  'tieu de': 'tieu_de', 'chu': 'tieu_de', 'mo dau': 'tieu_de', 'muc': 'tieu_de', 'phan': 'tieu_de', 'thoi quen': 'tieu_de', 'chuong': 'tieu_de',
  'don': 'don', 'canh don': 'don', 'canh': 'don', 'trai phai': 'don', 'hai ben': 'don', 'trich dan': 'don', 'con so': 'don',
  'so sanh': 'so_sanh', 'doi chieu': 'so_sanh', 'sai dung': 'so_sanh',
  'quy trinh': 'quy_trinh', 'chuoi': 'quy_trinh', 'mui ten': 'quy_trinh',
  'toa tron': 'toa_tron', 'xung quanh': 'toa_tron',
  'danh sach': 'danh_sach', 'checklist': 'danh_sach', 'liet ke': 'danh_sach',
  // alias bố cục cũ vẫn hoạt động nếu kịch bản cũ dùng
  'vong cung': 'vong_cung',
  're nhanh': 're_nhanh', 'phan nhanh': 're_nhanh',
  'hang ngang': 'hang_ngang', 'ba hinh': 'hang_ngang', 'chan dung': 'hang_ngang',
  'tang truong': 'tang_truong',
  'gach bo': 'gach_bo',
};

function parse(text) {
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/^```.*$/gm, '');
  const kb = { ten: 'Sổ Tay Vẽ Tay', khung: 'ngang', giong: 'Hải Đăng', nhac: 'tat', phude: false, canh: [], anh: {}, anhRieng: {}, bao: [] };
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
    const mm = line.match(/^([^:]{2,16}):\s*(.*)$/);
    if (mm) {
      const k = khongDau(mm[1]).trim(), v = mm[2].trim();
      if (!cur) {
        if (k === 'ten' || k === 'tieu de') kb.ten = v;
        else if (k === 'khung') kb.khung = /doc/.test(khongDau(v)) ? 'doc' : /ca/.test(khongDau(v)) ? 'ca_hai' : 'ngang';
        else if (k === 'giong') kb.giong = v;
        else if (k === 'nhac') kb.nhac = khongDau(v).replace(/\s+/g, '_') || 'tat';
        else if (k === 'phu de') kb.phude = !/^(tat|khong|0|no|off)$/.test(khongDau(v));
        else if (k === 'anh') {
          const am = v.match(/^@?([a-z0-9_]+)\s*=\s*(.+)$/i);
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
      if (k === 'anh') {
        const am = v.match(/^@?([a-z0-9_]+)\s*=\s*(.+)$/i);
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

// ---------------- dựng timeline + điểm âm thanh (SFX) ----------------
function build(kb, durs = null, nhips = null) {
  const canh = [], noi = [], am = [];
  let t = 0.15;
  kb.canh.forEach((c, i) => {
    const est = Math.max(2.6, Math.min(12, ((c.loi || '').trim().split(/\s+/).filter(Boolean).length || 8) / 3.1 + 0.7));
    const d = (durs && durs[i] > 0.2) ? durs[i] + 0.35 : est;
    const t0 = t, t1 = t + d;
    noi.push({ t: round3(t0 + 0.08), d: round3(durs && durs[i] ? durs[i] : d - 0.35), loi: c.loi || '', nhip: nhips && nhips[i] });
    if (i > 0 && (c.kieu === 'tieu_de' || i % 4 === 0)) am.push({ t: round3(t0), ten: 'whoosh', to: 0.72 });

    const span = Math.max(0.8, d - 0.25);
    const its = c.items;
    const addTypeSfx = (start, durS, txt) => {
      const nCh = Math.min(16, Math.max(4, Math.round(String(txt || '').replace(/[*=\s]/g, '').length * 0.45)));
      for (let k = 0; k < nCh; k++) am.push({ t: round3(start + (k / nCh) * durS), ten: 'type', to: 0.65 });
    };

    if (c.kieu === 'tieu_de') {
      const ls = its.list || [];
      addTypeSfx(t0 + 0.1, Math.min(0.65, span * 0.4), ls[0] && ls[0].text);
      if (ls[1]) addTypeSfx(t0 + span * 0.45, Math.min(0.7, span * 0.4), ls[1].text);
      else am.push({ t: round3(t0 + Math.min(0.8, span * 0.55)), ten: 'draw', to: 0.55 });
    } else if (c.kieu === 'so_sanh') {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.78 });
      am.push({ t: round3(t0 + span * 0.44), ten: 'pop', to: 0.85 });
      am.push({ t: round3(t0 + span * 0.52), ten: 'draw', to: 0.65 });
    } else if (c.kieu === 'danh_sach') {
      if (its.visual) am.push({ t: round3(t0 + 0.06), ten: 'pop', to: 0.78 });
      const items = its.items || [];
      items.forEach((_, k) => {
        const at = t0 + span * (0.14 + k * (0.72 / Math.max(1, items.length)));
        am.push({ t: round3(at), ten: 'draw', to: 0.68 });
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
          am.push({ t: round3(at), ten: tk.loai === 'chu' ? 'type' : 'pop', to: 0.78 });
        });
      });
    } else if (c.kieu === 'toa_tron') {
      am.push({ t: round3(t0 + 0.06), ten: 'pop', to: 0.78 });
      const ar = its.around || [];
      ar.forEach((_, k) => am.push({ t: round3(t0 + span * (0.24 + k * (0.68 / Math.max(1, ar.length)))), ten: 'pop', to: 0.82 }));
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
      am.push({ t: round3(t0 + 0.08), ten: ls[0] && ls[0].loai === 'chu' ? 'type' : 'pop', to: 0.8 });
      if (ls[1]) {
        if (ls[1].loai === 'chu') addTypeSfx(t0 + span * 0.38, Math.min(0.6, span * 0.38), ls[1].text);
        else am.push({ t: round3(t0 + span * 0.38), ten: 'pop', to: 0.8 });
      }
      if (its.fx === 'dau_x' || its.fx === 'tang_truong') am.push({ t: round3(t0 + span * 0.45), ten: 'draw', to: 0.88 });
    }
    canh.push({ ...c, t0: round3(t0), t1: round3(t1), dur: round3(d) });
    t = t1;
  });
  return { kb, canh, noi, am, T: round3(t + 0.55) };
}
const round3 = x => Math.round(x * 1000) / 1000;

// ---------------- vẽ 1 cảnh theo tiến độ thời gian ----------------
function renderScene(g, c, t, W, H, imgs) {
  const doc = H > W;
  const lt = t - c.t0, span = Math.max(0.8, c.dur - 0.15);
  const its = c.items;

  // 1) TIÊU ĐỀ / MỞ CHƯƠNG
  if (c.kieu === 'tieu_de') {
    const ls = its.list || [];
    if (ls.length <= 1) {
      const p = cl((lt - 0.06) / Math.min(0.75, span * 0.48));
      const m = drawRichText(g, ls[0] ? ls[0].text : '', W / 2, H * 0.49, doc ? 80 : 100, W * 0.84, p, 'center', 850, H * 0.46, { defaultFirstAccent: true });
      const pu = cl((lt - Math.min(0.65, span * 0.42)) / 0.34);
      if (pu > 0 && m.width > 40) drawUnderline(g, W / 2, H * 0.49 + m.height / 2 + 24, Math.min(m.width * 0.55, W * 0.36), pu, RED);
    } else {
      const p1 = cl((lt - 0.05) / Math.min(0.55, span * 0.34));
      const p2 = cl((lt - Math.min(0.58, span * 0.36)) / Math.min(0.72, span * 0.42));
      drawRichText(g, ls[0].text || '', W / 2, doc ? H * 0.38 : H * 0.35, doc ? 50 : 58, W * 0.82, p1, 'center', 700, H * 0.16, { baseColor: MUTED });
      if (p2 > 0) {
        const m = drawRichText(g, ls[1].text || '', W / 2, doc ? H * 0.53 : H * 0.54, doc ? 78 : 98, W * 0.84, p2, 'center', 850, H * 0.34, { defaultFirstAccent: true });
        const pu = cl((lt - Math.min(1.0, span * 0.65)) / 0.32);
        if (pu > 0 && m.width > 40) drawUnderline(g, W / 2, (doc ? H * 0.53 : H * 0.54) + m.height / 2 + 28, Math.min(m.width * 0.48, W * 0.34), pu, TEAL);
      }
    }
    return;
  }

  // 2) SO SÁNH (Trái Sai ❌ vs Phải Đúng ✅)
  if (c.kieu === 'so_sanh') {
    const pL = cl((lt - 0.05) / 0.32);
    const pR = cl((lt - span * 0.40) / 0.32);
    const drawSide = (side, x, y, w, h, prog, isRight) => {
      if (prog <= 0) return;
      const u = ezOut(prog);
      const col = isRight ? TEAL : RED;
      g.save();
      g.globalAlpha *= u;
      g.translate(0, (1 - u) * 14);
      drawCard(g, x, y, w, h, { radius: 28, accent: col, dots: true });
      const badgeR = doc ? 32 : 34;
      const bx = x + w / 2, by = y + (doc ? 58 : 66);
      if (isRight) drawCheck(g, bx, by, badgeR, cl((prog - 0.15) / 0.85), TEAL);
      else drawCrossBadge(g, bx, by, badgeR, cl((prog - 0.15) / 0.85));

      const bodyTop = by + badgeR + 18;
      const bodyH = (y + h - 26) - bodyTop;
      if (side.visual && side.text) {
        drawToken(g, side.visual, x + w / 2, bodyTop + bodyH * 0.38, w * 0.72, bodyH * 0.58, prog, t, imgs);
        drawRichText(g, side.text, x + w / 2, bodyTop + bodyH * 0.82, doc ? 44 : 46, w * 0.86, cl((prog - 0.2) / 0.8), 'center', 800, bodyH * 0.28);
      } else if (side.visual) {
        drawToken(g, side.visual, x + w / 2, bodyTop + bodyH * 0.48, w * 0.76, bodyH * 0.78, prog, t, imgs);
      } else {
        drawRichText(g, side.text || '', x + w / 2, bodyTop + bodyH * 0.46, doc ? 54 : 58, w * 0.84, prog, 'center', 800, bodyH * 0.76);
      }
      g.restore();
    };

    if (!doc) {
      const cw = W * 0.40, ch = H * 0.70, cy = H * 0.15;
      drawSide(its.left, W * 0.075, cy, cw, ch, pL, false);
      drawSide(its.right, W * 0.525, cy, cw, ch, pR, true);
    } else {
      const cw = W * 0.84, ch = H * 0.355, cx = W * 0.08;
      drawSide(its.left, cx, H * 0.115, cw, ch, pL, false);
      drawSide(its.right, cx, H * 0.515, cw, ch, pR, true);
    }
    return;
  }

  // 3) DANH SÁCH (Checklist với dấu tích ngọc lam vẽ tay)
  if (c.kieu === 'danh_sach') {
    const items = its.items || [], n = Math.max(1, items.length);
    const hasVis = !!its.visual;
    const pV = cl((lt - 0.04) / 0.32);
    let cardX, cardY, cardW, cardH;
    if (hasVis && !doc) {
      drawToken(g, its.visual, W * 0.24, H * 0.50, W * 0.34, H * 0.58, pV, t, imgs);
      cardX = W * 0.44; cardY = H * 0.15; cardW = W * 0.49; cardH = H * 0.70;
    } else if (hasVis && doc) {
      drawToken(g, its.visual, W * 0.50, H * 0.23, W * 0.52, H * 0.24, pV, t, imgs);
      cardX = W * 0.07; cardY = H * 0.40; cardW = W * 0.86; cardH = H * 0.48;
    } else {
      cardX = doc ? W * 0.07 : W * 0.16; cardY = doc ? H * 0.22 : H * 0.15;
      cardW = doc ? W * 0.86 : W * 0.68; cardH = doc ? H * 0.56 : H * 0.70;
    }
    const pCard = ezOut(cl((lt - 0.03) / 0.28));
    g.save(); g.globalAlpha *= pCard;
    drawCard(g, cardX, cardY, cardW, cardH, { radius: 28, accent: TEAL, dots: true });
    g.restore();

    const padTop = 50, padBot = 36;
    const rowH = (cardH - padTop - padBot) / n;
    items.forEach((line, k) => {
      const at = span * (0.12 + k * (0.72 / n));
      const pi = cl((lt - at) / 0.34);
      if (pi <= 0) return;
      const ry = cardY + padTop + rowH * (k + 0.5);
      const cr = doc ? 24 : 26;
      const chkX = cardX + (doc ? 54 : 62);
      drawCheck(g, chkX, ry, cr, pi, TEAL);
      const textX = chkX + cr + (doc ? 24 : 28);
      const textMaxW = (cardX + cardW - 36) - textX;
      drawRichText(g, line, textX, ry, doc ? 44 : 48, textMaxW, pi, 'left', 750, rowH * 0.86);
    });
    return;
  }

  // 4) QUY TRÌNH (Chuỗi mũi tên cong vẽ tay; 9:16 3 bước xếp dọc gọn cho mobile)
  if (c.kieu === 'quy_trinh') {
    const rows = its.rows || [];
    if (doc && rows.length === 1 && rows[0].length >= 2) {
      const row = rows[0], n = row.length;
      const ys = n === 2 ? [H * 0.31, H * 0.70] : [H * 0.20, H * 0.51, H * 0.82];
      row.forEach((tk, k) => {
        const at = 0.06 + k * (span * 0.32);
        if (k > 0) {
          const y1 = ys[k - 1] + H * (n === 2 ? 0.13 : 0.105);
          const y2 = ys[k] - H * (n === 2 ? 0.13 : 0.105);
          drawArrow(g, W * 0.5, y1, W * 0.5 + 10, (y1 + y2) / 2, W * 0.5, y2, cl((lt - (at - 0.22)) / 0.32), BLUE, 6.5);
        }
        const pb = cl((lt - at) / 0.32);
        if (pb > 0) drawToken(g, tk, W * 0.5, ys[k], W * 0.64, H * (n === 2 ? 0.24 : 0.20), pb, t, imgs, 54);
      });
      return;
    }
    rows.forEach((row, r) => {
      const base = 0.06 + r * (span / Math.max(1, rows.length));
      const rSpan = span / Math.max(1, rows.length);
      const ry = rows.length === 1 ? H * 0.50 : (r === 0 ? H * 0.30 : H * 0.72);
      const n = row.length;
      const stepGap = n <= 1 ? 0 : (rSpan * 0.58) / (n - 1);
      row.forEach((tk, k) => {
        const cx = n === 1 ? W * 0.5 : n === 2 ? (k === 0 ? W * 0.26 : W * 0.74) : W * (0.18 + k * 0.32);
        const at = base + k * stepGap;
        if (k > 0) {
          const px = n === 2 ? W * 0.40 : W * (0.18 + (k - 1) * 0.32) + W * 0.105;
          const qx = cx - (n === 2 ? W * 0.14 : W * 0.105);
          drawArrow(g, px, ry, (px + qx) / 2, ry - 10, qx, ry, cl((lt - (at - 0.22)) / 0.32), BLUE, doc ? 5.5 : 6.5);
        }
        const pb = cl((lt - at) / 0.32);
        if (pb > 0) drawToken(g, tk, cx, ry, W * (n === 2 ? 0.30 : 0.22), H * (rows.length === 2 ? 0.32 : 0.48), pb, t, imgs, doc ? 46 : 58);
      });
    });
    return;
  }

  // 5) TỎA TRÒN (1 đồ vật trung tâm + 2–4 đồ vật vệ tinh tỏa cung)
  if (c.kieu === 'toa_tron') {
    const p0 = cl((lt - 0.05) / 0.32);
    const cy = doc ? H * 0.65 : H * 0.64;
    drawToken(g, its.center, W * 0.5, cy, doc ? W * 0.42 : W * 0.28, doc ? H * 0.22 : H * 0.38, p0, t, imgs);
    const ar = its.around || [], n = ar.length;
    ar.forEach((tk, k) => {
      const at = span * (0.20 + k * (0.68 / Math.max(1, n)));
      const pb = cl((lt - at) / 0.32);
      if (pb <= 0) return;
      const u = n === 1 ? 0.5 : k / (n - 1);
      const ang = doc ? (-Math.PI * 0.84 + u * Math.PI * 0.68) : (-Math.PI * 0.90 + u * Math.PI * 0.80);
      const rx = doc ? W * 0.36 : W * 0.34, ry = doc ? H * 0.30 : H * 0.36;
      const tx = W * 0.5 + Math.cos(ang) * rx, ty = cy + Math.sin(ang) * ry;
      // nét nối cong nhẹ từ tâm ra vệ tinh
      const r0x = W * 0.5 + Math.cos(ang) * (doc ? W * 0.19 : W * 0.14);
      const r0y = cy + Math.sin(ang) * (doc ? H * 0.11 : H * 0.16);
      const r1x = tx - Math.cos(ang) * (doc ? W * 0.12 : W * 0.09);
      const r1y = ty - Math.sin(ang) * (doc ? H * 0.08 : H * 0.12);
      drawArrow(g, r0x, r0y, (r0x + r1x) / 2, (r0y + r1y) / 2 - 12, r1x, r1y, cl((lt - (at - 0.16)) / 0.26), 'rgba(76, 114, 196, 0.55)', 4.2);
      drawToken(g, tk, tx, ty, doc ? W * 0.24 : W * 0.19, doc ? H * 0.13 : H * 0.24, pb, t, imgs, 44);
    });
    return;
  }

  // --- các alias bố cục cũ vẫn hoạt động sạch sẽ ---
  if (c.kieu === 'vong_cung') {
    const p0 = cl((lt - 0.05) / 0.32);
    const pA = cl((lt - span * 0.24) / Math.min(0.5, span * 0.30));
    const pT = cl((lt - span * 0.50) / Math.min(0.5, span * 0.30));
    const bx = W * 0.5, by = doc ? H * 0.60 : H * 0.62, ty = doc ? H * 0.27 : H * 0.22;
    drawToken(g, its.base, bx, by, doc ? W * 0.56 : W * 0.32, doc ? H * 0.26 : H * 0.42, p0, t, imgs);
    const dx = doc ? W * 0.26 : W * 0.15, spanX = doc ? W * 0.42 : W * 0.29, tipGap = doc ? 220 : 270;
    drawArrow(g, bx - dx, by + 10, bx - spanX, (by + ty) * 0.46, bx - tipGap, ty + 14, pA, BLUE, doc ? 5.5 : 6.5);
    drawArrow(g, bx + dx, by + 10, bx + spanX, (by + ty) * 0.46, bx + tipGap, ty + 14, pA, BLUE, doc ? 5.5 : 6.5);
    if (pT > 0) drawToken(g, its.top, bx, ty, W * 0.56, H * 0.18, pT, t, imgs, doc ? 76 : 94);
    return;
  }

  if (c.kieu === 're_nhanh') {
    const p0 = cl((lt - 0.05) / 0.32);
    const bs = its.branches || [];
    if (!doc) {
      drawToken(g, its.root, W * 0.23, H * 0.50, W * 0.30, H * 0.54, p0, t, imgs);
      bs.forEach((tk, k) => {
        const at = span * (0.24 + k * (0.60 / Math.max(1, bs.length)));
        const y = bs.length === 1 ? H * 0.50 : bs.length === 2 ? (k === 0 ? H * 0.28 : H * 0.72) : H * (0.22 + k * 0.28);
        const pa = cl((lt - at) / 0.34), pb = cl((lt - at - 0.22) / 0.32);
        drawArrow(g, W * 0.39, H * 0.50 + (y - H * 0.5) * 0.3, W * 0.53, y + (k === 0 ? -45 : 45), W * 0.65, y, pa, BLUE, 6);
        if (pb > 0) drawToken(g, tk, W * 0.80, y, W * 0.28, H * 0.34, pb, t, imgs, 54);
      });
    } else {
      drawToken(g, its.root, W * 0.5, H * 0.24, W * 0.56, H * 0.24, p0, t, imgs);
      bs.forEach((tk, k) => {
        const at = span * (0.24 + k * (0.60 / Math.max(1, bs.length)));
        const x = bs.length === 1 ? W * 0.5 : (k === 0 ? W * 0.28 : W * 0.72);
        const pa = cl((lt - at) / 0.34), pb = cl((lt - at - 0.22) / 0.32);
        drawArrow(g, W * 0.5 + (x - W * 0.5) * 0.28, H * 0.37, x, H * 0.48, x, H * 0.55, pa, BLUE, 5.5);
        if (pb > 0) drawToken(g, tk, x, H * 0.68, W * 0.40, H * 0.24, pb, t, imgs, 48);
      });
    }
    return;
  }

  if (c.kieu === 'hang_ngang') {
    const ls = its.list || [], n = ls.length;
    ls.forEach((tk, k) => {
      const at = 0.06 + k * (span / Math.max(1, n));
      const pb = cl((lt - at) / (tk.loai === 'chu' ? 0.52 : 0.32));
      if (pb <= 0) return;
      if (!doc || n <= 2) {
        const x = n === 1 ? W * 0.5 : n === 2 ? (k === 0 ? W * 0.29 : W * 0.71) : W * (0.20 + k * 0.30);
        drawToken(g, tk, x, H * 0.50, W * (0.78 / n), H * 0.54, pb, t, imgs, doc ? 50 : 60);
      } else {
        const y = H * (0.22 + k * (0.56 / (n - 1)));
        drawToken(g, tk, W * 0.5, y, W * 0.74, H * 0.22, pb, t, imgs, 52);
      }
    });
    return;
  }

  // 6) ĐƠN THÔNG MINH 3 CHẾ ĐỘ (+ hiệu ứng dau_x / tang_truong)
  const ls = its.list || [];
  const p0 = cl((lt - 0.05) / 0.32);
  const p1 = cl((lt - span * 0.36) / Math.min(0.65, span * 0.38));

  if (ls.length === 2 && isShortStat(ls[0]) && ls[1].loai === 'chu') {
    // Chế độ C: Thẻ con số nổi bật (VD: 80/20 | Tập trung *việc lõi*)
    const cw = doc ? W * 0.84 : W * 0.66, ch = doc ? H * 0.44 : H * 0.58;
    const cx = (W - cw) / 2, cy = (H - ch) / 2;
    const u = ezOut(p0);
    g.save(); g.globalAlpha *= u; g.translate(0, (1 - u) * 14);
    drawCard(g, cx, cy, cw, ch, { radius: 32, accent: RED, dots: true });
    drawRichText(g, ls[0].text, W / 2, cy + ch * 0.38, doc ? 132 : 156, cw * 0.86, p0, 'center', 900, ch * 0.42, { baseColor: RED });
    if (p1 > 0) drawRichText(g, ls[1].text, W / 2, cy + ch * 0.74, doc ? 56 : 64, cw * 0.84, p1, 'center', 800, ch * 0.30);
    g.restore();
  } else if (ls.length >= 2) {
    // Chế độ B: Chia đôi biên tập (16:9 Trái | Phải, 9:16 Trên | Dưới)
    if (!doc) {
      const rIsText = ls[1].loai === 'chu';
      drawToken(g, ls[0], W * 0.28, H * 0.50, W * 0.36, H * 0.60, p0, t, imgs, 84);
      if (p1 > 0) {
        if (rIsText) drawToken(g, ls[1], W * 0.51, H * 0.50, W * 0.44, H * 0.62, p1, t, imgs, 84, { align: 'left' });
        else drawToken(g, ls[1], W * 0.71, H * 0.50, W * 0.38, H * 0.60, p1, t, imgs, 84);
      }
    } else {
      drawToken(g, ls[0], W * 0.50, H * 0.34, W * 0.72, H * 0.34, p0, t, imgs, 74);
      if (p1 > 0) drawToken(g, ls[1], W * 0.50, H * 0.68, W * 0.84, H * 0.30, p1, t, imgs, 84);
    }
  } else if (ls[0]) {
    // Chế độ A: 1 đồ vật/ý chính căn giữa nổi bật
    drawToken(g, ls[0], W * 0.50, H * 0.50, doc ? W * 0.68 : W * 0.46, doc ? H * 0.48 : H * 0.62, p0, t, imgs, doc ? 78 : 96);
  }

  if (its.fx === 'dau_x') {
    const px = cl((lt - span * 0.44) / 0.36);
    if (px > 0) drawRedX(g, W * 0.5, H * 0.5, Math.min(W, H) * 0.28, px);
  } else if (its.fx === 'tang_truong') {
    const pg = cl((lt - span * 0.42) / 0.42);
    if (pg > 0) drawGreenUp(g, W, H, pg);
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

// ---------------- vẽ khung hình hoàn chỉnh (cross-dissolve 0.22s + trượt nhẹ 14px, không blur nặng CPU) ----------------
function draw(ctx, tl, t, opts = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  _g = ctx; _seed = 7919;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(getPaper(W, H), 0, 0);
  if (!tl || !tl.canh.length) return;

  let idx = tl.canh.length - 1;
  for (let i = 0; i < tl.canh.length; i++) if (t < tl.canh[i].t1) { idx = i; break; }
  const c = tl.canh[idx];
  const TRANS = 0.22;
  const into = t - c.t0, left = c.t1 - t;

  if (idx > 0 && into < TRANS) {
    const u = ezOut(into / TRANS);
    ctx.save(); ctx.globalAlpha = 1 - u; ctx.translate(0, -14 * u);
    renderScene(ctx, tl.canh[idx - 1], tl.canh[idx - 1].t1 - 0.02, W, H, opts.imgs);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = u; ctx.translate(0, 14 * (1 - u));
    renderScene(ctx, c, t, W, H, opts.imgs);
    ctx.restore();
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
    // ưu tiên đồ vật tích cực: tâm toa_tron, cảnh don không có dau_x, kết quả quy_trinh, cột Đúng của so_sanh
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
  _g = ctx; _seed = 77;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(getPaper(W, H), 0, 0);
  const doc = H > W;
  const title = (tl && tl.kb && tl.kb.ten) || 'Sổ Tay Vẽ Tay';
  const hero = findHeroObject(tl, opts.imgs);

  // dải màu điểm nhấn mảnh phía trên
  ctx.fillStyle = RED;
  ctx.fillRect(0, 0, W * 0.35, 12);
  ctx.fillStyle = GOLD;
  ctx.fillRect(W * 0.35, 0, W * 0.30, 12);
  ctx.fillStyle = TEAL;
  ctx.fillRect(W * 0.65, 0, W * 0.35, 12);

  const styledTitle = /\*|==/.test(title) ? title : title.replace(/^(\S+(?:\s+\S+)?)/, '*$1*');
  if (!doc) {
    if (hero) {
      drawCard(ctx, W * 0.06, H * 0.14, W * 0.36, H * 0.72, { radius: 32, accent: TEAL, dots: true });
      drawToken(ctx, hero, W * 0.24, H * 0.52, W * 0.30, H * 0.54, 1, 0.5, opts.imgs);
      const m = drawRichText(ctx, styledTitle, W * 0.47, H * 0.49, 90, W * 0.47, 1, 'left', 900, H * 0.62);
      drawUnderline(ctx, W * 0.47 + Math.min(m.width, W * 0.34) * 0.45, H * 0.49 + m.height / 2 + 26, Math.min(m.width * 0.7, W * 0.32), 1, GOLD);
    } else {
      const m = drawRichText(ctx, styledTitle, W * 0.50, H * 0.49, 102, W * 0.80, 1, 'center', 900, H * 0.56);
      drawUnderline(ctx, W * 0.50, H * 0.49 + m.height / 2 + 26, Math.min(m.width * 0.55, W * 0.36), 1, RED);
    }
  } else {
    const m = drawRichText(ctx, styledTitle, W * 0.50, hero ? H * 0.26 : H * 0.48, 84, W * 0.84, 1, 'center', 900, H * 0.30);
    drawUnderline(ctx, W * 0.50, (hero ? H * 0.26 : H * 0.48) + m.height / 2 + 24, Math.min(m.width * 0.55, W * 0.44), 1, RED);
    if (hero) {
      drawCard(ctx, W * 0.12, H * 0.44, W * 0.76, H * 0.42, { radius: 32, accent: TEAL, dots: true });
      drawToken(ctx, hero, W * 0.50, H * 0.66, W * 0.62, H * 0.32, 1, 0.5, opts.imgs);
    }
  }
}

const tuDien = () => ({
  do_vat: [...OBJECTS],
  meta: OBJECT_META,
  nhom: OBJECT_GROUPS,
  nhan_vi: OBJECT_VI,
  mo_ta: { ...OBJECT_DESCS },
  bo_cuc: ['tiêu đề', 'đơn', 'so sánh', 'quy trình', 'tỏa tròn', 'danh sách'],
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
