// Máy vẽ Giấy cổ (phong cách Stay Growth): nền giấy cổ, người que nét chì động, từ khóa nhấn đỏ, hòa trộn mực multiply.
// Chạy giống hệt nhau trên trình duyệt (xem thử trực tiếp) và Playwright (dựng MP4 ngang 16:9 / dọc 9:16).
(() => {
const INK = '#161310', RED = '#DC1E26', GREEN = '#179E48', BLUE = '#235EC2', MUTED = '#5B4A38';
const F_BOLD = '"GC Chu", Montserrat, "Segoe UI", system-ui, sans-serif';
const F_HAND = '"GC Tay", "Patrick Hand", cursive, sans-serif';

const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ez = x => { x = cl(x); return x * x * (3 - 2 * x); };
const ezOut = x => { x = cl(x); return 1 - (1 - x) ** 3; };
const spring = x => { x = cl(x); if (x <= 0) return 0; if (x >= 1) return 1; return x < 0.65 ? 1.07 * ezOut(x / 0.65) : 1.07 - 0.07 * ez((x - 0.65) / 0.35); };
const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const srng = seed => { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// ---------------- nền giấy cổ (cache theo kích thước) ----------------
const BG_CACHE = new Map();
function getParchment(W, H) {
  const key = W + 'x' + H;
  if (BG_CACHE.has(key)) return BG_CACHE.get(key);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  // 1) chuyển sắc giấy cổ sáng ấm ở tâm -> nâu cháy ở 4 góc
  const rad = g.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.08, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.58);
  rad.addColorStop(0, '#F5E7CB');
  rad.addColorStop(0.45, '#E9D2AA');
  rad.addColorStop(0.78, '#D2AF7C');
  rad.addColorStop(1, '#AE8049');
  g.fillStyle = rad; g.fillRect(0, 0, W, H);
  // 2) loang màu giấy tự nhiên (2 tầng nhiễu mờ phóng to)
  const mkCloud = (cw, ch, seed, alpha) => {
    const n = document.createElement('canvas'); n.width = cw; n.height = ch;
    const ng = n.getContext('2d'), id = ng.createImageData(cw, ch), R = srng(seed);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = R();
      id.data[i] = 175 + v * 70; id.data[i + 1] = 140 + v * 65; id.data[i + 2] = 95 + v * 55; id.data[i + 3] = Math.round(alpha * 255);
    }
    ng.putImageData(id, 0, 0);
    g.save(); g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true; g.drawImage(n, 0, 0, W, H); g.restore();
  };
  mkCloud(32, 20, 101, 0.22);
  mkCloud(110, 70, 207, 0.14);
  // 3) sợi giấy mịn và chấm tuổi giấy
  const R = srng(909);
  g.save(); g.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 420; i++) {
    const x = R() * W, y = R() * H, len = 10 + R() * 44, ang = R() * Math.PI * 2;
    g.strokeStyle = `rgba(120,82,42,${0.03 + R() * 0.05})`; g.lineWidth = 0.8 + R() * 1.1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = R() > 0.35 ? `rgba(110,72,32,${0.04 + R() * 0.07})` : `rgba(255,246,226,${0.06 + R() * 0.08})`;
    const r = 0.8 + R() * 2.4; g.beginPath(); g.arc(R() * W, R() * H, r, 0, 7); g.fill();
  }
  // 4) viền tối nhẹ kiểu vignette 4 góc
  const vig = g.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.35, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.56);
  vig.addColorStop(0, 'rgba(90,52,18,0)');
  vig.addColorStop(0.72, 'rgba(90,52,18,0.06)');
  vig.addColorStop(1, 'rgba(72,38,10,0.28)');
  g.fillStyle = vig; g.fillRect(0, 0, W, H);
  g.restore();
  BG_CACHE.set(key, c);
  return c;
}

// ---------------- nét vẽ tay rung nhẹ (6fps line boil) ----------------
let _g, _boil = 0, _seed = 1;
const jn = (amp = 1.6) => { _seed = (Math.imul(_seed, 1664525) + 1013904223) >>> 0; return ((_seed / 4294967296) - 0.5) * 2 * amp; };
function setStroke(w = 4.2, col = INK) { _g.strokeStyle = col; _g.lineWidth = w; _g.lineCap = 'round'; _g.lineJoin = 'round'; }

function wLine(x1, y1, x2, y2, w = 4.2, col = INK, amp = 1.5) {
  setStroke(w, col);
  const mx = (x1 + x2) / 2 + jn(amp * 1.4), my = (y1 + y2) / 2 + jn(amp * 1.4);
  _g.beginPath(); _g.moveTo(x1 + jn(amp * 0.6), y1 + jn(amp * 0.6)); _g.quadraticCurveTo(mx, my, x2 + jn(amp * 0.6), y2 + jn(amp * 0.6)); _g.stroke();
}
function wPoly(pts, w = 4.2, col = INK, close = false, fill = null, amp = 1.2) {
  if (!pts.length) return;
  _g.beginPath();
  _g.moveTo(pts[0][0] + jn(amp), pts[0][1] + jn(amp));
  for (let i = 1; i < pts.length; i++) _g.lineTo(pts[i][0] + jn(amp), pts[i][1] + jn(amp));
  if (close) _g.closePath();
  if (fill) { _g.fillStyle = fill; _g.fill(); }
  if (w > 0) { setStroke(w, col); _g.stroke(); }
}
function wOval(cx, cy, rx, ry, w = 4.2, col = INK, fill = null, amp = 1.1) {
  const N = 28; _g.beginPath();
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2;
    const x = cx + (rx + jn(amp)) * Math.cos(a), y = cy + (ry + jn(amp)) * Math.sin(a);
    i === 0 ? _g.moveTo(x, y) : _g.lineTo(x, y);
  }
  _g.closePath();
  if (fill) { _g.fillStyle = fill; _g.fill(); }
  if (w > 0) { setStroke(w, col); _g.stroke(); }
}
function wBox(x, y, w, h, lw = 3.8, col = INK, fill = null, amp = 1.1) {
  wPoly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], lw, col, true, fill, amp);
}

// mũi tên cong vẽ dần theo tiến độ 0..1
function drawArrow(g, x1, y1, cx, cy, x2, y2, prog, col = INK, lw = 6) {
  const p = ez(prog); if (p <= 0.01) return;
  const N = Math.max(4, Math.round(36 * p));
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  let px = x1, py = y1, lx = x1, ly = y1;
  for (let i = 0; i <= N; i++) {
    const u = (i / 36) * (p * 36 / N);
    const uu = Math.min(p, i / 36);
    const x = (1 - uu) * (1 - uu) * x1 + 2 * (1 - uu) * uu * cx + uu * uu * x2;
    const y = (1 - uu) * (1 - uu) * y1 + 2 * (1 - uu) * uu * cy + uu * uu * y2;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    if (i === N - 1) { px = x; py = y; }
    lx = x; ly = y;
  }
  g.stroke();
  if (p > 0.72) {
    const hp = ezOut((p - 0.72) / 0.28), ang = Math.atan2(ly - py, lx - px), sz = 24 * hp;
    g.beginPath();
    g.moveTo(lx + sz * Math.cos(ang + 2.55), ly + sz * Math.sin(ang + 2.55));
    g.lineTo(lx, ly);
    g.lineTo(lx + sz * Math.cos(ang - 2.55), ly + sz * Math.sin(ang - 2.55));
    g.stroke();
  }
  g.restore();
}

// dấu X đỏ quẹt đậm kiểu Stay Growth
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

// 2 mũi tên xanh tăng trưởng hai bên (giây 00:17 video mẫu)
function drawGreenUp(g, W, H, prog) {
  const p = ezOut(prog); if (p <= 0) return;
  const xs = W > H ? [W * 0.16, W * 0.84] : [W * 0.13, W * 0.87];
  const y0 = H * 0.72, y1 = H * 0.28, curY = y0 + (y1 - y0) * p;
  g.save(); g.strokeStyle = GREEN; g.fillStyle = GREEN; g.lineWidth = W > H ? 15 : 13; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const x of xs) {
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x, curY + 20); g.stroke();
    const hs = (W > H ? 36 : 30) * Math.min(1, p * 1.4);
    g.beginPath(); g.moveTo(x, curY - hs * 0.4); g.lineTo(x - hs * 0.8, curY + hs * 0.9); g.lineTo(x + hs * 0.8, curY + hs * 0.9); g.closePath(); g.fill();
  }
  g.restore();
}

// ---------------- chữ nhấn đỏ (*từ khóa*) gõ từng ký tự ----------------
function parseRich(str) {
  const s = String(str || '').trim();
  const segs = [];
  if (/\*[^*]+\*/.test(s)) {
    const rx = /\*([^*]+)\*/g; let last = 0, m;
    while ((m = rx.exec(s))) {
      if (m.index > last) segs.push({ t: s.slice(last, m.index), red: false });
      segs.push({ t: m[1], red: true });
      last = rx.lastIndex;
    }
    if (last < s.length) segs.push({ t: s.slice(last), red: false });
  } else if (s.length) {
    // không có dấu * -> mặc định tô đỏ chữ cái đầu tiên giống phong cách Stay Growth (Things, Myth, Story)
    const m = s.match(/^([•\-\s]*)(\S)(.*)$/);
    if (m) {
      if (m[1]) segs.push({ t: m[1], red: false });
      segs.push({ t: m[2], red: true });
      if (m[3]) segs.push({ t: m[3], red: false });
    } else segs.push({ t: s, red: false });
  }
  return segs;
}

