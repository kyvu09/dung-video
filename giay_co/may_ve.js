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

// Shared ink hierarchy and pencil texture used by every scene and icon.
const INK_PRIMARY = 4.4, INK_SECONDARY = 2.5, INK_FINE = 1.4;
const PENCIL = 'rgba(91,67,43,0.20)';
function groundShadow(cx, cy, rx, ry) {
  _g.save();
  const grad = _g.createRadialGradient(cx, cy, Math.max(1, ry * 0.12), cx, cy, Math.max(rx, ry));
  grad.addColorStop(0, 'rgba(55,38,20,0.22)'); grad.addColorStop(0.62, 'rgba(72,51,28,0.11)'); grad.addColorStop(1, 'rgba(72,51,28,0)');
  _g.fillStyle = grad; _g.beginPath(); _g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); _g.fill();
  setStroke(INK_FINE, 'rgba(76,55,32,0.20)');
  for (let i = 0; i < 3; i++) { const yy = cy + (i - 1) * ry * 0.25; _g.beginPath(); _g.ellipse(cx, yy, rx * (0.58 + i * 0.10), ry * 0.28, 0, 0.12, Math.PI - 0.12); _g.stroke(); }
  _g.restore();
}
function drawHatch(x, y, w, h, step = 8, angle = -Math.PI / 4) {
  if (w <= 0 || h <= 0) return;
  _g.save(); _g.beginPath(); _g.rect(x, y, w, h); _g.clip(); _g.translate(x + w / 2, y + h / 2); _g.rotate(angle);
  setStroke(INK_FINE, PENCIL);
  const span = Math.hypot(w, h) * 1.25;
  for (let q = -span; q <= span; q += Math.max(3, step)) { _g.beginPath(); _g.moveTo(q, -span); _g.lineTo(q, span); _g.stroke(); }
  _g.restore();
}
function drawHatchPath(makePath, x, y, w, h, step = 10, angle = -Math.PI / 4) {
  _g.save(); _g.beginPath(); makePath(); _g.clip(); drawHatch(x, y, w, h, step, angle); _g.restore();
}
function drawHatchedPoly(points, fill, step = 9, angle = -Math.PI / 4) {
  _g.save(); _g.beginPath(); points.forEach(([x, y], i) => i ? _g.lineTo(x, y) : _g.moveTo(x, y)); _g.closePath();
  _g.fillStyle = fill; _g.fill(); _g.clip();
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  drawHatch(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), step, angle);
  _g.restore(); wPoly(points, INK_PRIMARY, INK, true, null, 0.65);
}
function drawCurve(points, width = INK_PRIMARY, color = INK) {
  if (points.length < 2) return;
  setStroke(width, color); _g.beginPath(); _g.moveTo(points[0][0], points[0][1]);
  if (points.length === 3) _g.quadraticCurveTo(points[1][0], points[1][1], points[2][0], points[2][1]);
  else if (points.length === 4) _g.bezierCurveTo(points[1][0], points[1][1], points[2][0], points[2][1], points[3][0], points[3][1]);
  else for (let i = 1; i < points.length; i++) _g.lineTo(points[i][0], points[i][1]);
  _g.stroke();
}
function drawBend(a, joint, b, width = INK_PRIMARY) {
  const mid1 = [(a[0] + joint[0]) / 2 + (joint[1] - a[1]) * 0.045, (a[1] + joint[1]) / 2 - (joint[0] - a[0]) * 0.045];
  const mid2 = [(joint[0] + b[0]) / 2 + (b[1] - joint[1]) * 0.045, (joint[1] + b[1]) / 2 - (b[0] - joint[0]) * 0.045];
  drawCurve([a, mid1, joint], width); drawCurve([joint, mid2, b], width);
  wOval(joint[0], joint[1], 2.4, 2.4, INK_FINE, INK, 'rgba(246,232,204,.55)', .15);
}
function drawHand(x, y, toward = [1, 0], kind = 'open', scale = 1) {
  const a = Math.atan2(toward[1], toward[0]);
  _g.save(); _g.translate(x, y); _g.rotate(a); _g.scale(scale, scale);
  wOval(0, 0, 7, 5.5, INK_SECONDARY, INK, 'rgba(246,232,204,0.96)', 0.25);
  if (kind === 'point') {
    wLine(4, -1, 18, -4, INK_SECONDARY); wLine(2, 2, 10, 7, INK_SECONDARY); wLine(0, 4, 6, 10, INK_FINE);
  } else if (kind === 'grip') {
    for (let i = -1; i <= 1; i++) wLine(3, i * 2, 11, i * 3 - 1, INK_SECONDARY);
    wLine(-2, 1, 5, 7, INK_FINE);
  } else if (kind === 'up') {
    wLine(2, -1, 5, -13, INK_SECONDARY); wLine(3, 1, 12, -8, INK_FINE); wLine(1, 3, 12, 0, INK_FINE);
  } else if (kind === 'fist') {
    wLine(-2, -2, 5, -3, INK_FINE); wLine(-2, 1, 5, 1, INK_FINE);
  } else {
    wLine(3, -3, 12, -9, INK_SECONDARY); wLine(4, -1, 14, -4, INK_FINE); wLine(4, 1, 14, 1, INK_FINE);
  }
  _g.restore();
}
function drawFoot(x, y, angle = 0, scale = 1) {
  _g.save(); _g.translate(x, y); _g.rotate(angle);
  wOval(0, 0, 17 * scale, 7 * scale, INK_SECONDARY, INK, '#6B4C32', 0.35);
  wLine(-8 * scale, -1 * scale, 8 * scale, -1 * scale, INK_FINE, 'rgba(245,225,190,0.52)', 0.25);
  _g.restore();
}
function drawRig(rig, part, t = 0) {
  const { head = [0, -120], shoulder = [0, -72], hip = [0, 28], arms = [], legs = [], mood = 'cuoi', dir = 1, headType = '' } = rig;
  if (part === 'rear') {
    for (const l of legs) if (l.layer !== 'front') {
      const [hx, hy] = l.a || hip, [kx, ky] = l.knee, [fx, fy] = l.foot;
      drawBend([hx, hy], [kx, ky], [fx, fy - 5], INK_PRIMARY);
      drawFoot(fx, fy, l.angle || 0, l.scale || 1);
    }
    for (const a of arms) if (a.layer === 'rear') drawRigArm(a);
  } else if (part === 'body') {
    drawCurve([[shoulder[0], shoulder[1] + 10], [shoulder[0] + (hip[0] - shoulder[0]) * 0.45 + 4, shoulder[1] + (hip[1] - shoulder[1]) * 0.55], [hip[0], hip[1]]], INK_PRIMARY);
    drawCurve([[shoulder[0] - 9, shoulder[1] + 11], [shoulder[0] - 11, shoulder[1] - 2], [shoulder[0], shoulder[1] - 3]], INK_SECONDARY);
    if (headType === 'brain') drawIcon('nao', head[0], head[1] + 5, 0.34, t);
    else drawHead(head[0], head[1], rig.headR || 36, mood, dir, t);
  } else if (part === 'front') {
    for (const l of legs) if (l.layer === 'front') {
      const [hx, hy] = l.a || hip, [kx, ky] = l.knee, [fx, fy] = l.foot;
      drawBend([hx, hy], [kx, ky], [fx, fy - 5], INK_PRIMARY); drawFoot(fx, fy, l.angle || 0, l.scale || 1);
    }
    for (const a of arms) if (a.layer !== 'rear') drawRigArm(a);
  }
}
function drawRigArm(a) {
  drawBend(a.a, a.elbow, a.hand, a.width || INK_PRIMARY);
  drawHand(a.hand[0], a.hand[1], [a.hand[0] - a.elbow[0], a.hand[1] - a.elbow[1]], a.gesture || 'open', a.handScale || 1);
}
function drawLayers(layers) {
  for (const key of ['shadow', 'rearProps', 'rearLimbs', 'body', 'frontLimbs', 'frontProps', 'text']) if (layers[key]) layers[key]();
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

function buildRichLines(g, text, size, maxW, weight) {
  const chars = [];
  for (const sg of parseRich(text)) for (const ch of [...sg.t]) chars.push({ ch, red: sg.red });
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
function measureRichText(g, text, size, maxW, maxH, weight = 800) {
  const safeW = Math.max(1, Number.isFinite(maxW) ? maxW : 1e6);
  const safeH = Math.max(1, Number.isFinite(maxH) ? maxH : 1e6);
  let lo = 8, hi = Math.max(8, size), best = { size: lo, lines: [], width: 0, height: 0, lineHeight: lo * 1.16 };
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2, lines = buildRichLines(g, text, mid, safeW, weight);
    g.font = `${weight} ${mid}px ${F_BOLD}`;
    const width = Math.max(0, ...lines.map(line => g.measureText(line.map(c => c.ch).join('').trim()).width));
    const lineHeight = mid * 1.18, height = lines.length * lineHeight;
    if (width <= safeW + 0.25 && height <= safeH + 0.25) { best = { size: mid, lines, width, height, lineHeight }; lo = mid; }
    else hi = mid;
  }
  return best;
}
function drawRichText(g, text, cx, cy, size, maxW, prog = 1, align = 'center', weight = 800, maxH = Infinity) {
  const layout = measureRichText(g, text, size, maxW, maxH, weight);
  if (!layout.lines.length) return { w: 0, h: 0, size: layout.size };
  const totalChars = layout.lines.reduce((a, line) => a + line.length, 0);
  const showN = prog >= 0.999 ? totalChars : Math.max(1, Math.ceil(cl(prog) * totalChars));
  g.save(); g.font = `${weight} ${layout.size}px ${F_BOLD}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  let drawn = 0;
  for (let li = 0; li < layout.lines.length; li++) {
    const line = layout.lines[li], str = line.map(c => c.ch).join('').trimEnd(), width = g.measureText(str).width;
    let x = align === 'left' ? cx : align === 'right' ? cx - width : cx - width / 2;
    const y = cy - layout.height / 2 + (li + 0.5) * layout.lineHeight;
    for (const c of line) {
      if (drawn >= showN) break;
      g.fillStyle = c.red ? RED : INK; g.fillText(c.ch, x, y); x += g.measureText(c.ch).width; drawn++;
    }
  }
  g.restore();
  return { w: layout.width, h: layout.height, size: layout.size };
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

function drawIconV2(name, cx, cy, s, t = 0, extra = '') {
  _g.save(); _g.translate(cx, cy); _g.scale(s, s);
  const outline = (points, fill = '#F6EBD4', width = INK_PRIMARY) => drawHatchedPoly(points, fill, 10, -Math.PI/4);
  const brain = (scale = 1) => {
    _g.save(); _g.scale(scale,scale);
    const brainPath=()=>{_g.moveTo(-96,18);_g.bezierCurveTo(-123,-16,-101,-73,-58,-75);_g.bezierCurveTo(-28,-104,32,-94,53,-69);_g.bezierCurveTo(104,-65,122,-18,100,20);_g.bezierCurveTo(83,48,50,43,27,39);_g.bezierCurveTo(-6,56,-44,47,-61,37);_g.bezierCurveTo(-83,47,-104,38,-96,18);_g.closePath();};_g.beginPath();brainPath();_g.fillStyle='#F0DFBF';_g.fill();setStroke(INK_PRIMARY);_g.stroke();drawHatchPath(brainPath,-126,-106,252,174,16);
    const folds=[[-78,-29,-60,-52,-29,-47,-16,-23],[-82,3,-55,-15,-32,9,-4,-5],[-56,25,-32,8,-11,29,9,15],[-10,-66,14,-81,42,-54,67,-43],[2,-33,32,-48,60,-19,85,-29],[11,-3,40,-19,72,9,91,4],[17,23,43,12,66,32,82,23]];
    for(const [x,y,a,b,c,d,u,v] of folds){setStroke(INK_SECONDARY);_g.beginPath();_g.moveTo(x,y);_g.bezierCurveTo(a,b,c,d,u,v);_g.stroke();}
    _g.restore();
  };
  const bulb = (rays = true) => {
    if(rays) for(let i=0;i<9;i++){const a=-Math.PI*1.18+i*Math.PI*1.36/8;wLine(Math.cos(a)*68,-26+Math.sin(a)*68,Math.cos(a)*82,-26+Math.sin(a)*82,INK_SECONDARY,'rgba(22,19,16,.78)');}
    const bulbPath=()=>{_g.moveTo(-48,-26);_g.bezierCurveTo(-57,-73,-24,-93,0,-93);_g.bezierCurveTo(37,-93,58,-60,48,-26);_g.bezierCurveTo(42,-6,25,5,22,23);_g.lineTo(-22,23);_g.bezierCurveTo(-25,5,-42,-6,-48,-26);_g.closePath();};_g.beginPath();bulbPath();_g.fillStyle='#FFF4D6';_g.fill();setStroke(INK_PRIMARY);_g.stroke();drawHatchPath(bulbPath,-57,-96,114,124,16);
    wBox(-23,22,46,24,INK_SECONDARY,INK,'#D9C39E',.35);wLine(-19,30,19,30,INK_FINE);wLine(-18,39,18,39,INK_FINE);wLine(-12,46,-12,52,INK_SECONDARY);wLine(12,46,12,52,INK_SECONDARY);
  };
  const book = (x,y,w,h,fill) => {outline([[x-w/2,y-h/2+9],[x,y-h/2],[x+w/2,y-h/2+9],[x+w/2,y+h/2-7],[x,y+h/2],[x-w/2,y+h/2-7]],fill,INK_PRIMARY);wLine(x,y-h/2,x,y+h/2,INK_SECONDARY);wLine(x-w*.40,y+h*.28,x+w*.40,y+h*.28,INK_SECONDARY);};
  switch(name){
    case 'nao': brain(1);wOval(43,54,34,20,INK_SECONDARY,INK,'#E2CDA9',.3);for(let i=-2;i<=2;i++)wCurve([[17,51+i*7],[44,48+i*7],[70,53+i*7]],INK_FINE);wCurve([[0,42],[5,72],[11,93],[29,91],[27,45]],INK_SECONDARY);break;
    case 'dau_nao':
      _g.beginPath();_g.moveTo(-45,132);_g.bezierCurveTo(-43,91,-63,77,-72,61);_g.bezierCurveTo(-83,47,-77,36,-72,25);_g.bezierCurveTo(-101,15,-101,0,-85,-15);_g.bezierCurveTo(-83,-34,-93,-62,-68,-94);_g.bezierCurveTo(-34,-139,38,-132,73,-95);_g.bezierCurveTo(108,-59,103,8,75,40);_g.bezierCurveTo(56,65,56,93,64,132);_g.closePath();_g.fillStyle='#F2E2C4';_g.fill();setStroke(INK_PRIMARY);_g.stroke();
      _g.save();_g.translate(14,-24);brain(.56);_g.restore();wCurve([[-77,5],[-68,8],[-75,12]],INK_SECONDARY);wOval(-62,3,3.5,3.5,INK_FINE,INK,INK,.2);wCurve([[-71,40],[-57,44],[-48,41]],INK_SECONDARY);wLine(-41,130,60,130,INK_SECONDARY);break;
    case 'dna': {
      const pts=[];for(let i=0;i<=48;i++){const u=i/48,y=-112+u*224,ph=u*Math.PI*3+t*.55;pts.push({y,x1:Math.sin(ph)*47,x2:-Math.sin(ph)*47,front:Math.cos(ph)>0});}
      for(let i=2;i<pts.length-2;i+=4){const p=pts[i];wLine(p.x1,p.y,p.x2,p.y,INK_SECONDARY,'#8A7861');}
      for(const [key,col] of [['x1',RED],['x2',BLUE]]){setStroke(INK_PRIMARY,col);_g.beginPath();pts.forEach((p,i)=>i?_g.lineTo(p[key],p.y):_g.moveTo(p[key],p.y));_g.stroke();}
      for(let i=0;i<pts.length;i+=4){const p=pts[i];wOval(p.x1,p.y,4,4,INK_FINE,INK,RED,.15);wOval(p.x2,p.y,4,4,INK_FINE,INK,BLUE,.15);}
      break;
    }
    case 'sach': groundShadow(0,98,116,10);book(0,38,194,65,'#9A4F2F');book(-2,-13,176,65,'#E8E0D1');book(0,-64,158,62,'#C58B3A');drawHatch(-78,7,150,17,8);break;
    case 'video': _g.save();_g.rotate(-.07);groundShadow(0,81,102,8);outline([[-102,-68],[99,-80],[108,62],[-91,76]],'#E8D9BC');outline([[-88,-54],[83,-65],[91,40],[-78,51]],'#F9F0DD',INK_SECONDARY);wOval(3,-6,27,25,INK_SECONDARY,RED,'#FFF5E7',.2);wPoly([[-6,-20],[18,-6],[-6,8]],INK_SECONDARY,RED,true,RED,.2);wLine(-76,57,83,47,INK_SECONDARY,'#9B8970');wLine(-76,57,5,51,INK_SECONDARY,RED);_g.restore();break;
    case 'bong_den': bulb(true);break;
    case 'nao_den':
      for(let i=0;i<5;i++){const a=-Math.PI*.42+i*Math.PI*.16;wLine(12+Math.cos(a)*94,-26+Math.sin(a)*94,12+Math.cos(a)*112,-26+Math.sin(a)*112,INK_SECONDARY,'rgba(22,19,16,.80)');}
      // One continuous glass contour joins brain lobes to the bulb shoulder and threaded base.
      _g.beginPath();_g.moveTo(-8,38);_g.bezierCurveTo(-32,52,-68,39,-76,16);_g.bezierCurveTo(-108,-4,-105,-47,-77,-62);_g.bezierCurveTo(-68,-98,-22,-107,5,-83);_g.bezierCurveTo(39,-108,83,-80,83,-43);_g.bezierCurveTo(108,-17,93,14,69,30);_g.bezierCurveTo(56,40,48,53,48,67);_g.lineTo(-48,67);_g.bezierCurveTo(-48,53,-31,44,-8,38);_g.closePath();_g.fillStyle='#F8EBD0';_g.fill();setStroke(INK_PRIMARY);_g.stroke();
      wCurve([[-68,-27],[-49,-49],[-27,-36],[-15,-22]],INK_SECONDARY);wCurve([[-72,0],[-49,-13],[-26,5],[-9,-3]],INK_SECONDARY);wCurve([[-52,23],[-34,10],[-20,27],[-5,17]],INK_SECONDARY);
      wCurve([[4,-82],[6,-20],[4,66]],INK_SECONDARY,'rgba(22,19,16,.45)');
      wCurve([[22,64],[24,18],[28,-8]],INK_SECONDARY);wCurve([[46,64],[48,18],[54,-8]],INK_SECONDARY);
      wCurve([[28,-8],[33,-28],[41,-10],[49,-28],[54,-8]],INK_PRIMARY,RED);
      wCurve([[68,-52],[78,-26],[73,0]],INK_FINE,'rgba(255,252,240,.85)');
      wLine(-39,68,39,68,INK_SECONDARY);wLine(-36,77,36,77,INK_SECONDARY);wLine(-28,86,28,86,INK_SECONDARY);wCurve([[-18,86],[0,95],[18,86]],INK_SECONDARY);break;
    case 'dong_ho':
      groundShadow(0,100,79,8);wLine(-47,-81,-63,-99,INK_PRIMARY);wLine(47,-81,63,-99,INK_PRIMARY);wOval(-62,-96,21,13,INK_SECONDARY,INK,'#D8B97D',.3);wOval(62,-96,21,13,INK_SECONDARY,INK,'#D8B97D',.3);wLine(0,-78,0,-94,INK_PRIMARY);wOval(0,-96,9,6,INK_SECONDARY,INK,'#D8B97D',.2);wOval(0,0,76,76,INK_PRIMARY,INK,'#F5E9D0',.35);
      for(let i=0;i<12;i++){const a=i*Math.PI/6-Math.PI/2,r1=i%3===0?57:64,r2=69;wLine(Math.cos(a)*r1,Math.sin(a)*r1,Math.cos(a)*r2,Math.sin(a)*r2,i%3===0?INK_SECONDARY:INK_FINE);}
      wLine(-47,76,-54,89,INK_PRIMARY);wLine(47,76,54,89,INK_PRIMARY);wLine(0,0,0,-38,INK_PRIMARY);wLine(0,0,36,20,INK_SECONDARY,RED);wOval(0,0,5,5,INK_FINE,INK,INK,.2);break;
    case 'bieu_do':
      wLine(-100,75,100,75,INK_PRIMARY);wLine(-100,75,-100,-82,INK_PRIMARY);
      [35,57,78,105].forEach((h,i)=>{const x=-78+i*43;drawHatchedPoly([[x,75-h],[x+29,75-h],[x+29,75],[x,75]],i===3?'#5F9C62':'#D8C29C',8);});
      wCurve([[-78,-39],[-31,-63],[19,-93],[83,-119]],INK_PRIMARY,RED);wLine(83,-119,67,-118,INK_PRIMARY,RED);wLine(83,-119,77,-102,INK_PRIMARY,RED);break;
    case 'muc_tieu':
      groundShadow(0,92,84,8);wOval(0,0,82,82,INK_PRIMARY,RED,'#F4E8D0',.3);wOval(0,0,55,55,INK_PRIMARY,INK,'#F4E8D0',.3);wOval(0,0,27,27,INK_PRIMARY,RED,RED,.3);
      wLine(89,-88,7,-7,INK_PRIMARY);wLine(72,-88,91,-91,INK_SECONDARY);wLine(91,-91,88,-72,INK_SECONDARY);wLine(7,-7,18,-7,INK_SECONDARY);wLine(7,-7,7,-18,INK_SECONDARY);break;
    case 'tien':
      for(let i=0;i<3;i++){const x=-80+i*8,y=-43+i*17;drawHatchedPoly([[x,y],[x+150,y+7],[x+146,y+79],[x-4,y+71]],'#D3E2C5',10);wLine(x+12,y+15,x+134,y+21,INK_FINE);wOval(x+77,y+43,24,17,INK_SECONDARY,INK,'rgba(255,255,255,.28)',.2);wLine(x+4,y+60,x+19,y+63,INK_SECONDARY);wLine(x+127,y+18,x+141,y+19,INK_SECONDARY);}
      _g.font=`900 39px ${F_BOLD}`;_g.fillStyle=GREEN;_g.textAlign='center';_g.textBaseline='middle';_g.fillText('$',2,16);break;
    case 'ten_lua':
      groundShadow(0,113,47,7);_g.translate(0,Math.sin(t*5)*3);drawHatchedPoly([[0,-112],[36,-57],[35,42],[-35,42],[-36,-57]],'#F5EBD7',8);wOval(0,-35,16,17,INK_SECONDARY,BLUE,'#D7E5F2',.3);wLine(-25,-60,25,-60,INK_FINE);wLine(-28,18,-39,51,INK_SECONDARY);wLine(28,18,39,51,INK_SECONDARY);drawHatchedPoly([[-34,18],[-64,62],[-30,49]],'#D63B37',7);drawHatchedPoly([[34,18],[64,62],[30,49]],'#D63B37',7);_g.beginPath();_g.moveTo(-18,45);_g.quadraticCurveTo(-27,83,0,109);_g.quadraticCurveTo(27,83,18,45);_g.closePath();_g.fillStyle='#E7A336';_g.fill();setStroke(INK_SECONDARY,RED);_g.stroke();wCurve([[0,58],[0,78],[0,91]],INK_FINE,'#FFF0B9');break;
    case 'trai_tim':
      _g.scale(1+Math.sin(t*3)*.02,1+Math.sin(t*3)*.02);const heartPath=()=>{_g.moveTo(0,79);_g.bezierCurveTo(-26,58,-109,9,-104,-41);_g.bezierCurveTo(-99,-91,-35,-92,0,-48);_g.bezierCurveTo(37,-92,99,-91,104,-41);_g.bezierCurveTo(109,9,26,58,0,79);_g.closePath();};_g.beginPath();heartPath();_g.fillStyle='#D93239';_g.fill();setStroke(INK_PRIMARY);_g.stroke();drawHatchPath(heartPath,-105,-94,210,174,16,-.75);wCurve([[-73,-41],[-65,-65],[-35,-65]],INK_SECONDARY,'rgba(255,239,215,.75)');break;
    case 'khoa':
      groundShadow(0,82,67,7);_g.beginPath();_g.moveTo(-39,-25);_g.lineTo(-39,-60);_g.bezierCurveTo(-39,-112,39,-112,39,-60);_g.lineTo(39,-25);setStroke(INK_PRIMARY);_g.stroke();wLine(-28,-59,-28,-30,INK_SECONDARY);drawHatchedPoly([[-57,-25],[57,-25],[57,69],[-57,69]],'#D5B478',9);wLine(-48,-15,48,-15,INK_SECONDARY);wOval(0,12,12,13,INK_SECONDARY,INK,INK,.2);wLine(0,22,0,48,INK_PRIMARY);wOval(0,53,4,4,INK_FINE,INK,'#211A13',.2);break;
    case 'ngon_ngu': {
      drawStickV2(0,57,.66,'doc_sach',t);
      const words=['ENGLISH','VIỆT','日本語','한국어','FRANÇAIS','ESPAÑOL'];_g.font=`700 20px ${F_HAND}`;
      const widths=words.map(w=>_g.measureText(w).width), gap=13, total=widths.reduce((a,b)=>a+b,0)+gap*(words.length-1), radius=Math.max(154,total/Math.PI), angleSpan=total/radius;
      let cursor=-angleSpan/2;
      words.forEach((w,i)=>{const arc=(widths[i]+(i<words.length-1?gap:0))/radius,a=Math.PI/2+cursor+arc/2;_g.save();_g.translate(Math.cos(a)*radius,-42-Math.sin(a)*radius);_g.rotate(a-Math.PI/2);_g.fillStyle=INK;_g.textAlign='center';_g.textBaseline='middle';_g.fillText(w,0,0);_g.restore();cursor+=arc;});break;
    }
    case 'dam_may': {
      const msg=extra||'*Hoạt* Động Ra Sao?';const m=measureRichText(_g,msg,34,206,75,800),w=Math.max(192,m.width+52),h=Math.max(132,m.height+50),x=-w/2,y=-h/2;
      const cloudPath=()=>{_g.moveTo(x+w*.17,y+h*.75);_g.bezierCurveTo(x-10,y+h*.75,x-23,y+h*.57,x-14,y+h*.44);_g.bezierCurveTo(x-20,y+h*.20,x+10,y+h*.08,x+w*.30,y+h*.18);_g.bezierCurveTo(x+w*.42,y-8,x+w*.59,y-7,x+w*.68,y+h*.18);_g.bezierCurveTo(x+w*.92,y+h*.10,x+w+10,y+h*.30,x+w*.91,y+h*.48);_g.bezierCurveTo(x+w+7,y+h*.70,x+w*.79,y+h*.81,x+w*.66,y+h*.75);_g.bezierCurveTo(x+w*.53,y+h*.94,x+w*.29,y+h*.91,x+w*.17,y+h*.75);_g.closePath();};_g.beginPath();cloudPath();_g.fillStyle='#F8EBD2';_g.fill();setStroke(INK_PRIMARY);_g.stroke();drawHatchPath(cloudPath,x-20,y-4,w+40,h+10,14);wOval(x+w*.25,y+h*.90,12,8.5,INK_SECONDARY,INK,'#F8EBD2',.3);wOval(x+w*.17,y+h*1.03,7.5,5.5,INK_SECONDARY,INK,'#F8EBD2',.25);wOval(x+w*.11,y+h*1.13,4.5,3.5,INK_FINE,INK,'#F8EBD2',.2);drawRichText(_g,msg,0,-4,34,w-48,1,'center',800,h-50);break;
    }
    case 'bong_thoai': {
      const msg=extra||'*Hỏi* Ngay!';const m=measureRichText(_g,msg,38,208,82,800),w=Math.max(174,m.width+48),h=Math.max(91,m.height+34),x=-w/2,y=-h/2;
      const bubblePath=()=>{_g.moveTo(x+17,y);_g.lineTo(x+w-17,y);_g.quadraticCurveTo(x+w,y,x+w,y+17);_g.lineTo(x+w,y+h-20);_g.quadraticCurveTo(x+w,y+h-4,x+w-18,y+h-4);_g.lineTo(x+55,y+h-4);_g.lineTo(x+30,y+h+25);_g.lineTo(x+29,y+h-4);_g.lineTo(x+17,y+h-4);_g.quadraticCurveTo(x,y+h-4,x,y+h-21);_g.lineTo(x,y+17);_g.quadraticCurveTo(x,y,x+17,y);_g.closePath();};_g.beginPath();bubblePath();_g.fillStyle='#F7EBD4';_g.fill();setStroke(INK_PRIMARY);_g.stroke();drawHatchPath(bubblePath,x,y,w,h+26,15);drawRichText(_g,msg,0,y+h/2-4,38,w-34,1,'center',800,h-31);break;
    }
    case 'khung_chu': {
      const msg=extra||'*Ý* Chính';const m=measureRichText(_g,msg,40,224,112,850),w=Math.max(176,m.width+42),h=Math.max(84,m.height+32);drawHatchedPoly([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],'#F6EBD4',13);drawRichText(_g,msg,0,0,40,w-30,1,'center',850,h-25);break;
    }
    default: bulb(false);
  }
  _g.restore();
}
drawStick = drawStickV2;
drawIcon = drawIconV2;

// Revised pose sheet. Each composition paints through the same explicit depth stack.
function drawStickV2(cx, cy, s, pose = 'chi_phai', t = 0, extra = '') {
  _g.save(); _g.translate(cx, cy); _g.scale(s, s);
  if (pose === 'chi_trai') { _g.scale(-1, 1); pose = 'chi_phai'; }
  const bob = Math.sin(t * 2.8) * 2.4, sway = Math.sin(t * 2.1) * 3.2;
  const standing = (mood = 'cuoi', arms = [], legs = null, head = [0, -126], hip = [0, 32], shoulder = [0, -80], extras = {}) => ({
    head, shoulder, hip, mood, dir: extras.dir || 1, headR: extras.headR || 36, arms,
    legs: legs || [
      { a: hip, knee: [-30, 94], foot: [-42, 160], angle: -0.10 },
      { a: hip, knee: [28, 94], foot: [42, 160], angle: 0.12, layer: 'front' },
    ], ...extras,
  });
  const arm = (a, elbow, hand, gesture = 'open', layer = 'front') => ({ a, elbow, hand, gesture, layer });
  const drawBook = (x, y, w, h, open = true) => {
    if (!open) {
      drawHatchedPoly([[x - w/2, y - h/2], [x + w/2, y - h/2 + 8], [x + w/2, y + h/2], [x - w/2, y + h/2 - 8]], '#B8753E', 10);
      wLine(x - w/2 + 7, y - h/2 + 9, x + w/2 - 7, y - h/2 + 16, INK_SECONDARY);
      return;
    }
    _g.save();
    _g.beginPath(); _g.moveTo(x, y - h/2 + 8); _g.bezierCurveTo(x - w*.18, y - h*.58, x - w*.40, y - h*.52, x - w/2, y - h/2);
    _g.lineTo(x - w/2 + 7, y + h/2 - 8); _g.bezierCurveTo(x - w*.30, y + h*.38, x - w*.16, y + h*.50, x, y + h/2); _g.closePath();
    _g.fillStyle = '#F7EBD2'; _g.fill(); setStroke(INK_PRIMARY); _g.stroke();
    _g.beginPath(); _g.moveTo(x, y - h/2 + 8); _g.bezierCurveTo(x + w*.18, y - h*.58, x + w*.40, y - h*.52, x + w/2, y - h/2);
    _g.lineTo(x + w/2 - 7, y + h/2 - 8); _g.bezierCurveTo(x + w*.30, y + h*.38, x + w*.16, y + h*.50, x, y + h/2); _g.closePath();
    _g.fillStyle = '#F7EBD2'; _g.fill(); setStroke(INK_PRIMARY); _g.stroke();
    wCurve([[x, y-h/2+8], [x+2, y], [x, y+h/2]], INK_SECONDARY);
    for (let i=0;i<4;i++) { const yy=y-h*.25+i*h*.16; wCurve([[x-w*.39,yy],[x-w*.25,yy+3],[x-w*.07,yy+5]],INK_SECONDARY); wCurve([[x+w*.39,yy],[x+w*.25,yy+3],[x+w*.07,yy+5]],INK_SECONDARY); }
    _g.restore();
  };
  const drawChair = (x, y, w, h, wood = '#D9BD91') => {
    groundShadow(x, y + h + 8, w*.72, 10);
    drawHatchedPoly([[x-w*.46,y-h],[x+w*.46,y-h],[x+w*.46,y-h*.22],[x-w*.46,y-h*.22]],wood,10);
    drawHatchedPoly([[x-w*.62,y-h*.16],[x+w*.62,y-h*.16],[x+w*.62,y],[x-w*.62,y]],'#E4CAA1',9);
    wLine(x-w*.5,y, x-w*.55,y+h, INK_PRIMARY); wLine(x+w*.5,y, x+w*.55,y+h, INK_PRIMARY);
    wLine(x-w*.18,y, x-w*.20,y+h, INK_SECONDARY); wLine(x+w*.18,y, x+w*.20,y+h, INK_SECONDARY);
    wLine(x-w*.55,y+h,x+w*.55,y+h,INK_SECONDARY);
  };
  const drawDesk = (x1, x2, y, depth = 16) => {
    groundShadow((x1 + x2) / 2, y + depth + 82, (x2 - x1) * 0.46, 8);
    drawHatchedPoly([[x1,y],[x2,y],[x2-8,y+depth],[x1+8,y+depth]],'#E4CAA0',11);
    wLine(x1+6,y+depth,x1+6,y+depth+78,INK_PRIMARY); wLine(x2-6,y+depth,x2-6,y+depth+78,INK_PRIMARY);
  };
  const drawChest = (x, y, w, h) => {
    groundShadow(x+w/2,y+h+10,w*.68,9);
    drawHatchedPoly([[x,y+10],[x+w,y+10],[x+w,y+h],[x,y+h]],'#BD7A35',9);
    drawHatchedPoly([[x,y+10],[x+w,y+10],[x+w-5,y-h*.34],[x+5,y-h*.34]],'#E2B75E',8);
    wLine(x,y+10,x+8,y+2,INK_SECONDARY); wLine(x+w,y+10,x+w-8,y+2,INK_SECONDARY);
    wLine(x,y+h*.58,x+w,y+h*.58,INK_SECONDARY); wBox(x+w*.45,y+h*.40,w*.12,h*.30,INK_SECONDARY,INK,'#E8C777',0.4);
    for (const xx of [x+8,x+w-8]) { wOval(xx,y+h*.72,3,5,INK_FINE,INK,'#EBC96F',0.2); }
    drawHatch(x+5,y+12,w-10,h*.44,10,-Math.PI/4);
  };
  const drawTrophy = (x, y, w, h) => {
    drawHatchedPoly([[x-w*.30,y],[x+w*.30,y],[x+w*.22,y+h*.56],[x-w*.22,y+h*.56]],'#E7B83E',8);
    wCurve([[x-w*.30,y+8],[x-w*.62,y+4],[x-w*.62,y+h*.32],[x-w*.24,y+h*.34]],INK_PRIMARY);
    wCurve([[x+w*.30,y+8],[x+w*.62,y+4],[x+w*.62,y+h*.32],[x+w*.24,y+h*.34]],INK_PRIMARY);
    wLine(x,y+h*.56,x,y+h*.80,INK_PRIMARY); wLine(x-w*.28,y+h*.82,x+w*.28,y+h*.82,INK_PRIMARY);
    drawHatchedPoly([[x-w*.40,y+h*.82],[x+w*.40,y+h*.82],[x+w*.48,y+h],[x-w*.48,y+h]],'#C78A32',8);
    wOval(x,y+h*.25,w*.12,w*.09,INK_SECONDARY,INK,'rgba(255,245,205,.65)',0.2);
  };
  const drawPuzzlePair = () => {
    const leftPath=()=>{_g.moveTo(-60,-42);_g.lineTo(0,-42);_g.lineTo(0,-18);_g.bezierCurveTo(22,-18,22,4,0,4);_g.lineTo(0,32);_g.lineTo(-60,32);_g.closePath();};
    const rightPath=()=>{_g.moveTo(0,-42);_g.lineTo(60,-42);_g.lineTo(60,32);_g.lineTo(0,32);_g.lineTo(0,4);_g.bezierCurveTo(22,4,22,-18,0,-18);_g.closePath();};
    for(const [path,x,fill] of [[leftPath,-65,'#F4E8D0'],[rightPath,-5,'#E8D7B8']]){_g.beginPath();path();_g.fillStyle=fill;_g.fill();setStroke(INK_PRIMARY);_g.stroke();drawHatchPath(path,x,-48,70,88,11);}
  };
  const paint = (rig, opts = {}) => drawLayers({
    shadow: opts.shadow || (() => groundShadow(0, 166, 66, 12)),
    rearProps: opts.rearProps,
    rearLimbs: () => drawRig(rig, 'rear', t),
    body: () => drawRig(rig, 'body', t),
    frontLimbs: () => drawRig(rig, 'front', t),
    frontProps: opts.frontProps,
    text: opts.text,
  });
  const baseArms = [arm([0,-75],[-48,-52],[-53,-8],'open','rear'),arm([0,-75],[48,-58],[122,-62],'point','front')];
  const stand = standing('cuoi',baseArms);

  switch (pose) {
    case 'chi_phai': paint(stand); break;
    case 'doc_sach': {
      const r=standing('cuoi',[arm([-4,-78],[-54,-34],[-76,12],'grip','front'),arm([4,-78],[54,-34],[76,12],'grip','front')],
        [{a:[-20,28],knee:[-74,62],foot:[-94,148],angle:-.1},{a:[20,28],knee:[74,62],foot:[94,148],angle:.1,layer:'front'}],[-4,-123],[0,24],[0,-82],{headR:35});
      drawLayers({shadow:()=>groundShadow(0,158,100,13),rearProps:()=>wOval(0,70,91,11,INK_SECONDARY,INK,'#D4B88C',.35),rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t),frontProps:()=>{drawBook(0,35,178,94,true);drawHand(-76,12,[-1,-.1],'grip');drawHand(76,12,[1,-.1],'grip');}}); break;
    }
    case 'viet_bai': {
      const r=standing('cuoi',[arm([-2,-74],[-42,-34],[-32,16],'open','rear'),arm([3,-74],[52,-52],[62,12],'grip','front')],
        [{a:[-15,24],knee:[-58,83],foot:[-70,151]},{a:[15,24],knee:[64,84],foot:[78,151],layer:'front'}],[0,-117],[0,24],[0,-78],{headR:35});
      drawLayers({shadow:()=>groundShadow(0,160,118,12),rearProps:()=>{drawDesk(-145,145,16,16);wOval(0,71,82,10,INK_SECONDARY,INK,'#D4B88C',.3);},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t),frontProps:()=>{drawHatchedPoly([[-70,24],[76,24],[94,44],[-52,44]],'#F8EED9',9);for(let i=0;i<3;i++)wLine(-40,31+i*4,25,35+i*4,INK_FINE,PENCIL);drawHand(62,12,[1,-.5],'grip');wLine(62,12,52,31,INK_SECONDARY);}}); break;
    }
    case 'hoc_ban': {
      const r=standing('cuoi',[arm([-2,-78],[-40,-36],[-20,6],'grip','rear'),arm([2,-78],[42,-36],[22,6],'grip','front')],
        [{a:[-15,25],knee:[-56,82],foot:[-66,148]},{a:[15,25],knee:[57,82],foot:[68,148],layer:'front'}],[16,-119],[0,22],[16,-79],{headR:34});
      drawLayers({shadow:()=>groundShadow(0,159,143,13),rearProps:()=>{drawDesk(-154,154,5,17);for(let i=0;i<3;i++)drawBook(-118,0-i*17,58,17,false);for(let i=0;i<3;i++)drawBook(118,0-i*17,58,17,false);wLine(-55,4,-55,-63,INK_SECONDARY);drawHatchedPoly([[-88,-62],[-30,-62],[-42,-36],[-78,-36]],'#E8D7B8',8);wLine(-83,-34,-27,-34,INK_FINE,'rgba(238,194,113,.7)');wLine(-83,-34,-57,4,INK_FINE,'rgba(238,194,113,.46)');wLine(-27,-34,-4,4,INK_FINE,'rgba(238,194,113,.46)');},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t),frontProps:()=>{drawBook(22,2,104,46,true);drawHand(-24,6,[-1,0],'grip');drawHand(68,6,[1,0],'grip');}}); break;
    }
    case 'may_tinh': {
      const r=standing('cuoi',[arm([-8,-73],[-50,-36],[-79,-8],'open','rear'),arm([4,-73],[42,-38],[-96,-59],'point','front')],
        [{a:[-10,25],knee:[-60,80],foot:[-63,147]},{a:[10,25],knee:[62,80],foot:[64,147],layer:'front'}],[43,-111],[0,21],[35,-70],{headR:35,dir:-1});
      drawLayers({shadow:()=>groundShadow(-2,160,132,12),rearProps:()=>{drawChair(130,52,66,117);drawDesk(-153,71,0,15);wBox(-135,-111,115,89,INK_PRIMARY,INK,'#F6EBD1',.4);wLine(-78,-22,-78,-1,INK_SECONDARY);wLine(-99,-1,-57,-1,INK_SECONDARY);_g.save();_g.translate(-78,-68);_g.rotate(t*1.1);wCurve([[-28,-2],[-15,-23],[7,-22],[22,-5]],INK_SECONDARY);wCurve([[-25,10],[-10,27],[10,20],[27,3]],INK_SECONDARY);wPoly([[21,-10],[29,-5],[21,1]],INK_SECONDARY,INK,true,INK,.2);wPoly([[-24,5],[-32,0],[-24,-7]],INK_SECONDARY,INK,true,INK,.2);_g.restore();},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t)}); break;
    }
    case 'da_man_hinh': {
      const r=standing('chan',[arm([-8,2],[-42,14],[-55,20],'open','rear'),arm([8,2],[42,14],[54,20],'open','front')],
        [{a:[-13,48],knee:[-47,91],foot:[-48,140]},{a:[13,48],knee:[48,91],foot:[49,140],layer:'front'}],[0,-29],[0,45],[0,7],{headR:28});
      drawLayers({shadow:()=>groundShadow(0,151,120,11),rearProps:()=>{const xs=[-138,-46,46],ys=[-231,-158];for(let j=0;j<2;j++)for(let i=0;i<3;i++){const x=xs[i],y=ys[j];wBox(x,y,84,64,INK_SECONDARY,INK,'#F6EBD1',.35);if((i+j)%3===0){wLine(x+9,y+50,x+26,y+32,INK_SECONDARY);wLine(x+26,y+32,x+43,y+41,INK_SECONDARY);wLine(x+43,y+41,x+72,y+15,INK_SECONDARY);}else if((i+j)%3===1){for(let k=0;k<4;k++){const bh=15+((k*13+i*9+j*7)%26);drawHatchedPoly([[x+10+k*17,y+54-bh],[x+22+k*17,y+54-bh],[x+22+k*17,y+54],[x+10+k*17,y+54]],k===3?GREEN:'#D9C29A',8);}}else{wOval(x+42,y+31,21,20,INK_SECONDARY,INK,'#F6EBD1',.2);wLine(x+42,y+12,x+42,y+50,INK_FINE);wLine(x+23,y+31,x+61,y+31,INK_FINE);}}drawDesk(-158,158,-82,14);drawChair(0,92,83,79);},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t)}); break;
    }
    case 'leo_thang': {
      const phase=t*2.8, lift=Math.sin(phase)*10, x=-42+Math.sin(phase)*12;
      const r=standing('quyet_tam',[arm([x,-70],[x+35,-47],[x+62,-47],'grip','rear'),arm([x,-70],[x-28,-48],[x-44,-22],'open','front')],
        [{a:[x-8,30],knee:[x+22,65-lift],foot:[x+42,66-lift],angle:.1},{a:[x+8,30],knee:[x-32,101],foot:[x-47,104],angle:-.1,layer:'front'}],[x,-114],[x,24],[x,-72],{headR:27});
      drawLayers({shadow:()=>groundShadow(-3,162,140,11),rearProps:()=>{for(let i=0;i<5;i++){const sx=-145+i*43,sy=156-i*39;drawHatchedPoly([[sx,sy-13],[sx+43,sy-13],[sx+43,sy],[sx,sy]],'#D7B783',7);wLine(sx+40,sy-13,sx+40,sy-42,INK_PRIMARY);}drawChest(85,-183,68,42);for(let i=0;i<5;i++)wLine(130+i*8,-194-i%2*10,137+i*8,-211-i%2*10,INK_FINE,'rgba(191,135,42,.7)');},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t)}); break;
    }
    case 'dao_kho_bau': {
      const r=standing('cuoi',[arm([-2,-74],[-48,-124],[-54,-160],'grip','rear'),arm([2,-74],[50,-124],[56,-160],'grip','front')],null,[0,-122],[0,31],[0,-78],{headR:30});
      drawLayers({shadow:()=>groundShadow(0,164,108,11),rearProps:()=>{wLine(-154,158,154,158,INK_PRIMARY);drawHatchedPoly([[-117,158],[-84,158],[-92,143],[-111,144]],'#90714C',8);drawCurve([[-101,145],[-98,94],[-85,29]],INK_PRIMARY);drawHatchedPoly([[-91,35],[-77,36],[-70,61],[-98,60]],'#B7A27D',7);drawChest(-55,-209,112,47);},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t)}); break;
    }
    case 'hai_nguoi_ghep': {
      const gap=4+Math.sin(t*2)*3;
      drawLayers({shadow:()=>groundShadow(0,165,150,12),rearLimbs:()=>{for(const side of [-1,1]){const x=side*118;const r=standing('cuoi',[arm([x,-72],[x-side*35,-45],[x-side*62,-21],'grip','front')],[{a:[x-7,27],knee:[x-25,92],foot:[x-28,156]},{a:[x+7,27],knee:[x+25,92],foot:[x+28,156],layer:'front'}],[x,-116],[x,25],[x,-79],{headR:31});drawRig(r,'rear',t);}},body:()=>{for(const side of [-1,1]){const x=side*118;const r=standing('cuoi',[],null,[x,-116],[x,25],[x,-79],{headR:31});drawRig(r,'body',t);}},frontLimbs:()=>{for(const side of [-1,1]){const x=side*118;drawRigArm(arm([x,-69],[x-side*40,-45],[-side*(23+gap),-18],'grip','front'));}},frontProps:()=>{drawPuzzlePair();drawHand(23,-18,[1,0],'grip');drawHand(-23,-18,[-1,0],'grip');}}); break;
    }
    case 'hai_nguoi_dna': {
      const left=standing('cuoi',[arm([-125,-79],[-146,-61],[-147,-42],'grip','front')],[{a:[-132,26],knee:[-145,92],foot:[-149,154]},{a:[-118,26],knee:[-105,92],foot:[-100,154],layer:'front'}],[-126,-115],[-126,24],[-126,-79],{headR:28});
      const right=standing('ngac_nhien',[arm([-44,-75],[-15,-58],[25,-63],'point','front')],[{a:[-52,26],knee:[-65,92],foot:[-69,154]},{a:[-36,26],knee:[-23,92],foot:[-18,154],layer:'front'}],[-44,-112],[-44,24],[-44,-77],{headR:28});
      drawLayers({shadow:()=>groundShadow(-52,161,106,11),rearProps:()=>drawIcon('dna',94,-33,.58,t),rearLimbs:()=>{drawRig(left,'rear',t);drawRig(right,'rear',t);},body:()=>{drawRig(left,'body',t);drawRig(right,'body',t);},frontLimbs:()=>{drawRig(left,'front',t);drawRig(right,'front',t);},frontProps:()=>{wBox(-154,-69,42,48,INK_SECONDARY,INK,'#F7EBD2',.3);for(let i=0;i<3;i++)wLine(-147,-58+i*12,-119,-56+i*12,INK_FINE);drawHand(-147,-42,[0,1],'grip');}}); break;
    }
    case 'lop_hoc': {
      drawLayers({shadow:()=>groundShadow(0,164,154,10),rearProps:()=>{drawHatchedPoly([[-160,-229],[54,-229],[54,-86],[-160,-86]],'#E9DCC2',10);wBox(-151,-219,196,125,INK_PRIMARY,INK,'#F4E8CE',.3);wLine(-123,-199,-42,-199,INK_SECONDARY);wLine(-123,-182,-76,-182,INK_SECONDARY);wOval(10,-174,17,17,INK_SECONDARY,INK,'#F4E8CE',.2);wLine(-123,-148,-63,-148,INK_SECONDARY);drawHatchedPoly([[-146,55],[-72,55],[-65,68],[-153,68]],'#D4B88B',8);drawHatchedPoly([[-50,55],[24,55],[31,68],[-57,68]],'#D4B88B',8);drawHatchedPoly([[44,55],[117,55],[124,68],[37,68]],'#D4B88B',8);},rearLimbs:()=>{for(const x of [-112,-16,80]){const r=standing('buon',[arm([x,-7],[x-10,10],[x-16,27],'open','rear')],[{a:[x-8,20],knee:[x-12,45],foot:[x-12,56]},{a:[x+8,20],knee:[x+12,45],foot:[x+12,56],layer:'front'}],[x,6],[x,20],[x,-8],{headR:18});drawRig(r,'rear',t);}},body:()=>{const r=standing('cuoi',[],[{a:[102,8],knee:[91,68],foot:[91,140]},{a:[113,8],knee:[129,68],foot:[130,140],layer:'front'}],[111,-137],[106,4],[106,-101],{headR:28});drawRig(r,'body',t);},frontLimbs:()=>{drawRigArm(arm([106,-99],[72,-112],[43,-153],'point','front'));for(const x of [-112,-16,80]){const r=standing('buon',[],null,[x,6],[x,20],[x,-8],{headR:18});drawRig(r,'body',t);drawRigArm(arm([x,-1],[x+8,16],[x+12,27],'open','front'));}},frontProps:()=>{for(const x of [-112,-16,80])wBox(x-22,38,44,30,INK_SECONDARY,INK,'#E2CAA0',.3);}}); break;
    }
    case 'buon_ghe': {
      const r=standing('buon',[arm([2,-62],[-34,-36],[-46,-6],'open','rear'),arm([6,-60],[-28,-28],[-50,10],'open','front')],
        [{a:[12,26],knee:[-48,-6],foot:[-22,30],angle:.12},{a:[12,26],knee:[-56,12],foot:[-20,44],angle:.10,layer:'front'}],[-26,-104],[12,26],[4,-66],{headR:34,dir:-1});
      drawLayers({shadow:()=>groundShadow(0,164,78,11),rearProps:()=>{drawHatchedPoly([[44,-80],[62,-78],[56,36],[38,34]],'#CDAF81',8);wCurve([[44,34],[44,48],[32,48]],INK_PRIMARY);drawHatchedPoly([[-56,44],[46,44],[48,58],[-54,58]],'#E4CAA1',9);wLine(-2,58,-2,146,INK_PRIMARY);wLine(5,58,5,146,INK_SECONDARY);wLine(-2,142,-52,158,INK_PRIMARY);wLine(2,142,54,158,INK_PRIMARY);wLine(0,142,0,160,INK_SECONDARY);wOval(-54,160,6,5,INK_SECONDARY,INK,'#5A4A38',.2);wOval(56,160,6,5,INK_SECONDARY,INK,'#5A4A38',.2);wOval(0,162,6,5,INK_SECONDARY,INK,'#5A4A38',.2);},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t)});break;
    }
    case 'quyet_tam': {
      const r=standing('quyet_tam',[arm([-1,-74],[-48,-45],[-64,-2],'grip','rear'),arm([1,-75],[37,-103],[75,-163],'grip','front')],
        [{a:[-10,23],knee:[-69,77],foot:[-91,145]},{a:[10,23],knee:[72,77],foot:[96,145],layer:'front'}],[-4,-119],[0,22],[0,-80],{headR:34});
      drawLayers({shadow:()=>groundShadow(0,155,104,11),rearProps:()=>{drawChair(0,68,90,104);},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t),frontProps:()=>{drawBook(-78,10,75,53,true);drawHand(-64,-2,[-1,0],'grip');wLine(75,-163,75,-193,INK_PRIMARY);},text:()=>{const txt=extra||'*Mỗi* Ngày Một Chút!';drawHatchedPoly([[-5,-263],[165,-263],[165,-193],[-5,-193]],'#F6E9CF',10);drawRichText(_g,txt,80,-228,25,140,1,'center',800,48);}});break;
    }
    case 'giang_bang': {
      const r=standing('cuoi',[arm([-86,-74],[-118,-44],[-112,-2],'open','rear'),arm([-82,-74],[-38,-96],[-12,-112],'point','front')],[{a:[-94,25],knee:[-110,88],foot:[-116,148]},{a:[-80,25],knee:[-64,88],foot:[-58,148],layer:'front'}],[-88,-116],[-86,24],[-86,-78],{headR:31});
      drawLayers({shadow:()=>groundShadow(16,158,148,11),rearProps:()=>{wLine(34,-22,20,150,INK_PRIMARY);wLine(142,-22,156,150,INK_PRIMARY);wLine(88,-22,88,144,INK_SECONDARY);drawHatchedPoly([[6,-172],[170,-172],[170,-22],[6,-22]],'#F5E9D0',10);wBox(12,-166,152,138,INK_PRIMARY,INK,'#F7EEDC',.25);wLine(2,-22,174,-22,INK_PRIMARY);},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t),frontProps:()=>wLine(-12,-112,32,-124,INK_SECONDARY),text:()=>drawRichText(_g,extra||'*THÀNH* CÔNG',88,-97,36,132,1,'center',850,112)});break;
    }
    case 'nhun_vai': {
      const r=standing('ngac_nhien',[arm([-4,-76],[-58,-75],[-117,-43],'up','rear'),arm([4,-76],[58,-75],[117,-43],'up','front')],null,[0,-125],[0,31],[0,-80],{headR:38});
      drawLayers({shadow:()=>groundShadow(0,165,64,11),rearProps:()=>{wLine(-146,-57,-157,-67,INK_FINE);wLine(146,-57,157,-67,INK_FINE);wLine(-12,-171,-17,-183,INK_FINE);wLine(12,-171,17,-183,INK_FINE);},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t)});break;
    }
    case 'soi_kinh': {
      const r=standing('thac_mac',[arm([44,-75],[8,-52],[-24,-22],'grip','rear'),arm([47,-73],[12,-31],[-6,0],'grip','front')],[{a:[34,29],knee:[18,93],foot:[13,156]},{a:[50,29],knee:[67,92],foot:[74,156],layer:'front'}],[47,-116],[42,27],[45,-78],{headR:35,dir:-1});
      drawLayers({shadow:()=>groundShadow(42,163,86,10),rearProps:()=>{drawHatchedPoly([[-151,-129],[-52,-109],[-69,30],[-165,10]],'#F8EEDC',10);for(let i=0;i<5;i++)wCurve([[-145,-90+i*20],[-108,-85+i*20],[-73,-78+i*20]],INK_SECONDARY);},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t),frontProps:()=>{wOval(-55,-39,30,28,INK_PRIMARY,INK,'rgba(255,251,237,.48)',.3);wLine(-34,-18,-13,1,INK_PRIMARY);wLine(-20,-9,-7,4,INK_SECONDARY);drawHand(-6,0,[-1,0],'grip');}});break;
    }
    case 'om_so': {
      const num=extra||'5';
      const r=standing('cuoi',[arm([-75,-77],[-30,-56],[-5,-48],'grip','front'),arm([-73,-70],[-3,-18],[97,-38],'grip','front')],[{a:[-74,28],knee:[-92,94],foot:[-96,157]},{a:[-60,28],knee:[-37,94],foot:[-32,157],layer:'front'}],[-76,-119],[-68,24],[-72,-80],{headR:34});
      drawLayers({shadow:()=>groundShadow(-24,164,102,11),rearProps:()=>{_g.save();_g.font='900 230px Georgia,serif';_g.textAlign='center';_g.textBaseline='middle';_g.fillStyle=INK;_g.fillText(num,79,7);_g.restore();},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t),frontProps:()=>{drawHand(-5,-48,[1,0],'grip',1.2);drawHand(97,-38,[0,1],'grip',1.2);}});break;
    }
    case 'di_bo_nao':
    case 'di_bo_den':
    case 'chay_bo': {
      const running=pose==='chay_bo', phase=t*(running?8.5:4.4), c1=Math.cos(phase), s1=Math.sin(phase);
      const bounce=running?-Math.abs(s1)*6:Math.max(0,s1)*3;
      const hip=running?[-6,26+bounce]:[0,29], shoulder=running?[12,-76+bounce]:[0,-80];
      const head=running?[22,-120+bounce]:(pose==='di_bo_nao'?[0,-124]:[0,-124+bounce]);
      const arms=running
        ?[arm([12,-74+bounce],[-24-c1*18,-48+bounce],[-54-c1*16,-24+c1*14+bounce],'fist','rear'),arm([12,-74+bounce],[46+c1*18,-54+bounce],[76+c1*16,-84-c1*14+bounce],'fist','front')]
        :[arm([0,-75],[-43-c1*10,-48],[-68-c1*14,-34],'open','rear'),arm([0,-75],[47+c1*10,-60],[72+c1*12,-34],'grip','front')];
      const legs=running
        ?[
          {a:hip,knee:[hip[0]+12+c1*48,80-Math.max(0,s1)*26],foot:[hip[0]-10+c1*62-Math.max(0,s1)*26,152-Math.max(0,s1)*44],angle:-.18},
          {a:hip,knee:[hip[0]+12-c1*48,80-Math.max(0,-s1)*26],foot:[hip[0]-10-c1*62-Math.max(0,-s1)*26,152-Math.max(0,-s1)*44],angle:.16,layer:'front'}
        ]
        :[
          {a:hip,knee:[c1*32,90-Math.max(0,s1)*14],foot:[c1*52-Math.max(0,s1)*10,157-Math.max(0,s1)*18],angle:-.12},
          {a:hip,knee:[-c1*32,90-Math.max(0,-s1)*14],foot:[-c1*52-Math.max(0,-s1)*10,157-Math.max(0,-s1)*18],angle:.12,layer:'front'}
        ];
      const r=standing('cuoi',arms,legs,head,hip,shoulder,{headR:36,headType:pose==='di_bo_nao'?'brain':''});
      drawLayers({shadow:()=>groundShadow(0,164,running?86:74,11),rearProps:()=>{if(running){for(let i=0;i<4;i++)wLine(-86-i*10,-78+i*52,-132-i*12,-78+i*52,INK_SECONDARY,'rgba(83,62,40,.42)');}if(pose==='di_bo_nao'){drawHatchedPoly([[40,-71],[106,-71],[106,-23],[40,-23]],'#D9C29B',8);wBox(43,-68,28,24,INK_FINE,INK,'#F4E8CE',.2);wLine(47,-38,98,-38,INK_SECONDARY);wLine(47,-32,94,-32,INK_FINE);for(let i=0;i<5;i++)wLine(49+i*8,-27,49+i*8,-24,INK_FINE);wOval(73,-40,8,5,INK_FINE,INK,'#F5E8CF',.2);}if(pose==='di_bo_den'){drawIcon('bong_den',91,-166,.48,t);}},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t)});break;
    }
    case 'luot_dt': {
      const r=standing('chan',[arm([-5,-75],[-28,-40],[24,-29],'grip','rear'),arm([5,-75],[43,-45],[42,-27],'grip','front')],[{a:[-7,29],knee:[-33,92],foot:[-42,156]},{a:[8,29],knee:[34,92],foot:[42,156],layer:'front'}],[-10,-115],[0,28],[0,-78],{headR:36,dir:1});
      drawLayers({shadow:()=>groundShadow(0,163,68,10),rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t),frontProps:()=>{wBox(18,-55,42,66,INK_PRIMARY,INK,'#EDE2CC',.35);wBox(23,-49,32,49,INK_SECONDARY,INK,'#D8E6E9',.2);wOval(39,4,3,3,INK_FINE,INK,INK,.2);drawHand(24,-29,[1,.1],'grip');drawHand(54,-27,[-1,.1],'grip');for(let i=0;i<3;i++)wLine(68+i*8,-53-i*5,74+i*8,-63-i*5,INK_FINE,'rgba(232,202,130,.55)');}});break;
    }
    case 'thac_mac': {
      const r=standing('thac_mac',[arm([-1,-75],[-41,-103],[-49,-137],'grip','rear'),arm([2,-73],[58,-61],[102,-56],'up','front')],null,[-22,-122],[0,31],[0,-80],{headR:36});
      drawLayers({shadow:()=>groundShadow(0,164,65,10),rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t),text:()=>{_g.save();_g.font='900 126px Georgia,serif';_g.textAlign='center';_g.textBaseline='middle';_g.fillStyle=INK;_g.fillText('?',131,-111+Math.sin(t*3)*4);_g.restore();}});break;
    }
    case 'nam_sofa': {
      const r=standing('chan',[arm([5,-51],[55,-37],[84,-20],'open','rear'),arm([12,-45],[52,-20],[63,17],'grip','front')],[{a:[-22,22],knee:[-55,9],foot:[-22,36]},{a:[0,24],knee:[41,12],foot:[72,34],layer:'front'}],[13,-61],[0,24],[0,-22],{headR:31,dir:-1});
      drawLayers({shadow:()=>groundShadow(0,139,157,14),rearProps:()=>{drawHatchedPoly([[-110,-18],[142,-18],[142,82],[-110,82]],'#D7B98B',12);wBox(-122,15,31,74,INK_PRIMARY,INK,'#D5B58A',.4);wBox(142,15,31,74,INK_PRIMARY,INK,'#D5B58A',.4);drawHatchedPoly([[-185,-32],[-118,-32],[-118,25],[-185,25]],'#2E2924',9);wLine(-168,25,-168,45,INK_SECONDARY);wLine(-130,25,-130,45,INK_SECONDARY);wLine(-167,45,-127,45,INK_SECONDARY);wOval(135,129,26,13,INK_SECONDARY,INK,'#EBD7B2',.3);wLine(115,125,105,117,INK_SECONDARY);},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t),frontProps:()=>{wOval(69,8,19,13,INK_SECONDARY,INK,'#F3E6CB',.3);wLine(55,8,81,8,INK_FINE);}});break;
    }
    case 'nang_cup': {
      const r=standing('cuoi',[arm([-5,-77],[-52,-146],[-50,-237],'grip','rear'),arm([5,-77],[52,-146],[50,-237],'grip','front')],null,[0,-126],[0,31],[0,-80],{headR:35});
      drawLayers({shadow:()=>groundShadow(0,164,67,10),rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t),frontProps:()=>{drawTrophy(0,-257,72,58);drawHand(-50,-237,[-1,0],'grip');drawHand(50,-237,[1,0],'grip');for(let i=0;i<7;i++){const a=-Math.PI*.85+i*Math.PI*1.7/6;wLine(Math.cos(a)*55,-254+Math.sin(a)*55,Math.cos(a)*72,-254+Math.sin(a)*72,INK_FINE,'rgba(188,132,38,.70)');}}});break;
    }
    case 'thien': {
      const r=standing('thien',[arm([-3,-70],[-36,-29],[-55,57],'open','rear'),arm([3,-70],[36,-29],[55,57],'open','front')],
        [{a:[0,26],knee:[-60,73],foot:[39,85]},{a:[0,26],knee:[60,73],foot:[-39,85],layer:'front'}],[0,-120],[0,23],[0,-78],{headR:35});
      drawLayers({shadow:()=>groundShadow(0,110,82,9),rearProps:()=>{for(let i=0;i<3;i++){const rr=92+i*22;_g.save();_g.globalAlpha=.18;setStroke(INK_FINE,'#4D3B29');_g.beginPath();_g.ellipse(0,-49,rr,rr*.78,0,Math.PI*1.08,Math.PI*1.92);_g.stroke();_g.restore();}wCurve([[-88,100],[0,89],[88,100]],INK_SECONDARY);},rearLimbs:()=>drawRig(r,'rear',t),body:()=>drawRig(r,'body',t),frontLimbs:()=>drawRig(r,'front',t)});break;
    }
    default: paint(stand);
  }
  _g.restore();
}

function wCurve(points, width = INK_SECONDARY, color = INK) { drawCurve(points, width, color); }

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
      // Fade only the outer 6px band, and only on near-white paper pixels.
      const p = i >> 2, x = p % w, y = (p / w) | 0;
      const edge = Math.min(x, y, w - 1 - x, h - 1 - y);
      if (edge < 6 && lum > 224) {
        const f = (1 - edge / 6) * cl((lum - 224) / 31);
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
    drawRichText(g, tk.text, cx, cy, fontSz, boxW * 0.94, prog, 'center', 800, boxH * 0.88);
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
    const sizeByPose = {
      chi_phai: [320, 350], chi_trai: [320, 350], doc_sach: [270, 350], viet_bai: [300, 350],
      hoc_ban: [320, 380], may_tinh: [320, 330], da_man_hinh: [320, 400], leo_thang: [320, 430],
      dao_kho_bau: [320, 430], hai_nguoi_ghep: [320, 350], hai_nguoi_dna: [320, 350], lop_hoc: [340, 410],
      buon_ghe: [250, 300], quyet_tam: [320, 430], giang_bang: [340, 400], nhun_vai: [320, 360],
      soi_kinh: [320, 350], om_so: [320, 360], di_bo_nao: [320, 350], di_bo_den: [320, 350],
      luot_dt: [320, 350], thac_mac: [320, 350], nam_sofa: [340, 250], chay_bo: [320, 350],
      nang_cup: [340, 500], thien: [300, 300],
    };
    const [designW, designH] = sizeByPose[tk.ten] || [320, 360];
    const s = Math.min(boxW / designW, boxH / designH);
    drawStick(0, 0, s, tk.ten, t, tk.extra);
  } else if (tk.loai === 'icon') {
    const iconSize = {
      nao: [240, 220], dau_nao: [240, 280], dna: [150, 250], sach: [230, 190], video: [230, 190],
      bong_den: [190, 240], nao_den: [250, 225], dong_ho: [190, 220], bieu_do: [230, 230],
      muc_tieu: [190, 190], tien: [230, 190], ten_lua: [160, 250], trai_tim: [190, 190], khoa: [160, 230],
      ngon_ngu: [390, 370], dam_may: [300, 230], bong_thoai: [300, 210], khung_chu: [290, 180],
    };
    const [designW, designH] = iconSize[tk.ten] || [270, 260];
    const s = Math.min(boxW / designW, boxH / designH);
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
    const cy = doc ? H * 0.65 : H * 0.64;
    drawToken(g, its.center, W * 0.5, cy, doc ? W * 0.44 : W * 0.32, doc ? H * 0.22 : H * 0.40, p0, t, imgs);
    const ar = its.around || [], n = ar.length;
    ar.forEach((tk, k) => {
      const at = span * (0.22 + k * (0.68 / Math.max(1, n)));
      const pb = cl((lt - at) / 0.34);
      if (pb <= 0) return;
      const u = n === 1 ? 0.5 : k / (n - 1);
      const ang = doc ? (-Math.PI * 0.84 + u * Math.PI * 0.68) : (-Math.PI * 0.92 + u * Math.PI * 0.84);
      const rx = doc ? W * 0.37 : W * 0.34, ry = doc ? H * 0.30 : H * 0.36;
      drawToken(g, tk, W * 0.5 + Math.cos(ang) * rx, cy + Math.sin(ang) * ry, doc ? W * 0.25 : W * 0.20, doc ? H * 0.13 : H * 0.26, pb, t, imgs, 44);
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
    if (px > 0) {
      if (onBoard) {
        const cy0 = hasTopText ? H * 0.58 : H * 0.52;
        const sB = Math.min((W * 0.66) / 340, (H * (hasTopText ? 0.62 : 0.72)) / 400);
        drawRedX(g, W * 0.5 + 88 * sB, cy0 - 97 * sB, 145 * sB, px);
      } else {
        drawRedX(g, W * 0.5, H * 0.5, Math.min(W, H) * 0.22, px);
      }
    }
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