function drawRichText(g, text, cx, cy, size, maxW, prog = 1, align = 'center', weight = 800) {
  const segs = parseRich(text);
  const chars = [];
  for (const sg of segs) for (const ch of [...sg.t]) chars.push({ ch, red: sg.red });
  if (!chars.length) return { w: 0, h: 0 };
  // tự hạ cỡ chữ nếu 1 từ dài vượt maxW
  let sz = size;
  g.font = `${weight} ${sz}px ${F_BOLD}`;
  const full = chars.map(c => c.ch).join('');
  // tách dòng theo từ nhưng giữ màu từng ký tự
  const buildLines = s_ => {
    g.font = `${weight} ${s_}px ${F_BOLD}`;
    const tokens = []; let cur = [];
    for (const c of chars) {
      if (c.ch === ' ') { if (cur.length) tokens.push(cur); tokens.push([c]); cur = []; }
      else cur.push(c);
    }
    if (cur.length) tokens.push(cur);
    const lines = []; let line = [];
    for (const tk of tokens) {
      const test = [...line, ...tk].map(x => x.ch).join('');
      if (line.length && g.measureText(test.trim()).width > maxW && tk[0].ch !== ' ') {
        lines.push(line); line = tk;
      } else {
        if (!line.length && tk[0].ch === ' ') continue;
        line = [...line, ...tk];
      }
    }
    if (line.length) lines.push(line);
    return lines;
  };
  let lines = buildLines(sz);
  while (lines.length > 3 && sz > 32) { sz -= 6; lines = buildLines(sz); }
  const totalChars = lines.reduce((a, l) => a + l.length, 0);
  const showN = prog >= 0.999 ? totalChars : Math.max(1, Math.ceil(cl(prog) * totalChars));
  const lh = sz * 1.24, totalH = lines.length * lh;
  g.save();
  g.font = `${weight} ${sz}px ${F_BOLD}`;
  g.textBaseline = 'middle'; g.textAlign = 'left';
  let drawn = 0, maxLineW = 0;
  for (let li = 0; li < lines.length; li++) {
    const ln = lines[li];
    const lineStr = ln.map(c => c.ch).join('').replace(/\s+$/, '');
    const lw = g.measureText(lineStr).width;
    maxLineW = Math.max(maxLineW, lw);
    let x = align === 'left' ? cx : align === 'right' ? cx - lw : cx - lw / 2;
    const y = cy - totalH / 2 + (li + 0.5) * lh;
    for (let ci = 0; ci < ln.length; ci++) {
      if (drawn >= showN) break;
      const c = ln[ci];
      g.fillStyle = c.red ? RED : INK;
      g.fillText(c.ch, x, y);
      x += g.measureText(c.ch).width;
      drawn++;
    }
  }
  g.restore();
  return { w: maxLineW, h: totalH };
}

// ---------------- vẽ người que nét chì động ----------------
function drawHead(cx, cy, r, mood = 'cuoi', dir = 1, t = 0) {
  wOval(cx, cy, r, r * 0.98, 4.0, INK, 'rgba(246,232,204,0.38)');
  // 2 cọng tóc nghịch ngợm đặc trưng của Stay Growth
  const tw = Math.sin(t * 3) * 1.5;
  wLine(cx - r * 0.12, cy - r * 0.95, cx - r * 0.32 + tw, cy - r * 1.28, 3.0);
  wLine(cx + r * 0.08, cy - r * 0.96, cx + r * 0.24 + tw, cy - r * 1.25, 3.0);
  const ex = dir * r * 0.14;
  // mắt
  _g.fillStyle = INK;
  if (mood === 'buon' || mood === 'chan') {
    wLine(cx - r * 0.3 + ex, cy - r * 0.08, cx - r * 0.1 + ex, cy - r * 0.15, 3.2);
    wLine(cx + r * 0.12 + ex, cy - r * 0.15, cx + r * 0.32 + ex, cy - r * 0.08, 3.2);
    _g.beginPath(); _g.arc(cx - r * 0.2 + ex, cy - r * 0.02, 3.5, 0, 7); _g.arc(cx + r * 0.22 + ex, cy - r * 0.02, 3.5, 0, 7); _g.fill();
  } else if (mood === 'quyet_tam' || mood === 'tuc') {
    wLine(cx - r * 0.34 + ex, cy - r * 0.26, cx - r * 0.06 + ex, cy - r * 0.14, 3.5);
    wLine(cx + r * 0.34 + ex, cy - r * 0.26, cx + r * 0.06 + ex, cy - r * 0.14, 3.5);
    _g.beginPath(); _g.arc(cx - r * 0.2 + ex, cy - r * 0.02, 4.2, 0, 7); _g.arc(cx + r * 0.2 + ex, cy - r * 0.02, 4.2, 0, 7); _g.fill();
  } else if (mood === 'thien') {
    setStroke(3.2, INK);
    _g.beginPath(); _g.arc(cx - r * 0.2, cy - r * 0.05, r * 0.13, 0.2, Math.PI - 0.2); _g.stroke();
    _g.beginPath(); _g.arc(cx + r * 0.2, cy - r * 0.05, r * 0.13, 0.2, Math.PI - 0.2); _g.stroke();
  } else {
    // lông mày nhẹ + mắt tròn có hồn
    setStroke(2.6, INK);
    _g.beginPath(); _g.arc(cx - r * 0.22 + ex, cy - r * 0.22, r * 0.12, Math.PI * 1.15, Math.PI * 1.85); _g.stroke();
    _g.beginPath(); _g.arc(cx + r * 0.22 + ex, cy - r * 0.22, r * 0.12, Math.PI * 1.15, Math.PI * 1.85); _g.stroke();
    const blink = (t % 3.6) > 3.48;
    if (blink) {
      wLine(cx - r * 0.28 + ex, cy - r * 0.05, cx - r * 0.14 + ex, cy - r * 0.05, 3);
      wLine(cx + r * 0.14 + ex, cy - r * 0.05, cx + r * 0.28 + ex, cy - r * 0.05, 3);
    } else {
      _g.beginPath(); _g.ellipse(cx - r * 0.2 + ex, cy - r * 0.05, 4.2, 5.5, 0, 0, 7); _g.fill();
      _g.beginPath(); _g.ellipse(cx + r * 0.2 + ex, cy - r * 0.05, 4.2, 5.5, 0, 0, 7); _g.fill();
    }
  }
  // miệng
  setStroke(3.4, INK);
  if (mood === 'buon') {
    _g.beginPath(); _g.arc(cx + ex, cy + r * 0.44, r * 0.24, Math.PI * 1.18, Math.PI * 1.82); _g.stroke();
  } else if (mood === 'ngac_nhien' || mood === 'thac_mac') {
    wOval(cx + ex, cy + r * 0.34, r * 0.12, r * 0.15, 3.2, INK);
  } else if (mood === 'quyet_tam' || mood === 'tuc') {
    wLine(cx - r * 0.22 + ex, cy + r * 0.34, cx + r * 0.22 + ex, cy + r * 0.30, 3.5);
  } else if (mood === 'chan') {
    wLine(cx - r * 0.2 + ex, cy + r * 0.34, cx + r * 0.2 + ex, cy + r * 0.34, 3.2);
  } else {
    _g.beginPath(); _g.arc(cx + ex, cy + r * 0.14, r * 0.34, 0.22, Math.PI - 0.22); _g.stroke();
  }
}

function drawStick(cx, cy, s, pose = 'chi_phai', t = 0, extra = '') {
  _g.save(); _g.translate(cx, cy); _g.scale(s, s);
  const bob = Math.sin(t * 2.8) * 3, sway = Math.sin(t * 2.1) * 4;
  if (pose === 'chi_trai') { _g.scale(-1, 1); pose = 'chi_phai'; }

  if (pose === 'chi_phai') {
    // Đứng chống hông 1 tay, tay kia đưa ra giới thiệu (đúng 00:01 video mẫu)
    drawHead(0, -135 + bob, 40, 'cuoi', 1, t);
    wLine(0, -95 + bob, 0, 22, 4.4);
    // chân
    wLine(0, 22, -26, 152, 4.4); wLine(-26, 152, -46, 154, 4.2);
    wLine(0, 22, 24, 152, 4.4); wLine(24, 152, 46, 154, 4.2);
    // tay trái chống hông
    wLine(0, -68 + bob, -56, -24 + bob, 4.2); wLine(-56, -24 + bob, -6, 12, 4.2);
    // tay phải đưa ra chỉ
    const py = -52 + Math.sin(t * 3.5) * 6;
    wLine(0, -68 + bob, 56, py + 12, 4.2); wLine(56, py + 12, 122, py - 4, 4.2);
    wLine(122, py - 4, 138, py - 8, 3.6); wLine(122, py - 4, 134, py + 6, 3.2);
  } else if (pose === 'doc_sach') {
    // Ngồi đọc sách chăm chú (00:06)
    drawHead(0, -70 + bob * 0.7, 42, 'cuoi', 0, t);
    wLine(-34, -32, -42, 46, 4.2); wLine(34, -32, 42, 46, 4.2);
    // cuốn sách mở
    wPoly([[-105, -24], [-6, -12], [-6, 68], [-94, 54]], 4.0, INK, true, '#F5E7CB');
    wPoly([[105, -24], [6, -12], [6, 68], [94, 54]], 4.0, INK, true, '#F5E7CB');
    wLine(0, -10, 0, 68, 3.6);
    for (let i = 0; i < 3; i++) { wLine(-82, 2 + i * 16, -22, 10 + i * 16, 2.2); wLine(22, 10 + i * 16, 82, 2 + i * 16, 2.2); }
    wLine(-132, 68, 132, 68, 4.4);
  } else if (pose === 'viet_bai') {
    // Cúi xuống bàn viết bài (00:07)
    drawHead(8, -72 + bob * 0.6, 40, 'quyet_tam', -1, t);
    wLine(8, -32, 6, 52, 4.4);
    const wx = -54 + Math.sin(t * 14) * 8, wy = 44 + Math.cos(t * 14) * 4;
    wLine(6, -10, -48, 8, 4.2); wLine(-48, 8, wx, wy, 4.2);
    wLine(wx, wy, wx - 16, wy - 24, 3.6); // cây bút
    wLine(6, -10, 52, 24, 4.2); wLine(52, 24, 24, 54, 4.2);
    wPoly([[-98, 48], [62, 48], [84, 72], [-76, 72]], 3.6, INK, true, '#F5E7CB');
    wLine(-136, 72, 136, 72, 4.4);
  } else if (pose === 'hoc_ban') {
    // Bàn học chất chồng sách + đèn bàn (00:43)
    wBox(-145, 22, 290, 122, 4.0, INK, '#EAD6B3');
    wLine(-132, 144, -132, 162, 4.4); wLine(132, 144, 132, 162, 4.4);
    // chồng sách trái & phải
    for (let i = 0; i < 4; i++) wBox(-132 + (i % 2) * 4, 2 - i * 20, 62, 19, 3.0, INK, '#F5E7CB');
    for (let i = 0; i < 3; i++) wBox(72 - (i % 2) * 4, 2 - i * 20, 60, 19, 3.0, INK, '#F5E7CB');
    // đèn bàn
    wLine(-70, 22, -70, -58, 3.8); wLine(-70, -58, -38, -72, 3.8);
    wPoly([[-48, -78], [-20, -64], [-34, -44], [-58, -56]], 3.4, INK, true, '#F5E7CB');
    // người ngồi học
    drawHead(4, -56 + bob * 0.6, 34, 'cuoi', 0, t);
    wLine(4, -22, 4, 22, 4.0);
    wLine(4, -8, -28, 16, 3.6); wLine(4, -8, 36, 16, 3.6);
    wPoly([[-44, 4], [4, 12], [52, 4], [44, 22], [-36, 22]], 3.2, INK, true, '#F5E7CB');
  } else if (pose === 'may_tinh') {
    // Ngồi ghế chỉ vào màn hình máy tính có biểu tượng lặp lại (00:15)
    wBox(-128, -92, 134, 92, 4.0, INK, '#F5E7CB');
    wLine(-62, 0, -62, 26, 4.2); wLine(-88, 26, -36, 26, 4.2);
    // biểu tượng mũi tên xoay tròn trên màn hình
    _g.save(); _g.translate(-61, -46); _g.rotate(t * 1.4);
    setStroke(4.2, INK);
    _g.beginPath(); _g.arc(0, 0, 24, 0.3, Math.PI * 1.2); _g.stroke();
    _g.beginPath(); _g.arc(0, 0, 24, Math.PI + 0.3, Math.PI * 2.2); _g.stroke();
    _g.restore();
    // bàn
    wLine(-145, 28, 46, 28, 4.4); wLine(-134, 28, -134, 142, 4.2); wLine(34, 28, 34, 142, 4.2);
    // ghế & người
    wBox(64, -36, 56, 108, 3.6, INK, '#EAD6B3');
    wLine(92, 72, 92, 142, 4.2); wLine(62, 142, 122, 142, 4.2);
    drawHead(66, -78 + bob * 0.6, 36, 'cuoi', -1, t);
    wLine(66, -42, 66, 56, 4.4);
    wLine(66, 56, 22, 76, 4.2); wLine(22, 76, 22, 142, 4.2);
    wLine(66, -24, 8, -32 + sway * 0.5, 4.0); // chỉ vào màn hình
  } else if (pose === 'da_man_hinh') {
    // Ngồi quay lưng trước 6 màn hình biểu đồ phân tích (00:16)
    const ms = [[-136, -124], [-42, -124], [52, -124], [-136, -42], [-42, -42], [52, -42]];
    ms.forEach(([mx, my], idx) => {
      wBox(mx, my, 84, 70, 3.6, INK, '#F5E7CB');
      if (idx % 3 === 0) wPoly([[mx + 8, my + 52], [mx + 26, my + 30], [mx + 44, my + 42], [mx + 62, my + 18], [mx + 76, my + 24]], 2.6);
      else if (idx % 3 === 1) { for (let k = 0; k < 5; k++) wBox(mx + 12 + k * 13, my + 54 - (14 + ((k * 17 + idx * 9) % 34)), 8, 14 + ((k * 17 + idx * 9) % 34), 2, INK, INK); }
      else { wOval(mx + 42, my + 35, 22, 22, 2.4); wLine(mx + 20, my + 35, mx + 64, my + 35, 2); wLine(mx + 42, my + 13, mx + 42, my + 57, 2); }
    });
    wLine(-160, 44, 160, 44, 4.4); wLine(-140, 44, -140, 144, 4.2); wLine(140, 44, 140, 144, 4.2);
    // ghế xoay nhìn từ sau + đầu người
    wOval(0, -14 + bob * 0.4, 28, 28, 3.6, INK, '#F2E2C4');
    wBox(-36, 12, 72, 92, 4.0, INK, '#EAD6B3');
    wLine(0, 104, 0, 142, 4.4); wLine(-36, 142, 36, 142, 4.2);
  } else if (pose === 'leo_thang') {
    // Leo bậc thang hướng tới rương kho báu (00:12)
    for (let i = 0; i < 5; i++) {
      const sx = -110 + i * 44, sy = 115 - i * 38;
      wLine(sx, sy, sx + 48, sy, 3.8); wLine(sx + 48, sy, sx + 48, sy - 38, 3.8);
    }
    // rương kho báu trên đỉnh
    wBox(96, -124, 58, 42, 3.6, INK, '#E4C280'); wLine(96, -104, 154, -104, 3.2); wBox(120, -108, 10, 12, 2.4, INK, '#F5E7CB');
    // người đang bước lên
    const step = (t * 2.2) % 1;
    const ux = -42 + Math.sin(step * Math.PI) * 10, uy = 6 - Math.sin(step * Math.PI) * 10;
    drawHead(ux, uy - 78, 26, 'quyet_tam', 1, t);
    wLine(ux, uy - 52, ux - 6, uy + 14, 3.8);
    wLine(ux - 6, uy + 14, ux - 30, uy + 62, 3.8); wLine(ux - 6, uy + 14, ux + 24, uy + 34, 3.8); wLine(ux + 24, uy + 34, ux + 20, uy + 58, 3.8);
    wLine(ux - 2, uy - 34, ux + 28, uy - 12, 3.6); wLine(ux - 2, uy - 34, ux - 28, uy - 8, 3.6);
  } else if (pose === 'dao_kho_bau') {
    // Đào được rương kho báu giơ cao ăn mừng (00:14)
    wLine(-130, 134, 130, 134, 4.0);
    // cây xẻng cắm bên trái
    wLine(-86, 132, -98, 42, 3.8); wPoly([[-104, 114], [-72, 114], [-86, 140]], 3.2, INK, true, '#E5D3B3');
    // người nâng rương trên đầu
    drawHead(18, -32 + bob, 32, 'cuoi', 0, t);
    wLine(18, 0 + bob, 18, 66, 4.2);
    wLine(18, 66, -12, 134, 4.2); wLine(18, 66, 48, 134, 4.2);
    wLine(18, 16 + bob, -34, -44 + bob, 4.0); wLine(-34, -44 + bob, -20, -76 + bob, 4.0);
    wLine(18, 16 + bob, 70, -44 + bob, 4.0); wLine(70, -44 + bob, 56, -76 + bob, 4.0);
    wBox(-28, -126 + bob, 92, 54, 4.0, INK, '#E4C280'); wLine(-28, -100 + bob, 64, -100 + bob, 3.4);
  } else if (pose === 'hai_nguoi_ghep') {
    // Hai người que ghép 2 mảnh ghép lại với nhau (00:18)
    const gap = Math.max(0, 18 - Math.sin(t * 2.2) * 14);
    for (const side of [-1, 1]) {
      const px = side * (96 + gap * 0.5);
      drawHead(px, -96 + bob * side, 32, 'cuoi', -side, t);
      wLine(px, -64, px, 42, 4.2);
      wLine(px, 42, px - 22, 136, 4.2); wLine(px, 42, px + 22, 136, 4.2);
      wLine(px, -40, px - side * 44, -22, 4.0); wLine(px, -24, px - side * 44, 18, 4.0);
      // mảnh ghép
      const bx = side < 0 ? -56 - gap * 0.5 : 4 + gap * 0.5;
      wBox(bx, -42, 52, 74, 3.8, INK, '#F5E7CB');
    }
    wOval(0, -5, 13, 13, 3.4, INK, '#F5E7CB');
  } else if (pose === 'hai_nguoi_dna') {
    // Hai người quan sát chuỗi DNA lớn (00:08)
    drawHead(-110, -76 + bob, 28, 'cuoi', 1, t); wLine(-110, -48, -110, 52, 4); wLine(-110, 52, -126, 138, 4); wLine(-110, 52, -94, 138, 4); wLine(-110, -28, -56, -42, 3.8);
    drawHead(-44, -68 - bob * 0.6, 28, 'ngac_nhien', 1, t); wLine(-44, -40, -44, 52, 4); wLine(-44, 52, -60, 138, 4); wLine(-44, 52, -28, 138, 4); wLine(-44, -20, 8, -48, 3.8);
    drawIcon('dna', 74, -10, 0.95, t);
  } else if (pose === 'lop_hoc') {
    // Cô giáo chỉ bảng khiển trách lớp học (00:24)
    wBox(-120, -108, 224, 128, 3.8, INK, '#F5E7CB');
    drawHead(34, -46 + bob, 28, 'tuc', -1, t);
    wLine(34, -18, 34, 72, 4.0); wLine(34, 72, 16, 132, 4.0); wLine(34, 72, 52, 132, 4.0);
    wLine(34, 0, -44, 18 + sway, 4.0);
    for (const sx of [-110, -68, 96]) {
      drawHead(sx, 54, 18, 'buon', 1, t); wBox(sx - 20, 74, 40, 48, 3.0, INK, '#EAD6B3');
    }
  } else if (pose === 'buon_ghe') {
    // Người buồn co gối ngồi trên ghế xoay (00:24)
    wBox(22, -46, 20, 118, 3.6, INK, '#EAD6B3'); wBox(-46, 62, 86, 18, 3.6, INK, '#EAD6B3');
    wLine(-4, 80, -4, 136, 4.2); wLine(-36, 136, 28, 136, 4.2);
    drawHead(-8, -76 + bob * 0.5, 36, 'buon', -1, t);
    wLine(0, -40, 6, 54, 4.2);
    wLine(6, 54, -44, 4, 4.2); wLine(-44, 4, -26, 60, 4.2);
    wLine(2, -16, -42, 8, 4.0);
  } else if (pose === 'quyet_tam') {
    // Ngồi đọc sách kiên định giơ biển (00:26)
    const signTxt = extra || '*Tôi* Sẽ Làm Được!';
    wBox(-106, -158 + bob * 0.5, 212, 62, 3.8, INK, '#F5E7CB');
    drawRichText(_g, signTxt, 0, -127 + bob * 0.5, 28, 192, 1, 'center', 800);
    wLine(0, -96 + bob * 0.5, 0, -30, 3.6);
    drawHead(-10, -56, 34, 'quyet_tam', 1, t);
    wLine(-10, -22, -10, 64, 4.2);
    wLine(-10, 64, 34, 72, 4.2); wLine(34, 72, 34, 136, 4.2);
    wLine(-10, -4, -52, 22, 4.0); wLine(-10, -4, 24, -44, 3.8);
    // ghế
    wLine(-48, -16, -48, 136, 3.8); wLine(-48, 66, 26, 66, 3.8); wLine(18, 66, 18, 136, 3.8);
    // quyển sách đang cầm
    wPoly([[-92, 16], [-38, 28], [-44, 78], [-98, 64]], 3.4, INK, true, '#F5E7CB');
  } else if (pose === 'giang_bang') {
    // Đứng chỉ vào bảng trắng viết từ khóa (00:29)
    const boardTxt = extra || 'THÀNH CÔNG';
    wBox(-22, -122, 206, 138, 4.2, INK, 'rgba(248,236,212,0.22)');
    drawRichText(_g, boardTxt, 81, -53, 38, 182, 1, 'center', 800);
    // ghế & người
    drawHead(-96, -74 + bob, 32, 'cuoi', 1, t);
    wLine(-96, -42, -96, 42, 4.2); wLine(-96, 42, -112, 118, 4.0); wLine(-96, 42, -80, 118, 4.0);
    wLine(-96, -20, 40, -62 + sway * 0.6, 3.6); // que chỉ
    wLine(-124, 118, -68, 118, 4.0); wLine(-118, 118, -118, 166, 3.8); wLine(-74, 118, -74, 166, 3.8);
  } else if (pose === 'nhun_vai') {
    // Nhún vai cân nhắc 2 lựa chọn (00:31)
    drawHead(0, -108 + bob, 42, 'cuoi', 0, t);
    wLine(0, -66 + bob, 0, 62, 4.4); wLine(0, 62, -28, 154, 4.4); wLine(0, 62, 28, 154, 4.4);
    const l = Math.sin(t * 2.5) * 10;
    wLine(0, -34, -76, -8 + l, 4.2); wLine(-76, -8 + l, -124, -22 + l, 4.2);
    wLine(0, -34, 76, -8 - l, 4.2); wLine(76, -8 - l, 124, -22 - l, 4.2);
  } else if (pose === 'soi_kinh') {
    // Soi kính lúp kiểm tra tài liệu (00:34)
    wPoly([[-112, -98], [-12, -78], [-32, 62], [-132, 42]], 3.6, INK, true, '#F5E7CB');
    for (let i = 0; i < 4; i++) wLine(-102, -62 + i * 24, -36, -48 + i * 24, 2.4);
    drawHead(56, -88 + bob, 36, 'thac_mac', -1, t);
    wLine(56, -52, 56, 52, 4.2); wLine(56, 52, 32, 146, 4.2); wLine(56, 52, 78, 146, 4.2);
    const mx = -36 + Math.sin(t * 2.6) * 12, my = -16 + Math.cos(t * 2.6) * 10;
    wLine(56, -24, mx + 24, my + 24, 4.0);
    wOval(mx, my, 28, 28, 4.2, INK, 'rgba(255,250,238,0.45)');
  } else if (pose === 'om_so') {
    // Người ôm con số lớn (00:34)
    const num = extra || '5';
    drawHead(-8, -118 + bob, 30, 'cuoi', 1, t);
    wLine(-8, -88, -8, 60, 4.2); wLine(-8, 60, -30, 142, 4.2); wLine(-8, 60, 22, 142, 4.2);
    _g.save(); _g.font = `900 210px Georgia, serif`; _g.fillStyle = INK; _g.textAlign = 'center'; _g.textBaseline = 'middle';
    _g.fillText(num, 6, 12); _g.restore();
    wLine(-8, -50, 44, -20, 4.0);
  } else if (pose === 'di_bo_nao' || pose === 'di_bo_den' || pose === 'chay_bo') {
    // Đi bộ / chạy bộ mang theo bộ não hoặc bóng đèn lớn (00:35-00:36)
    const spd = pose === 'chay_bo' ? 9 : 5, st = Math.sin(t * spd);
    drawHead(0, -104 + Math.abs(st) * 8, 36, pose === 'di_bo_nao' ? 'chan' : 'cuoi', 1, t);
    wLine(0, -68, -6, 36, 4.4);
    wLine(-6, 36, -6 + st * 48, 142, 4.4); wLine(-6, 36, -6 - st * 48, 142, 4.4);
    wLine(-2, -40, 44, -12, 4.2); wLine(-2, -40, -44, -8, 4.2);
    if (pose === 'di_bo_nao') wBox(-36, -24, 68, 48, 3.6, INK, '#EAD6B3');
    if (pose === 'di_bo_den') drawIcon('bong_den', 58, -98 + Math.abs(st) * 6, 0.72, t);
  } else if (pose === 'luot_dt') {
    // Đứng cúi đầu lướt điện thoại (00:38)
    drawHead(-8, -106 + bob * 0.5, 38, 'chan', 1, t);
    wLine(-8, -68, -14, 34, 4.4); wLine(-14, 34, -32, 146, 4.4); wLine(-14, 34, 14, 146, 4.4);
    wLine(-10, -40, 38, -28 + Math.sin(t * 9) * 3, 4.2); wLine(-10, -32, 42, -16, 4.2);
    wBox(38, -54, 24, 44, 3.4, INK, '#F5E7CB');
  } else if (pose === 'thac_mac') {
    // Gãi đầu thắc mắc cầm dấu ? lớn (00:48)
    drawHead(-44, -92 + bob, 38, 'thac_mac', 1, t);
    wLine(-44, -54, -44, 46, 4.4); wLine(-44, 46, -68, 148, 4.4); wLine(-44, 46, -20, 148, 4.4);
    wLine(-44, -34, -92, -62, 4.0); wLine(-92, -62, -74, -102, 4.0); // tay gãi đầu
    wLine(-44, -30, 56, -24 + sway * 0.5, 4.2);
    _g.save(); _g.font = `900 132px Georgia, serif`; _g.fillStyle = INK; _g.textAlign = 'center'; _g.textBaseline = 'middle';
    _g.fillText('?', 66, -92 + Math.sin(t * 3.2) * 8); _g.restore();
  } else if (pose === 'nam_sofa') {
    // Nằm ườn trên ghế sofa xem tivi ăn vặt (00:59)
    wBox(-142, -24, 284, 114, 4.0, INK, '#EAD6B3');
    wBox(-162, 16, 36, 86, 3.8, INK, '#E0C59B'); wBox(126, 16, 36, 86, 3.8, INK, '#E0C59B');
    // người nằm
    drawHead(54, -2 + bob * 0.4, 32, 'chan', -1, t);
    wLine(24, 12, -52, 42, 4.2); wLine(-52, 42, -108, 22, 4.2);
    // tivi bên trái
    wBox(-136, -62, 116, 82, 4.4, INK, '#2A2520'); wLine(-110, 20, -110, 52, 4); wLine(-46, 20, -46, 52, 4);
    // tô bỏng ngô
    wOval(92, 24, 28, 18, 3.4, INK, '#F5E7CB');
  } else if (pose === 'nang_cup') {
    // Giơ cúp chiến thắng
    drawHead(0, -84 + bob, 36, 'cuoi', 0, t);
    wLine(0, -48, 0, 48, 4.4); wLine(0, 48, -28, 142, 4.4); wLine(0, 48, 28, 142, 4.4);
    wLine(0, -24, -56, -74 + bob, 4.2); wLine(0, -24, 56, -74 + bob, 4.2);
    wPoly([[-32, -148 + bob], [32, -148 + bob], [18, -96 + bob], [-18, -96 + bob]], 3.8, INK, true, '#E8BC4A');
    wLine(0, -96 + bob, 0, -76 + bob, 4.2); wLine(-22, -76 + bob, 22, -76 + bob, 4.2);
  } else if (pose === 'thien') {
    // Ngồi thiền thư thái
    drawHead(0, -76 + bob * 0.6, 36, 'thien', 0, t);
    wLine(0, -40, 0, 42, 4.2);
    wLine(0, 42, -62, 78, 4.2); wLine(-62, 78, 16, 82, 4.2);
    wLine(0, 42, 62, 78, 4.2); wLine(62, 78, -16, 82, 4.2);
    wLine(0, -16, -54, 34, 4.0); wLine(0, -16, 54, 34, 4.0);
    for (let k = 1; k <= 2; k++) {
      const rr = 66 + k * 28 + Math.sin(t * 2 + k) * 6;
      _g.save(); _g.globalAlpha = 0.25; wOval(0, -6, rr, rr * 0.9, 2.2, INK); _g.restore();
    }
  } else {
    drawStick(0, 0, 1, 'chi_phai', t);
  }
  _g.restore();
}

// ---------------- biểu tượng phác thảo nét mực / màu chọn lọc ----------------
function drawIcon(name, cx, cy, s, t = 0, extra = '') {
  _g.save(); _g.translate(cx, cy); _g.scale(s, s);
  const pulse = 1 + Math.sin(t * 3) * 0.025;

  if (name === 'nao') {
    // Bộ não nét khắc cổ điển liền mạch (không cắt đôi, trong suốt lộ giấy cổ)
    _g.scale(pulse, pulse);
    setStroke(4.2, INK);
    _g.beginPath();
    _g.moveTo(-98, 10);
    _g.bezierCurveTo(-116, -24, -92, -72, -46, -74);
    _g.bezierCurveTo(-18, -94, 32, -92, 56, -70);
    _g.bezierCurveTo(106, -66, 122, -16, 104, 24);
    _g.bezierCurveTo(96, 44, 68, 48, 44, 42);
    _g.bezierCurveTo(22, 52, -14, 52, -34, 40);
    _g.bezierCurveTo(-68, 46, -92, 34, -98, 10);
    _g.closePath();
    _g.fillStyle = 'rgba(248,236,210,0.28)'; _g.fill(); _g.stroke();
    // tiểu não có vân ngang + thân não thon
    _g.beginPath(); _g.ellipse(46, 56, 38, 22, -0.15, 0, 7); _g.fillStyle = 'rgba(232,208,168,0.45)'; _g.fill(); _g.stroke();
    for (let i = -2; i <= 2; i++) wLine(18, 56 + i * 7, 74, 52 + i * 7, 2.0, INK, 0.5);
    _g.beginPath(); _g.moveTo(-4, 46); _g.quadraticCurveTo(2, 74, 8, 96); _g.lineTo(28, 92); _g.quadraticCurveTo(24, 68, 24, 46); _g.stroke();
    // nếp nhăn vỏ não uốn lượn tự nhiên
    const gyri = [
      [-78, -28, -56, -54, -22, -46, -6, -24],
      [-84, 4, -58, -16, -28, 6, -4, -6],
      [-58, 24, -32, 10, -8, 28, 16, 14],
      [-10, -64, 18, -74, 46, -52, 68, -42],
      [4, -32, 34, -46, 62, -20, 88, -26],
      [14, -2, 42, -16, 72, 12, 94, 4],
      [18, 22, 46, 14, 68, 30, 84, 24],
      [-32, -58, -18, -32, 8, -44, 22, -16],
    ];
    for (const [x0, y0, c1x, c1y, c2x, c2y, x1, y1] of gyri) {
      setStroke(2.9, INK); _g.beginPath(); _g.moveTo(x0, y0); _g.bezierCurveTo(c1x, c1y, c2x, c2y, x1, y1); _g.stroke();
    }
  } else if (name === 'dau_nao') {
    // Hình mặt cắt đầu người cong mượt kiểu sách giải phẫu cổ (00:05)
    setStroke(4.2, INK);
    _g.beginPath();
    _g.moveTo(-30, 134);
    _g.bezierCurveTo(-30, 96, -34, 78, -54, 72);
    _g.bezierCurveTo(-76, 66, -80, 52, -74, 40);   // cằm
    _g.bezierCurveTo(-84, 34, -84, 24, -76, 18);   // môi
    _g.bezierCurveTo(-98, 12, -104, 2, -88, -16);  // mũi
    _g.bezierCurveTo(-84, -34, -92, -62, -74, -90); // trán
    _g.bezierCurveTo(-48, -130, 24, -134, 68, -102); // đỉnh đầu
    _g.bezierCurveTo(106, -74, 108, -12, 88, 36);  // sau gáy
    _g.bezierCurveTo(72, 74, 64, 98, 66, 134);     // cổ sau
    _g.fillStyle = 'rgba(248,236,210,0.22)'; _g.fill(); _g.stroke();
    drawIcon('nao', 8, -32, 0.68, t);
  } else if (name === 'dna') {
    // Chuỗi xoắn DNA đỏ + xanh dương (00:10)
    const H2 = 110;
    for (let i = -6; i <= 6; i++) {
      const y = i * 16, ph = i * 0.55 + t * 1.4;
      const x1 = Math.sin(ph) * 44, x2 = -Math.sin(ph) * 44;
      wLine(x1, y, x2, y, 4.0, '#7B6A56', 0.4);
    }
    for (const [col, shift] of [[RED, 0], [BLUE, Math.PI]]) {
      setStroke(8.5, col); _g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40, y = -H2 + u * H2 * 2, x = Math.sin(u * Math.PI * 3 + shift + t * 1.4) * 46;
        i === 0 ? _g.moveTo(x, y) : _g.lineTo(x, y);
      }
      _g.stroke();
    }
  } else if (name === 'sach') {
    // Chồng sách cổ điển có màu nâu đỏ + vàng đất (00:54)
    wPoly([[-94, 18], [26, -24], [98, 14], [-22, 58]], 3.6, INK, true, '#9C4B2C');
    wPoly([[-94, 18], [-22, 58], [-22, 84], [-94, 44]], 3.4, INK, true, '#F5E7CB');
    wPoly([[-84, -22], [32, -62], [96, -24], [-20, 18]], 3.6, INK, true, '#C88D38');
    wPoly([[-84, -22], [-20, 18], [-20, 42], [-84, 2]], 3.4, INK, true, '#F5E7CB');
  } else if (name === 'video') {
    // Màn hình video có nút Play đỏ (00:55)
    _g.rotate(-0.08);
    wBox(-96, -64, 192, 128, 4.2, INK, '#F5E7CB');
    wBox(-84, -52, 168, 86, 3.0, INK, '#FAF1DE');
    wOval(0, -10, 26, 26, 3.4, RED);
    wPoly([[-8, -22], [16, -10], [-8, 2]], 2.6, RED, true, RED);
    wLine(-76, 48, 76, 48, 5, '#C4B39A'); wLine(-76, 48, 10, 48, 5, RED);
  } else if (name === 'bong_den') {
    // Bóng đèn phát sáng có tia nhấp nháy (00:57)
    wOval(0, -24, 54, 56, 4.2, INK, '#FFF7DD');
    wBox(-22, 32, 44, 26, 3.6, INK, '#E5D3B3'); wLine(-18, 44, 18, 44, 3); wLine(-14, 54, 14, 54, 3);
    wLine(-14, 28, -10, -14, 2.8); wLine(14, 28, 10, -14, 2.8);
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * 1.15 + i * 0.48, len = 24 + (i % 2) * 8 + Math.sin(t * 5 + i) * 4;
      wLine(Math.cos(a) * 68, -24 + Math.sin(a) * 68, Math.cos(a) * (68 + len), -24 + Math.sin(a) * (68 + len), 3.6);
    }
  } else if (name === 'nao_den') {
    // Nửa bộ não + nửa bóng đèn ý tưởng (00:56)
    _g.save(); _g.beginPath(); _g.rect(-120, -120, 120, 240); _g.clip();
    drawIcon('nao', -6, -16, 0.72, t);
    _g.restore();
    _g.save(); _g.beginPath(); _g.rect(0, -120, 120, 240); _g.clip();
    drawIcon('bong_den', 2, 0, 0.92, t);
    _g.restore();
    wLine(0, -76, 0, 62, 3.6);
  } else if (name === 'dong_ho') {
    wOval(0, 0, 74, 74, 4.4, INK, '#F5E7CB');
    wOval(-52, -56, 22, 16, 3.8, INK, '#E4C280'); wOval(52, -56, 22, 16, 3.8, INK, '#E4C280');
    const a1 = -Math.PI / 2 + t * 0.6, a2 = -Math.PI / 2 + t * 3.5;
    wLine(0, 0, Math.cos(a1) * 34, Math.sin(a1) * 34, 4.8);
    wLine(0, 0, Math.cos(a2) * 52, Math.sin(a2) * 52, 3.2, RED);
  } else if (name === 'bieu_do') {
    wLine(-94, 74, 98, 74, 4.2); wLine(-94, 74, -94, -84, 4.2);
    const hs = [36, 62, 92, 126];
    hs.forEach((h, i) => wBox(-74 + i * 42, 74 - h, 28, h, 3.2, INK, i === 3 ? GREEN : '#EAD6B3'));
    drawArrow(_g, -74, 24, -4, -18, 86, -74, 1, RED, 5);
  } else if (name === 'muc_tieu') {
    wOval(0, 0, 82, 82, 4.0, RED, '#F5E7CB'); wOval(0, 0, 54, 54, 4.0, INK, '#F5E7CB'); wOval(0, 0, 24, 24, 4.0, RED, RED);
    wLine(86, -86, 4, -4, 4.6); wLine(64, -86, 86, -86, 3.6); wLine(86, -64, 86, -86, 3.6);
  } else if (name === 'tien') {
    for (let i = 0; i < 3; i++) wBox(-84 + i * 8, -32 + i * 18, 152, 76, 3.8, INK, '#C9DEC0');
    _g.font = `900 46px ${F_BOLD}`; _g.fillStyle = GREEN; _g.textAlign = 'center'; _g.textBaseline = 'middle'; _g.fillText('$', 8, 42);
  } else if (name === 'ten_lua') {
    _g.translate(0, Math.sin(t * 6) * 5);
    wPoly([[0, -102], [38, -28], [32, 48], [-32, 48], [-38, -28]], 4.2, INK, true, '#F5E7CB');
    wOval(0, -24, 16, 16, 3.6, BLUE, '#D9E8F6');
    wPoly([[-34, 18], [-62, 62], [-32, 48]], 3.6, RED, true, RED);
    wPoly([[34, 18], [62, 62], [32, 48]], 3.6, RED, true, RED);
    wPoly([[-16, 52], [0, 96 + Math.sin(t * 18) * 12], [16, 52]], 3.2, RED, true, '#F59E0B');
  } else if (name === 'trai_tim') {
    _g.scale(pulse, pulse);
    _g.beginPath(); _g.moveTo(0, 74);
    _g.bezierCurveTo(-110, 6, -98, -88, 0, -34);
    _g.bezierCurveTo(98, -88, 110, 6, 0, 74);
    _g.fillStyle = RED; _g.fill(); setStroke(4.2, INK); _g.stroke();
  } else if (name === 'khoa') {
    setStroke(8, INK); _g.beginPath(); _g.arc(0, -34, 34, Math.PI, 0); _g.stroke();
    wBox(-54, -22, 108, 86, 4.2, INK, '#E4C280');
    wOval(0, 14, 12, 12, 3, INK, INK); wLine(0, 22, 0, 44, 6);
  } else if (name === 'ngon_ngu') {
    drawStick(0, 22, 0.72, 'doc_sach', t);
    const ws = ['ENGLISH', 'VIỆT', '日本語', '한국어', 'FRANÇAIS', 'ESPAÑOL'];
    _g.font = `700 22px ${F_HAND}`; _g.fillStyle = INK; _g.textAlign = 'center';
    ws.forEach((w, i) => {
      const a = -Math.PI * 0.95 + i * (Math.PI * 0.9 / (ws.length - 1));
      _g.save(); _g.translate(Math.cos(a) * 124, -18 + Math.sin(a) * 86); _g.rotate(a + Math.PI / 2); _g.fillText(w, 0, 0); _g.restore();
    });
  } else if (name === 'dam_may') {
    // Đám mây suy nghĩ viền bồng bềnh liền nét sắc sảo (00:50-00:51)
    setStroke(4.6, INK);
    _g.beginPath();
    _g.moveTo(-114, 18);
    _g.bezierCurveTo(-152, 6, -152, -46, -108, -52);
    _g.bezierCurveTo(-100, -96, -38, -108, -8, -80);
    _g.bezierCurveTo(24, -112, 92, -98, 98, -54);
    _g.bezierCurveTo(148, -48, 152, 12, 112, 26);
    _g.bezierCurveTo(118, 66, 62, 82, 26, 62);
    _g.bezierCurveTo(-2, 82, -56, 78, -74, 54);
    _g.bezierCurveTo(-110, 66, -134, 42, -114, 18);
    _g.closePath();
    _g.fillStyle = 'rgba(250,240,218,0.34)'; _g.fill(); _g.stroke();
    wOval(-66, 98, 17, 12, 4.0, INK, 'rgba(250,240,218,0.34)');
    wOval(-92, 126, 10, 7, 3.6, INK, 'rgba(250,240,218,0.34)');
    drawRichText(_g, extra || '*Tại* Sao Lại Vậy?', 0, -10, 34, 214, 1, 'center', 800);
  } else if (name === 'bong_thoai' || name === 'khung_chu') {
    wBox(-136, -64, 272, 128, 4.2, INK, '#F5E8CE');
    drawRichText(_g, extra || '*Từ* Khóa', 0, 0, 38, 240, 1, 'center', 800);
  } else {
    drawIcon('bong_den', 0, 0, 1, t);
  }
  _g.restore();
}

// ---------------- ảnh AI / ảnh người dùng (tự hòa trộn mực lên giấy cổ) ----------------
const IMG_PREP = new WeakMap();
function prepImg(img) {
  if (IMG_PREP.has(img)) return IMG_PREP.get(img);
  const w = Math.min(800, img.naturalWidth || img.width || 400);
  const h = Math.round(w * ((img.naturalHeight || img.height || 400) / Math.max(1, img.naturalWidth || img.width || 400)));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  try {
    const id = g.getImageData(0, 0, w, h), d = id.data;
    // đẩy nền gần trắng (>224) lên trắng tinh 255 để khi multiply hòa tan 100% vào giấy cổ
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) { d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = 255; continue; }
      const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      if (lum > 224) {
        const k = cl((lum - 224) / 24);
        d[i] = Math.round(d[i] + (255 - d[i]) * k);
        d[i + 1] = Math.round(d[i + 1] + (255 - d[i + 1]) * k);
        d[i + 2] = Math.round(d[i + 2] + (255 - d[i + 2]) * k);
      }
      // làm mềm mép ảnh 14px ra trắng để không bao giờ lộ viền vuông
      const p = i >> 2, x = p % w, y = (p / w) | 0;
      const edge = Math.min(x, y, w - 1 - x, h - 1 - y);
      if (edge < 14) {
        const f = 1 - edge / 14;
        d[i] = Math.round(d[i] + (255 - d[i]) * f);
        d[i + 1] = Math.round(d[i + 1] + (255 - d[i + 1]) * f);
        d[i + 2] = Math.round(d[i + 2] + (255 - d[i + 2]) * f);
      }
    }
    g.putImageData(id, 0, 0);
  } catch (e) { /* ảnh cross-origin thì dùng nguyên bản */ }
  IMG_PREP.set(img, c);
  return c;
}

const POSES = new Set(['chi_phai', 'chi_trai', 'doc_sach', 'viet_bai', 'hoc_ban', 'may_tinh', 'da_man_hinh', 'leo_thang', 'dao_kho_bau', 'hai_nguoi_ghep', 'hai_nguoi_dna', 'lop_hoc', 'buon_ghe', 'quyet_tam', 'giang_bang', 'nhun_vai', 'soi_kinh', 'om_so', 'di_bo_nao', 'di_bo_den', 'luot_dt', 'thac_mac', 'nam_sofa', 'chay_bo', 'nang_cup', 'thien']);
const ICONS = new Set(['nao', 'dau_nao', 'dna', 'sach', 'video', 'bong_den', 'nao_den', 'dong_ho', 'bieu_do', 'muc_tieu', 'tien', 'ten_lua', 'trai_tim', 'khoa', 'ngon_ngu', 'dam_may', 'bong_thoai', 'khung_chu']);

function parseToken(raw) {
  const s = String(raw || '').trim();
  if (!s) return { loai: 'chu', text: '' };
  // ảnh riêng @id hoặc @id(mô tả cho AI)
  const am = s.match(/^@([a-z0-9_]+)(?:\s*\(([^)]+)\))?(?::(mau|muc))?$/i);
  if (am) return { loai: 'anh', id: am[1].toLowerCase(), mo_ta: (am[2] || '').trim(), mode: (am[3] || 'muc').toLowerCase() };
  // tư thế người que hoặc biểu tượng (có thể kèm :chữ)
  const cm = s.match(/^([a-z_]+)(?::(.*))?$/i);
  if (cm) {
    const k = cm[1].toLowerCase(), ex = (cm[2] || '').trim();
    if (POSES.has(k)) return { loai: 'nguoi', ten: k, extra: ex };
    if (ICONS.has(k)) return { loai: 'icon', ten: k, extra: ex };
  }
  return { loai: 'chu', text: s };
}

function drawToken(g, tk, cx, cy, boxW, boxH, prog, t, imgs, fontSz = 64) {
  if (!tk || prog <= 0) return;
  if (tk.loai === 'chu') {
    drawRichText(g, tk.text, cx, cy, fontSz, boxW, prog, 'center', 800);
    return;
  }
  const scP = spring(prog), al = cl(prog * 4);
  g.save(); g.globalAlpha *= al; g.translate(cx, cy); g.scale(scP, scP);
  if (tk.loai === 'anh') {
    const im = imgs && imgs[tk.id];
    if (im && (im.complete !== false) && (im.naturalWidth || im.width)) {
      const pc = prepImg(im);
      const k = Math.min(boxW / pc.width, boxH / pc.height);
      const dw = pc.width * k, dh = pc.height * k;
      g.save();
      g.globalCompositeOperation = 'multiply';
      g.drawImage(pc, -dw / 2, -dh / 2, dw, dh);
      g.restore();
    } else {
      // khung giữ chỗ nhắc bấm nút AI vẽ / tải ảnh
      wBox(-boxW * 0.36, -boxH * 0.36, boxW * 0.72, boxH * 0.72, 3.2, MUTED, 'rgba(245,231,203,0.45)');
      g.font = `700 26px ${F_BOLD}`; g.fillStyle = MUTED; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('@' + tk.id, 0, -14);
      g.font = `500 20px ${F_BOLD}`; g.fillText('(chưa có ảnh)', 0, 18);
    }
  } else if (tk.loai === 'nguoi') {
    const s = Math.min(boxW / 320, boxH / 340);
    drawStick(0, 0, s, tk.ten, t, tk.extra);
  } else if (tk.loai === 'icon') {
    const s = Math.min(boxW / 270, boxH / 260);
    drawIcon(tk.ten, 0, 0, s, t, tk.extra);
  }
  g.restore();
}

// ---------------- đọc kịch bản ----------------
const LAYOUT_MAP = {
  'tieu de': 'tieu_de', 'chu': 'tieu_de', 'mo dau': 'tieu_de',
  'muc': 'muc', 'phan': 'muc', 'thoi quen': 'muc', 'chuong': 'muc',
  'trai phai': 'trai_phai', 'hai ben': 'trai_phai', 'doi chieu': 'trai_phai',
  'vong cung': 'vong_cung',
  're nhanh': 're_nhanh', 'phan nhanh': 're_nhanh',
  'quy trinh': 'quy_trinh', 'chuoi': 'quy_trinh', 'mui ten': 'quy_trinh',
  'hang ngang': 'hang_ngang', 'ba hinh': 'hang_ngang', 'chan dung': 'hang_ngang',
  'toa tron': 'toa_tron', 'xung quanh': 'toa_tron',
  'tang truong': 'tang_truong',
  'gach bo': 'gach_bo',
  'don': 'don', 'canh don': 'don', 'canh': 'don',
};

function parse(text) {
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/^```.*$/gm, '');
  const kb = { ten: 'Video Giấy Cổ', khung: 'ngang', giong: 'Hải Đăng', nhac: 'tat', phude: false, canh: [], anh: {}, bao: [] };
  let cur = null;
  const pushCur = () => {
    if (!cur) return;
    if (!cur.loi && !cur.hienRaw) return;
    cur.items = parseHien(cur.kieu, cur.hienRaw, kb.anh);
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
      cur = { kieu: LAYOUT_MAP[kRaw] || 'don', loi: '', hienRaw: '', hieuUng: '' };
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
          // dòng khai báo ảnh: ẢNH: @einstein = Albert Einstein vintage ink portrait
          const am = v.match(/^@?([a-z0-9_]+)\s*=\s*(.+)$/i);
          if (am) kb.anh[am[1].toLowerCase()] = am[2].trim();
        }
        continue;
      }
      if (k === 'loi' || k === 'ke' || k === 'doc') { cur.loi = (cur.loi ? cur.loi + ' ' : '') + v; continue; }
      if (k === 'hien' || k === 'hinh' || k === 'bo cuc') { cur.hienRaw = (cur.hienRaw ? cur.hienRaw + ' ; ' : '') + v; continue; }
      if (k === 'anh') {
        const am = v.match(/^@?([a-z0-9_]+)\s*=\s*(.+)$/i);
        if (am) kb.anh[am[1].toLowerCase()] = am[2].trim();
        continue;
      }
    }
    if (cur) cur.loi = (cur.loi ? cur.loi + ' ' : '') + line;
  }
  pushCur();
  if (!kb.canh.length) kb.bao.push('Chưa thấy cảnh nào (mỗi cảnh bắt đầu bằng "--- CẢNH: ...").');
  return kb;
}

function parseHien(kieu, raw, anhMap) {
  let s = String(raw || '').trim();
  let extraFx = '';
  if (/\+\s*dau_x\b/i.test(s)) { extraFx = 'dau_x'; s = s.replace(/\+\s*dau_x\b/i, '').trim(); }
  else if (/\+\s*tang_truong\b/i.test(s)) { extraFx = 'tang_truong'; s = s.replace(/\+\s*tang_truong\b/i, '').trim(); }
  const reg = tk => { if (tk.loai === 'anh' && !anhMap[tk.id]) anhMap[tk.id] = tk.mo_ta || tk.id.replace(/_/g, ' '); return tk; };

  if (kieu === 'quy_trinh') {
    const rows = s.split(/\s*;\s*/).filter(Boolean).slice(0, 2).map(r => r.split(/\s*(?:->|→)\s*/).filter(Boolean).slice(0, 3).map(x => reg(parseToken(x))));
    return { rows, fx: extraFx };
  }
  if (kieu === 're_nhanh') {
    const [left, right = ''] = s.split(/\s*(?:->|→)\s*/);
    const branches = right.split(/\s*[;|,]\s*/).filter(Boolean).slice(0, 3).map(x => reg(parseToken(x)));
    return { root: reg(parseToken(left)), branches, fx: extraFx };
  }
  if (kieu === 'vong_cung') {
    const [bot, top = ''] = s.split(/\s*(?:->|→|\|)\s*/);
    return { base: reg(parseToken(bot)), top: reg(parseToken(top || '*Sự* Thật?')), fx: extraFx };
  }
  if (kieu === 'toa_tron') {
    const [ctr, rest = ''] = s.split(/\s*(?:->|→)\s*/);
    const around = rest.split(/\s*[,;|]\s*/).filter(Boolean).slice(0, 5).map(x => reg(parseToken(x)));
    return { center: reg(parseToken(ctr)), around, fx: extraFx };
  }
  if (kieu === 'muc' || kieu === 'trai_phai' || kieu === 'hang_ngang' || kieu === 'tieu_de') {
    const list = s.split(/\s*\|\s*/).filter(Boolean).slice(0, 4).map(x => reg(parseToken(x)));
    return { list, fx: extraFx };
  }
  // don / tang_truong / gach_bo
  const parts = s.split(/\s*\|\s*/).filter(Boolean).map(x => reg(parseToken(x)));
  return { list: parts, fx: extraFx || (kieu === 'gach_bo' ? 'dau_x' : kieu === 'tang_truong' ? 'tang_truong' : '') };
}

function loiCua(kb) {
  return kb.canh.map((c, i) => ({ i, loi: c.loi || ' ', giong: kb.giong || 'Hải Đăng' }));
}

// ---------------- xếp dòng thời gian & lịch SFX ----------------
function build(kb, durs = null, nhip = null) {
  let t = 0.18;
  const canh = [], noi = [], am = [];
  const addTypeSfx = (t0, dur, text) => {
    const len = Math.max(3, Math.min(12, Math.ceil(String(text || '').replace(/\s+/g, '').length / 2.2)));
    const step = Math.min(0.085, dur / Math.max(1, len));
    for (let k = 0; k < len; k++) am.push({ t: round3(t0 + k * step), ten: 'type', to: 0.72 + (k % 3) * 0.1 });
  };
  kb.canh.forEach((c, idx) => {
    const est = Math.max(1.8, (c.loi.split(/\s+/).filter(Boolean).length || 5) / 3.8 + 0.5);
    const d = durs && durs[idx] ? Math.max(1.2, durs[idx]) : est;
    const t0 = t, t1 = t + d + 0.28;
    noi.push({ i: idx, t: round3(t0 + 0.08), d: round3(d), loi: c.loi, nhip: nhip && nhip[idx] || null });
    // lịch âm thanh micro-SFX khớp từng nhịp xuất hiện trong cảnh
    if (idx > 0 && (c.kieu === 'muc' || c.kieu === 'tieu_de')) am.push({ t: round3(t0), ten: 'whoosh', to: 0.55 });
    const its = c.items, span = Math.max(0.9, d - 0.15);
    if (c.kieu === 'tieu_de' || c.kieu === 'muc') {
      const ls = its.list || [];
      ls.forEach((tk, k) => addTypeSfx(t0 + 0.1 + k * Math.min(0.85, span * 0.45), Math.min(0.75, span * 0.42), tk.text));
    } else if (c.kieu === 'trai_phai' || c.kieu === 'hang_ngang') {
      const ls = its.list || [];
      ls.forEach((tk, k) => {
        const at = t0 + 0.08 + k * (span / Math.max(1, ls.length));
        if (tk.loai === 'chu') addTypeSfx(at, Math.min(0.7, span / ls.length * 0.65), tk.text);
        else am.push({ t: round3(at), ten: 'pop', to: 0.85 });
      });
    } else if (c.kieu === 'vong_cung') {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.8 });
      am.push({ t: round3(t0 + span * 0.28), ten: 'draw', to: 0.78 });
      addTypeSfx(t0 + span * 0.55, 0.5, its.top && its.top.text);
    } else if (c.kieu === 're_nhanh') {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.8 });
      const bs = its.branches || [];
      bs.forEach((_, k) => {
        const at = t0 + span * (0.26 + k * (0.62 / Math.max(1, bs.length)));
        am.push({ t: round3(at), ten: 'draw', to: 0.72 });
        am.push({ t: round3(at + 0.28), ten: 'pop', to: 0.82 });
      });
    } else if (c.kieu === 'quy_trinh') {
      const rows = its.rows || [];
      rows.forEach((row, r) => {
        const base = t0 + 0.08 + r * (span / Math.max(1, rows.length));
        const rSpan = span / Math.max(1, rows.length);
        row.forEach((tk, k) => {
          const at = base + k * (rSpan * 0.48);
          if (k > 0) am.push({ t: round3(at - 0.22), ten: 'draw', to: 0.72 });
          am.push({ t: round3(at), ten: tk.loai === 'chu' ? 'type' : 'pop', to: 0.8 });
        });
      });
    } else if (c.kieu === 'toa_tron') {
      am.push({ t: round3(t0 + 0.06), ten: 'pop', to: 0.8 });
      const ar = its.around || [];
      ar.forEach((_, k) => am.push({ t: round3(t0 + span * (0.24 + k * (0.68 / Math.max(1, ar.length)))), ten: 'pop', to: 0.85 }));
    } else {
      am.push({ t: round3(t0 + 0.08), ten: 'pop', to: 0.8 });
      if (its.fx === 'dau_x' || its.fx === 'tang_truong') am.push({ t: round3(t0 + span * 0.45), ten: 'draw', to: 0.9 });
      if ((its.list || []).length > 1 && its.list[1].loai === 'chu') addTypeSfx(t0 + span * 0.45, 0.55, its.list[1].text);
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

  if (c.kieu === 'tieu_de') {
    const ls = its.list || [];
    if (ls.length <= 1) {
      const p = cl((lt - 0.08) / Math.min(0.85, span * 0.52));
      drawToken(g, ls[0], W / 2, H / 2, W * 0.84, H * 0.5, p, t, imgs, doc ? 84 : 108);
    } else {
      const p1 = cl((lt - 0.06) / Math.min(0.7, span * 0.42));
      const p2 = cl((lt - Math.min(0.75, span * 0.44)) / Math.min(0.75, span * 0.44));
      drawToken(g, ls[0], W / 2, H * 0.42, W * 0.84, H * 0.3, p1, t, imgs, doc ? 78 : 96);
      if (p2 > 0) drawToken(g, ls[1], W / 2, H * 0.58, W * 0.82, H * 0.3, p2, t, imgs, doc ? 60 : 74);
    }
    return;
  }

  if (c.kieu === 'muc') {
    const ls = its.list || [];
    const p1 = cl((lt - 0.06) / Math.min(0.55, span * 0.35));
    const p2 = cl((lt - Math.min(0.65, span * 0.38)) / Math.min(0.72, span * 0.44));
    if (ls[0]) drawRichText(g, ls[0].text || ls[0].extra || '', W / 2, H * 0.34, doc ? 56 : 64, W * 0.84, p1, 'center', 500);
    if (ls[1] && p2 > 0) drawRichText(g, ls[1].text || '', W / 2, H * 0.54, doc ? 84 : 106, W * 0.86, p2, 'center', 800);
    return;
  }

  if (c.kieu === 'trai_phai') {
    const ls = its.list || [];
    const p1 = cl((lt - 0.06) / 0.36);
    const p2 = cl((lt - span * 0.42) / (ls[1] && ls[1].loai === 'chu' ? Math.min(0.72, span * 0.42) : 0.36));
    if (!doc) {
      if (ls[0]) drawToken(g, ls[0], W * 0.27, H * 0.52, W * 0.42, H * 0.72, p1, t, imgs, 84);
      if (ls[1] && p2 > 0) drawToken(g, ls[1], W * 0.68, H * 0.52, W * 0.46, H * 0.66, p2, t, imgs, 116);
    } else {
      if (ls[0]) drawToken(g, ls[0], W * 0.5, H * 0.34, W * 0.76, H * 0.36, p1, t, imgs, 74);
      if (ls[1] && p2 > 0) drawToken(g, ls[1], W * 0.5, H * 0.68, W * 0.82, H * 0.34, p2, t, imgs, 94);
    }
    return;
  }

  if (c.kieu === 'vong_cung') {
    const p0 = cl((lt - 0.05) / 0.36);
    const pA = cl((lt - span * 0.26) / Math.min(0.55, span * 0.32));
    const pT = cl((lt - span * 0.54) / Math.min(0.55, span * 0.32));
    const bx = W * 0.5, by = doc ? H * 0.60 : H * 0.62;
    const ty = doc ? H * 0.27 : H * 0.22;
    drawToken(g, its.base, bx, by, doc ? W * 0.62 : W * 0.36, doc ? H * 0.28 : H * 0.44, p0, t, imgs);
    const dx = doc ? W * 0.28 : W * 0.16, spanX = doc ? W * 0.44 : W * 0.30;
    const tipGap = doc ? 225 : 275;
    drawArrow(g, bx - dx, by + 10, bx - spanX, (by + ty) * 0.46, bx - tipGap, ty + 14, pA, INK, doc ? 6 : 7);
    drawArrow(g, bx + dx, by + 10, bx + spanX, (by + ty) * 0.46, bx + tipGap, ty + 14, pA, INK, doc ? 6 : 7);
    if (pT > 0) drawToken(g, its.top, bx, ty, W * 0.55, H * 0.18, pT, t, imgs, doc ? 80 : 98);
    return;
  }

  if (c.kieu === 're_nhanh') {
    const p0 = cl((lt - 0.05) / 0.35);
    const bs = its.branches || [];
    if (!doc) {
      drawToken(g, its.root, W * 0.24, H * 0.52, W * 0.34, H * 0.64, p0, t, imgs);
      bs.forEach((tk, k) => {
        const at = span * (0.24 + k * (0.62 / Math.max(1, bs.length)));
        const y = bs.length === 1 ? H * 0.52 : bs.length === 2 ? (k === 0 ? H * 0.28 : H * 0.74) : H * (0.22 + k * 0.28);
        const pa = cl((lt - at) / 0.38), pb = cl((lt - at - 0.26) / 0.36);
        drawArrow(g, W * 0.38, H * 0.50 + (y - H * 0.5) * 0.35, W * 0.54, y + (k === 0 ? -55 : 55), W * 0.66, y, pa, INK, 6.5);
        if (pb > 0) drawToken(g, tk, W * 0.80, y, W * 0.30, H * 0.36, pb, t, imgs, 56);
      });
    } else {
      drawToken(g, its.root, W * 0.5, H * 0.24, W * 0.62, H * 0.26, p0, t, imgs);
      bs.forEach((tk, k) => {
        const at = span * (0.24 + k * (0.62 / Math.max(1, bs.length)));
        const x = bs.length === 1 ? W * 0.5 : (k === 0 ? W * 0.28 : W * 0.72);
        const pa = cl((lt - at) / 0.38), pb = cl((lt - at - 0.26) / 0.36);
        drawArrow(g, W * 0.5 + (x - W * 0.5) * 0.3, H * 0.37, x, H * 0.48, x, H * 0.55, pa, INK, 6);
        if (pb > 0) drawToken(g, tk, x, H * 0.68, W * 0.42, H * 0.26, pb, t, imgs, 48);
      });
    }
    return;
  }

  if (c.kieu === 'quy_trinh') {
    const rows = its.rows || [];
    rows.forEach((row, r) => {
      const base = 0.06 + r * (span / Math.max(1, rows.length));
      const rSpan = span / Math.max(1, rows.length);
      const ry = rows.length === 1 ? H * 0.52 : (r === 0 ? H * 0.30 : H * 0.73);
      const n = row.length;
      row.forEach((tk, k) => {
        const cx = n === 1 ? W * 0.5 : n === 2 ? (k === 0 ? W * 0.24 : W * 0.76) : W * (0.18 + k * 0.32);
        const at = base + k * (rSpan * 0.46);
        if (k > 0) {
          const px = n === 2 ? W * 0.37 : W * (0.18 + (k - 1) * 0.32) + W * 0.11;
          const qx = cx - (n === 2 ? W * 0.14 : W * 0.11);
          drawArrow(g, px, ry, (px + qx) / 2, ry - 6, qx, ry, cl((lt - (at - 0.24)) / 0.34), INK, doc ? 6 : 7);
        }
        const pb = cl((lt - at) / 0.36);
        if (pb > 0) drawToken(g, tk, cx, ry, W * (n === 2 ? 0.34 : 0.24), H * (rows.length === 2 ? 0.34 : 0.54), pb, t, imgs, doc ? 48 : 62);
      });
    });
    return;
  }

  if (c.kieu === 'hang_ngang') {
    const ls = its.list || [], n = ls.length;
    ls.forEach((tk, k) => {
      const at = 0.06 + k * (span / Math.max(1, n));
      const pb = cl((lt - at) / (tk.loai === 'chu' ? 0.55 : 0.36));
      if (pb <= 0) return;
      if (!doc || n <= 2) {
        const x = n === 1 ? W * 0.5 : n === 2 ? (k === 0 ? W * 0.29 : W * 0.71) : W * (0.20 + k * 0.30);
        drawToken(g, tk, x, H * 0.52, W * (0.82 / n), H * 0.58, pb, t, imgs, doc ? 50 : 62);
      } else {
        const y = H * (0.22 + k * (0.58 / (n - 1)));
        drawToken(g, tk, W * 0.5, y, W * 0.76, H * 0.24, pb, t, imgs, 54);
      }
    });
    return;
  }

  if (c.kieu === 'toa_tron') {
    const p0 = cl((lt - 0.05) / 0.35);
    const cy = doc ? H * 0.62 : H * 0.64;
    drawToken(g, its.center, W * 0.5, cy, doc ? W * 0.56 : W * 0.32, doc ? H * 0.26 : H * 0.40, p0, t, imgs);
    const ar = its.around || [], n = ar.length;
    ar.forEach((tk, k) => {
      const at = span * (0.22 + k * (0.68 / Math.max(1, n)));
      const pb = cl((lt - at) / 0.34);
      if (pb <= 0) return;
      const u = n === 1 ? 0.5 : k / (n - 1);
      const ang = -Math.PI * 0.92 + u * Math.PI * 0.84;
      const rx = doc ? W * 0.36 : W * 0.34, ry = doc ? H * 0.28 : H * 0.36;
      drawToken(g, tk, W * 0.5 + Math.cos(ang) * rx, cy + Math.sin(ang) * ry, doc ? W * 0.32 : W * 0.20, doc ? H * 0.16 : H * 0.26, pb, t, imgs, 44);
    });
    return;
  }

  // don / tang_truong / gach_bo
  const ls = its.list || [];
  const p0 = cl((lt - 0.05) / 0.36);
  const hasTopText = ls.length > 1 && ls[1].loai === 'chu';
  if (ls[0]) drawToken(g, ls[0], W * 0.5, hasTopText ? H * 0.58 : H * 0.52, W * 0.66, H * (hasTopText ? 0.62 : 0.72), p0, t, imgs, doc ? 76 : 96);
  if (hasTopText) {
    const p1 = cl((lt - span * 0.42) / Math.min(0.65, span * 0.42));
    if (p1 > 0) drawToken(g, ls[1], W * 0.5, H * 0.16, W * 0.82, H * 0.20, p1, t, imgs, doc ? 68 : 84);
  }
  if (its.fx === 'dau_x') {
    const px = cl((lt - span * 0.44) / 0.38);
    const onBoard = ls[0] && ls[0].ten === 'giang_bang';
    if (px > 0) drawRedX(g, W * (onBoard ? 0.58 : 0.5), H * (onBoard ? 0.43 : 0.5), Math.min(W, H) * 0.22, px);
  } else if (its.fx === 'tang_truong') {
    const pg = cl((lt - span * 0.42) / 0.45);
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
  const sz = W > H ? 40 : 44;
  g.save(); g.font = `700 ${sz}px ${F_BOLD}`;
  const tw = Math.min(W * 0.86, g.measureText(line).width + 52), th = sz + 30;
  const x = (W - tw) / 2, y = H - (W > H ? 96 : 210);
  g.fillStyle = 'rgba(22,19,16,0.82)'; g.beginPath(); g.roundRect(x, y, tw, th, 16); g.fill();
  g.fillStyle = '#FAF2E1'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(line, W / 2, y + th / 2 + 1, W * 0.82);
  g.restore();
}

// ---------------- vẽ khung hình hoàn chỉnh (kèm blur-fade chuyển cảnh) ----------------
function draw(ctx, tl, t, opts = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  _g = ctx; _boil = Math.floor(t * 6); _seed = (_boil * 2654435761 + 17) >>> 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(getParchment(W, H), 0, 0);
  if (!tl || !tl.canh.length) return;

  let idx = tl.canh.length - 1;
  for (let i = 0; i < tl.canh.length; i++) if (t < tl.canh[i].t1) { idx = i; break; }
  const c = tl.canh[idx];
  const TRANS = 0.28;
  const into = t - c.t0, left = c.t1 - t;

  // hiệu ứng blur-fade mượt giữa các cảnh (đặc trưng 00:58 của video mẫu)
  if (idx > 0 && into < TRANS) {
    const u = ez(into / TRANS);
    ctx.save(); ctx.globalAlpha = 1 - u;
    if ('filter' in ctx) ctx.filter = `blur(${(u * 10).toFixed(1)}px)`;
    renderScene(ctx, tl.canh[idx - 1], tl.canh[idx - 1].t1 - 0.02, W, H, opts.imgs);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = u;
    if ('filter' in ctx) ctx.filter = `blur(${((1 - u) * 10).toFixed(1)}px)`;
    renderScene(ctx, c, t, W, H, opts.imgs);
    ctx.restore();
  } else {
    ctx.save();
    if (idx === tl.canh.length - 1 && left < 0.2) ctx.globalAlpha = cl(left / 0.2, 0.2, 1);
    renderScene(ctx, c, t, W, H, opts.imgs);
    ctx.restore();
  }
  if (opts.phude ?? tl.kb.phude) drawSub(ctx, tl, t, W, H);
}

// ---------------- ảnh bìa (YouTube 16:9 / TikTok 9:16) ----------------
function bia(ctx, tl, opts = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  _g = ctx; _boil = 1; _seed = 77;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(getParchment(W, H), 0, 0);
  const doc = H > W;
  const title = (tl && tl.kb && tl.kb.ten) || 'Video Giấy Cổ';
  if (!doc) {
    drawStick(W * 0.24, H * 0.56, 1.55, 'chi_phai', 0.4);
    drawRichText(ctx, title.replace(/^(\S+)/, '*$1*'), W * 0.64, H * 0.48, 92, W * 0.58, 1, 'center', 900);
  } else {
    drawRichText(ctx, title.replace(/^(\S+)/, '*$1*'), W * 0.5, H * 0.30, 88, W * 0.86, 1, 'center', 900);
    drawStick(W * 0.5, H * 0.64, 1.7, 'chi_phai', 0.4);
  }
}

const tuDien = () => ({
  nguoi: [...POSES],
  icon: [...ICONS],
  bo_cuc: ['tiêu đề', 'mục', 'trái phải', 'vòng cung', 'rẽ nhánh', 'quy trình', 'hàng ngang', 'tỏa tròn', 'tăng trưởng', 'gạch bỏ', 'đơn'],
});

window.GC = { parse, build, draw, bia, loiCua, tuDien, POSES, ICONS };
})();
