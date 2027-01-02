# -*- coding: utf-8 -*-
"""Xưởng Video – dựng video vẽ tay từ kịch bản.

Cách chạy:  python engine/lam_video.py job.json out/
job.json:   {"id": "...", "script": "<kịch bản>", "voice": "auto:nam"}

Phong cách: một tấm bảng lớn, máy quay lia theo lời đọc, nét đen là chính + một điểm màu,
chữ viết tay từng nét, máy quay phóng vào chỗ quan trọng, cuối mỗi chương lùi ra xem toàn cảnh.
"""
import json, math, os, re, subprocess, sys, wave
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import stroke
import kichban as KB

A = os.path.join(HERE, 'assets') + '/'
W, H, FPS = 1080, 1920, 30
PAPER = (250, 248, 243)
INK = (30, 32, 38); RED = (214, 54, 56); OR = (232, 117, 26); BLUE = (37, 99, 215)
SLATE = (74, 80, 94); GREY = (115, 120, 132)
CW, CH = 1080, 1120                       # một ô trên bảng (rộng thoáng, cân đối)
GX, GY = 460, 520                         # khe rộng để mũi tên ngang/dọc không bao giờ lòi vào khung ô đang xem
PAD = 420                                 # viền giấy dư quanh bảng để không lộ mép phẳng khi lia/thu phóng
COLS = 3
SCX, SCY = 540, 815                       # tâm vùng nội dung trên màn hình
SUB_Y = 1525
VIEW0, VIEW1 = 165, 1465                  # khung nhìn sạch (không còn logo trên đầu và thanh timeline)
PER_CHAPTER = 8                           # tối đa số ô nội dung trên một bảng
DEFAULT_PHONE = ''
GAP = 0.28                                # nghỉ giữa các ô (nhịp gọn, cuốn hơn)
OVERVIEW = 1.05                           # lùi máy xem toàn cảnh cuối chương
LEAD = 0.20
HANDF = A + 'PatrickHand-Regular.ttf'


def ffmpeg_exe():
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return 'ffmpeg'


FF = ffmpeg_exe()


def log(*a):
    print(*a, flush=True)


# =========================================================== phát âm, lời đọc
_PA = None


_PROTECT_TAG = re.compile(r'(<en>.*?</en>|\[(?:cười|cuoi|chuckle|thở dài|tho dai|sigh|hắng giọng|hang giong|clear throat)\]|<\|emotion_\d+\|>)', re.I | re.S)


def phat_am():
    global _PA
    if _PA is None:
        try:
            d = json.load(open(os.path.join(HERE, 'phat_am.json'), encoding='utf-8'))
        except Exception:
            d = {}
        mp_cs, mp_ci = {}, {}
        for k, v in (d.items() if isinstance(d, dict) else []):
            if not isinstance(k, str) or not isinstance(v, str) or k.startswith('_'):
                continue
            ks, vs = k.strip(), v.strip()
            if not ks or not vs:
                continue
            if ks.isupper() and len(ks) <= 4:
                mp_cs[ks] = vs
            else:
                mp_ci[ks.lower()] = vs
        bd_l, bd_r = r'(?<![\w\u00C0-\u1EF9])', r'(?![\w\u00C0-\u1EF9])'
        rx_cs = re.compile(bd_l + '(' + '|'.join(re.escape(k) for k in sorted(mp_cs, key=len, reverse=True)) + ')' + bd_r) if mp_cs else None
        rx_ci = re.compile(bd_l + '(' + '|'.join(re.escape(k) for k in sorted(mp_ci, key=len, reverse=True)) + ')' + bd_r, re.I) if mp_ci else None
        _PA = (rx_cs, mp_cs, rx_ci, mp_ci)
    return _PA


def clean_say(text):
    """Chuẩn hoá lời đọc song ngữ cho VieNeu-TTS (bảo vệ thẻ <en>...</en>, chữ trên bảng giữ nguyên)."""
    rx_cs, mp_cs, rx_ci, mp_ci = phat_am()
    saved = []
    def _prot(s):
        return _PROTECT_TAG.sub(lambda m: (saved.append(m.group(0)) or f'\uE000T{len(saved)-1}\uE001'), s)
    def _rest(s):
        for i, tok in enumerate(saved):
            s = s.replace(f'\uE000T{i}\uE001', tok)
        return s

    t = _prot(str(text or ''))
    if rx_ci:
        multi = {k: v for k, v in mp_ci.items() if ' ' in k}
        if multi:
            rx_m = re.compile(r'(?<![\w\u00C0-\u1EF9])(' + '|'.join(re.escape(k) for k in sorted(multi, key=len, reverse=True)) + r')(?![\w\u00C0-\u1EF9])', re.I)
            t = _prot(_rest(rx_m.sub(lambda m: multi.get(m.group(1).lower(), m.group(1)), t)))
    if rx_cs:
        t = _prot(_rest(rx_cs.sub(lambda m: mp_cs.get(m.group(1), m.group(1)), t)))
    if rx_ci:
        t = _prot(_rest(rx_ci.sub(lambda m: mp_ci.get(m.group(1).lower(), m.group(1)), t)))
    t = re.sub(r'\b(\d{1,2})/(\d{1,2})/(\d{4})\b', r'ngày \1 tháng \2 năm \3', t)
    t = re.sub(r'\b(\d{1,2})/(\d{4})\b', r'tháng \1 năm \2', t)
    t = re.sub(r'(\d)\s*[–-]\s*(\d)', r'\1 đến \2', t)
    t = re.sub(r'(\d)\s*%', r'\1 phần trăm', t)
    t = t.replace('…', ', ').replace('...', ', ').replace('–', ', ').replace('&', ' và ').replace('*', '')
    t = t.replace('→', ' sang ').replace('=', ' là ').replace('+', ' cộng ')
    t = re.sub(r'[\[\]{}<>#|_~^@]', ' ', t)
    t = _rest(t)
    t = re.sub(r'\s*,\s*,+', ', ', t)
    return re.sub(r'\s+', ' ', t).strip()


# =========================================================== giọng đọc
def read_wav(path):
    """Đọc wav bất kỳ -> mono float32 44.1 kHz (đổi qua ffmpeg cho chắc)."""
    tmp = path + '.44k.wav'
    subprocess.run([FF, '-v', 'error', '-y', '-i', path, '-ac', '1', '-ar', '44100', '-sample_fmt', 's16', tmp], check=True)
    with wave.open(tmp) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    os.remove(tmp)
    return a


def trim(a, sr=44100):
    """Cắt khoảng lặng đầu/cuối, chừa 0,06 giây."""
    if len(a) == 0:
        return a
    env = np.convolve(np.abs(a), np.ones(441) / 441, mode='same')
    thr = max(0.004, env.max() * 0.03)
    idx = np.nonzero(env > thr)[0]
    if len(idx) == 0:
        return a
    s, e = max(0, idx[0] - int(0.06 * sr)), min(len(a), idx[-1] + int(0.08 * sr))
    return a[s:e]


VOICES, USED_VOICE = [], ['']


def tts_all(texts, voice, work):
    """Đọc từng ô bằng VieNeu-TTS (chạy tiến trình riêng). FAKE_TTS=1: tạo im lặng để thử."""
    outs = [os.path.join(work, f'say_{i:03d}.wav') for i in range(len(texts))]
    if os.environ.get('FAKE_TTS'):
        for t, o in zip(texts, outs):
            n = int(44100 * max(1.0, len(t.split()) / 3.3))
            with wave.open(o, 'wb') as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100)
                tone = (np.sin(np.arange(n) / 44100 * 2 * np.pi * 180) * 600).astype(np.int16)
                w.writeframes(tone.tobytes())
        return outs
    jf = os.path.join(work, 'tts.json')
    job = {'texts': texts, 'outs': outs, 'voice': voice or 'auto:nam'}
    if voice and voice.startswith('clone:'):                     # giọng nhân bản từ file ghi âm trong kho
        src = os.path.join(HERE, 'assets', 'giong', voice[6:])
        if not os.path.exists(src):
            raise RuntimeError('Không tìm thấy file giọng mẫu: ' + voice[6:])
        ref = os.path.join(work, 'giong_mau.wav')
        subprocess.run([FF, '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '24000', '-t', '15', ref], check=True)
        job = {'texts': texts, 'outs': outs, 'ref_audio': ref}
    json.dump(job, open(jf, 'w', encoding='utf-8'), ensure_ascii=False)
    p = subprocess.run([sys.executable, os.path.join(HERE, 'vieneu_worker.py'), jf], capture_output=True, text=True)
    log(p.stdout[-2000:])
    VOICES[:] = [l.split('\t', 1)[1] for l in p.stdout.splitlines() if l.startswith('VOICE\t')]
    picked = [l.split('\t', 1)[1] for l in p.stdout.splitlines() if l.startswith('PICKED\t')]
    if picked:
        USED_VOICE[0] = picked[0]
    if p.returncode != 0 or not all(os.path.exists(o) for o in outs):
        raise RuntimeError('Không tạo được giọng đọc VieNeu.\n' + (p.stderr or '')[-1500:])
    return outs


# =========================================================== hình, chữ, nét
_FONTS = {}
_WEIGHTS = {'Thin': 100, 'ExtraLight': 200, 'Light': 300, 'Regular': 400, 'Medium': 500,
            'SemiBold': 600, 'Bold': 700, 'ExtraBold': 800, 'Black': 900}


def F(sz, w='Bold'):
    key = (int(sz), w)
    if key in _FONTS:
        return _FONTS[key]
    f = ImageFont.truetype(A + 'fonts/Montserrat.ttf', int(sz))
    try:
        f.set_variation_by_name(w)
    except Exception:
        try:
            f.set_variation_by_axes([_WEIGHTS.get(w, 700)])
        except Exception:
            pass
    _FONTS[key] = f
    return f


def paper(w, h, seed=1):
    rng = np.random.RandomState(seed)
    n1 = rng.normal(0, 1, (h // 6 + 1, w // 6 + 1)).astype(np.float32)
    n1 = cv2.resize(n1, (w, h), interpolation=cv2.INTER_CUBIC)
    n2 = rng.normal(0, 1, (h // 2 + 1, w // 2 + 1)).astype(np.float32)
    n2 = cv2.resize(n2, (w, h), interpolation=cv2.INTER_LINEAR)
    grain = cv2.GaussianBlur(n1, (0, 0), 3.0) * 1.5 + n2 * 0.85
    return (np.array(PAPER, np.float32)[None, None, :] + grain[:, :, None]).clip(0, 255).astype(np.uint8)


def over(dst, src, x, y, mult=1.0):
    h, w = src.shape[:2]
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(dst.shape[1], x + w), min(dst.shape[0], y + h)
    if x1 <= x0 or y1 <= y0:
        return
    s = src[y0 - y:y1 - y, x0 - x:x1 - x]
    a = s[:, :, 3:4].astype(np.float32) * (mult / 255.0)
    d = dst[y0:y1, x0:x1]
    d[:] = (d * (1 - a) + s[:, :, :3] * a).astype(np.uint8)


def load_hand(name):
    im = np.asarray(Image.open(A + name + '.png').convert('RGBA')).copy()
    tip = json.load(open(A + name + '.json'))['tip']
    sh = np.zeros_like(im); sh[:, :, :3] = (30, 28, 26)
    sh[:, :, 3] = cv2.GaussianBlur((im[:, :, 3] * 0.22).astype(np.uint8), (0, 0), 7)
    return im, sh, tip


class Item:
    """Một thứ được vẽ: lớp RGBA + thời điểm hiện từng điểm ảnh + đường đi đầu bút."""
    def __init__(self, layer, x, y, rev, pen, kind='line', weight=1.0, hand=True):
        self.layer, self.x, self.y = layer, int(x), int(y)
        self.rev, self.pen, self.kind = rev, pen, kind
        self.weight, self.hand = weight, hand
        self.t0 = self.t1 = 0.0
        self.baked = False

    def part(self, p):
        if p >= 1:
            return self.layer
        out = self.layer.copy()
        out[:, :, 3] = np.where(self.rev <= p, out[:, :, 3], 0)
        return out


def plan_layer(layer, mode='img'):
    m = layer[:, :, 3] > 40
    res = stroke.plan(m, mode, unit=30 if mode == 'text' else 40)
    if res is None:
        rev = np.where(m, 0.0, np.inf).astype(np.float32)
        h, w = m.shape
        return rev, np.array([[0, w / 2, h / 2], [1, w / 2, h / 2]], np.float32)
    rev, pen = res
    return np.where(m, rev, np.inf).astype(np.float32), pen


def mk(layer, x, y, mode='img', **kw):
    rev, pen = plan_layer(layer, mode)
    return Item(layer, x, y, rev, pen, **kw)


def hand_text(text, size, color, maxw=960, weight='ExtraBold'):
    text = text.replace('→', '»').replace('⇒', '»').replace('➜', '»').replace('✓', '•').replace('✔', '•')
    f = F(size, weight)
    while f.getlength(text) > maxw and size > 42:
        size -= 4; f = F(size, weight)
    if f.getlength(text) > maxw:                          # vẫn dài: xuống dòng gọn gàng
        words, lines, cur = text.split(), [], ''
        for wd in words:
            t = (cur + ' ' + wd).strip()
            if f.getlength(t) > maxw and cur:
                lines.append(cur); cur = wd
            else:
                cur = t
        lines.append(cur)
    else:
        lines = [text]
    dummy = ImageDraw.Draw(Image.new('L', (1, 1)))
    asc, desc = f.getmetrics()
    lh = int((asc + desc) * 1.12)
    top_pad = max(8, int(size * 0.16))
    bot_pad = max(10, int(size * 0.22))
    wmax = int(max(f.getlength(l) for l in lines))
    im = Image.new('RGBA', (wmax + 28, top_pad + lh * len(lines) + bot_pad), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for i, l in enumerate(lines):
        lw = f.getlength(l)
        d.text(((wmax - lw) / 2 + 14, top_pad + i * lh), l, font=f, fill=color + (255,))
    # cắt gọn khoảng trắng trên/dưới dư thừa để canh bố cục thật chuẩn
    bb = im.getbbox()
    if bb:
        pad = 6
        im = im.crop((max(0, bb[0] - pad), max(0, bb[1] - pad), min(im.width, bb[2] + pad), min(im.height, bb[3] + pad)))
    return np.asarray(im).copy()


def text_item(text, size, color, maxw=960, weight='ExtraBold'):
    lay = hand_text(text, size, color, maxw, weight=weight)
    return mk(lay, 0, 0, 'text', weight=0.22 + 0.04 * len(text))


def _cap_line(d, pts, fill, width):
    """Vẽ đường liền bo tròn 2 đầu bút cho cảm giác mượt, không gãy góc."""
    d.line(pts, fill=fill, width=width, joint='curve')
    r = width / 2.0
    for px, py in (pts[0], pts[-1]):
        d.ellipse((px - r, py - r, px + r, py + r), fill=fill)


def shape(w, h, fn, width=9, color=RED):
    im = Image.new('RGBA', (max(4, int(w)), max(4, int(h))), (0, 0, 0, 0))
    fn(ImageDraw.Draw(im), color + (255,), width)
    return np.asarray(im).copy()


def rough_circle(w, h, color=RED, width=8, seed=0):
    rng = np.random.RandomState(seed)
    ph = rng.rand() * 2.0
    def fn(d, c, wd):
        pts = []
        rx, ry = w / 2 - 14, h / 2 - 14
        for i in range(96):
            u = i / 95.0
            a = -2.35 + u * 6.283 * 1.06
            r = 1.0 + 0.018 * math.sin(a * 2 + ph) + 0.01 * math.cos(a * 3)
            pts.append((w / 2 + rx * r * math.cos(a), h / 2 + ry * r * math.sin(a)))
        _cap_line(d, pts, c[:3] + (235,), wd)
    return shape(w, h, fn, width, color)


def underline(w, color=RED, width=9):
    """Nét gạch chân cong nhẹ kiểu bút dạ tự nhiên (không lượn sin cứng)."""
    def fn(d, c, wd):
        x0, x1 = 10, max(24, int(w) - 10)
        pts = []
        for u in np.linspace(0, 1, 40):
            x = x0 + (x1 - x0) * u
            # cung nhẹ lên ở giữa rồi hạ êm ở đuôi
            y = 18 - 4.5 * math.sin(math.pi * u) + 2.0 * (u - 0.5)
            pts.append((x, y))
        _cap_line(d, pts, c[:3] + (225,), wd)
    return shape(w, 32, fn, width, color)


def cross(w, h, color=RED, width=14):
    def fn(d, c, wd):
        col = c[:3] + (215,)
        p1 = [(18 + (w - 36) * u, 18 + (h - 36) * u + 8 * math.sin(math.pi * u)) for u in np.linspace(0, 1, 24)]
        p2 = [(w - 18 - (w - 36) * u, 18 + (h - 36) * u - 8 * math.sin(math.pi * u)) for u in np.linspace(0, 1, 24)]
        _cap_line(d, p1, col, wd)
        _cap_line(d, p2, col, wd)
    return shape(w, h, fn, width, color)


def arrow(x0, y0, x1, y1, color=(122, 128, 140), width=7, bend=0.18):
    pad = 44
    ox, oy = min(x0, x1) - pad, min(y0, y1) - pad
    w, h = abs(x1 - x0) + 2 * pad, abs(y1 - y0) + 2 * pad
    ax, ay, bx, by = x0 - ox, y0 - oy, x1 - ox, y1 - oy
    mx, my = (ax + bx) / 2, (ay + by) / 2
    nx, ny = -(by - ay), (bx - ax)
    L = max(1.0, math.hypot(nx, ny))
    cx, cy = mx + nx / L * bend * L * 0.45, my + ny / L * bend * L * 0.45
    pts = [((1 - u) ** 2 * ax + 2 * (1 - u) * u * cx + u * u * bx, (1 - u) ** 2 * ay + 2 * (1 - u) * u * cy + u * u * by)
           for u in np.linspace(0, 1, 44)]
    def fn(d, c, wd):
        _cap_line(d, pts, c, wd)
        (px, py), (qx, qy) = pts[-4], pts[-1]
        ang = math.atan2(qy - py, qx - px)
        for s in (2.55, -2.55):
            _cap_line(d, [(qx, qy), (qx + 28 * math.cos(ang + s), qy + 28 * math.sin(ang + s))], c, wd)
    lay = shape(w, h, fn, width, color)
    it = mk(lay, ox, oy, hand=False, weight=0.0)
    return it


def kho_items(name, box=640, color=False):
    im = Image.open(A + 'kho/' + name + '.png').convert('RGBA')
    k = min(box / im.width, (box - 30) / im.height)
    im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS)
    a = np.asarray(im).copy()
    # dùng max(R,G,B) để tách đúng nét mực đen (không nhầm áo xanh đậm thành nét chì xám) và giữ viền mượt khử răng cưa
    mx = a[:, :, :3].astype(np.float32).max(axis=2)
    dark = np.clip((115.0 - mx) / 45.0, 0.0, 1.0)
    ink_alpha = (a[:, :, 3].astype(np.float32) * dark).clip(0, 255).astype(np.uint8)
    m = ink_alpha > 45
    lay = a.copy(); lay[:, :, :3] = INK; lay[:, :, 3] = ink_alpha
    rev, pen = stroke.plan(m, 'img', unit=40) or (np.zeros(m.shape, np.float32), np.array([[0, 0, 0], [1, 0, 0]], np.float32))
    out = [Item(lay, 0, 0, np.where(m, rev, np.inf).astype(np.float32), pen, weight=2.1)]
    if color:
        cm = a[:, :, 3] > 30
        res = stroke.brush(a, cm)
        if res is not None:
            crev, cpen = res
            out.append(Item(a, 0, 0, np.where(cm, crev, np.inf).astype(np.float32), cpen, kind='color', weight=1.45))
    return out, (a.shape[1], a.shape[0])


def photo_items(path, k=0):
    """Ảnh thật (trường): ảnh logo trong suốt thì tô hiện dần; ảnh chụp thì in kiểu ảnh polaroid dán băng keo."""
    src = Image.open(A + path).convert('RGBA')
    is_logo = 'logo' in os.path.basename(path)
    if is_logo:
        src.thumbnail((520, 500))
        a = np.asarray(src).copy()
        cm = a[:, :, 3] > 30
        res = stroke.brush(a, cm) if cm.any() else None
        crev, cpen = res if res is not None else (np.zeros(cm.shape, np.float32), np.array([[0, 0, 0, 0], [1, 0, 0, 0]], np.float32))
        return [Item(a, 0, 0, np.where(cm, crev, np.inf).astype(np.float32), cpen, kind='color', weight=1.4)], (a.shape[1], a.shape[0])
    src = src.convert('RGB')
    kk = min(600 / src.width, 440 / src.height)
    src = src.resize((int(src.width * kk), int(src.height * kk)), Image.LANCZOS)
    bw, bt, bb = 18, 18, 62
    card = Image.new('RGBA', (src.width + 2 * bw, src.height + bt + bb), (255, 255, 255, 255))
    card.paste(src, (bw, bt))
    ang = (-3, 2.5, -2, 3)[k % 4]
    pad = 60
    canvas = Image.new('RGBA', (card.width + 2 * pad, card.height + 2 * pad), (0, 0, 0, 0))
    sh = Image.new('RGBA', card.size, (30, 28, 26, 70))
    canvas.alpha_composite(sh, (pad + 10, pad + 14))
    canvas = Image.fromarray(np.dstack([np.asarray(canvas)[:, :, :3], cv2.GaussianBlur(np.asarray(canvas)[:, :, 3], (0, 0), 9)]))
    canvas.alpha_composite(card, (pad, pad))
    d = ImageDraw.Draw(canvas)
    for tx in (pad + 30, pad + card.width - 150):                 # băng keo
        d.rectangle((tx, pad - 22, tx + 120, pad + 24), fill=(240, 226, 170, 200))
    canvas = canvas.rotate(ang, resample=Image.BICUBIC, expand=True)
    a = np.asarray(canvas).copy()
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    rev = (yy / h * 0.8 + xx / w * 0.2).astype(np.float32)        # hiện dần từ trên xuống như đang dán ảnh
    rev = np.where(a[:, :, 3] > 10, rev, np.inf).astype(np.float32)
    pen = np.array([[0, w / 2, 0], [1, w / 2, h]], np.float32)
    return [Item(a, 0, 0, rev, pen, kind='photo', weight=1.0, hand=False)], (w, h)


# =========================================================== dựng một ô
STRIKE = re.compile(r'\b(miễn|không|bỏ|cấm|hết|ngừng|huỷ|hủy|giảm|không cần)\b', re.I)


def rough_box(sz, color=INK, width=6, seed=0):
    im = Image.new('RGBA', (int(sz), int(sz)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((8, 8, sz - 8, sz - 8), radius=16, fill=(255, 255, 255, 210), outline=color + (220,), width=width)
    return np.asarray(im).copy()


def tick_mark(sz, color=BLUE, width=11):
    def fn(d, c, wd):
        _cap_line(d, [(sz * 0.16, sz * 0.54), (sz * 0.42, sz * 0.80), (sz * 0.88, sz * 0.18)], c, wd)
    return shape(sz, sz, fn, width, color)


def num_circle(n, sz=98, color=OR, seed=0):
    im = Image.new('RGBA', (int(sz), int(sz)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    tint = tuple(int(255 * 0.86 + c * 0.14) for c in color)
    d.ellipse((6, 6, sz - 6, sz - 6), fill=tint + (255,), outline=color + (255,), width=7)
    f = F(int(sz * 0.52), 'ExtraBold')
    s = str(n)
    bb = d.textbbox((0, 0), s, font=f)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    d.text(((sz - tw) / 2 - bb[0], (sz - th) / 2 - bb[1]), s, font=f, fill=color + (255,))
    return np.asarray(im).copy()


def vline(h, color=GREY, width=5):
    def fn(d, c, wd):
        _cap_line(d, [(10, 4), (10, max(8, int(h) - 4))], c[:3] + (140,), wd)
    return shape(20, h, fn, width, color)


def left_text(text, size, color, maxw, weight='SemiBold'):
    """Chữ canh trái sắc nét (nhiều dòng thì từng dòng canh trái)."""
    f = F(size, weight)
    words, lines, cur = text.split(), [], ''
    for wd in words:
        t = (cur + ' ' + wd).strip()
        if f.getlength(t) > maxw and cur:
            lines.append(cur); cur = wd
        else:
            cur = t
    lines.append(cur)
    asc, desc = f.getmetrics()
    lh = int((asc + desc) * 1.14)
    top_pad = max(6, int(size * 0.14))
    bot_pad = max(8, int(size * 0.18))
    wmax = int(max(f.getlength(l) for l in lines))
    im = Image.new('RGBA', (wmax + 20, top_pad + lh * len(lines) + bot_pad), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for i, l in enumerate(lines):
        d.text((8, top_pad + i * lh), l, font=f, fill=color + (255,))
    bb = im.getbbox()
    if bb:
        pad = 4
        im = im.crop((max(0, bb[0] - pad), max(0, bb[1] - pad), min(im.width, bb[2] + pad), min(im.height, bb[3] + pad)))
    return np.asarray(im).copy()


def fit_text(fn, text, size, color, maxw, maxh, minsize=34, **kw):
    """Giảm cỡ chữ đến khi vừa khung."""
    while True:
        lay = fn(text, size, color, maxw, **kw)
        if lay.shape[0] <= maxh or size <= minsize:
            return lay
        size -= 4


def build_special(b, k, ox, oy):
    """Ô so sánh 2 cột / các bước / danh sách tick: chữ hiện đại, bố cục gọn gàng thoáng mắt."""
    tl = []
    bigsz = 88 if len(b['big']) <= 14 else (76 if len(b['big']) <= 20 else 66)
    big = text_item(b['big'], bigsz, RED, 960, weight='ExtraBold')
    big.x, big.y = ox + (CW - big.layer.shape[1]) // 2, oy + 36
    tl.append(big)
    y = big.y + big.layer.shape[0] + 14
    ulw = min(760, big.layer.shape[1] + 24)
    ul = mk(underline(ulw, RED, 8), ox + (CW - ulw) // 2, y, weight=0.18)
    tl.append(ul)
    y += 32
    if b['small']:
        sm = text_item(b['small'], 50, SLATE, 940, weight='SemiBold')
        sm.x, sm.y = ox + (CW - sm.layer.shape[1]) // 2, y
        tl.append(sm); y += sm.layer.shape[0] + 16
    top, bottom = y + 36, oy + CH - 24
    items = b['items']
    kind = b['kind']
    if kind == 'danhsach':
        n = len(items); rh = min(168, (bottom - top) / n); fs = int(min(52, rh * 0.40))
        for i, t in enumerate(items):
            ry = top + i * rh
            bx = mk(rough_box(70, INK, 6, k * 7 + i), ox + 88, int(ry + (rh - 70) / 2), weight=0.2)
            lay = fit_text(left_text, t, fs, INK, 770, int(rh - 12), weight='SemiBold')
            tx = mk(lay, ox + 190, int(ry + (rh - lay.shape[0]) / 2), 'text', weight=0.18 + 0.035 * len(t))
            tk = mk(tick_mark(82, BLUE), ox + 90, int(ry + (rh - 70) / 2 - 16), weight=0.2)
            tl += [bx, tx, tk]
    elif kind == 'cacbuoc':
        n = len(items); rh = min(180, (bottom - top) / n); fs = int(min(52, rh * 0.38)); cs = int(min(94, rh * 0.56))
        cx = ox + 148
        for i, t in enumerate(items):
            ry = top + i * rh
            ci = mk(num_circle(i + 1, cs, RED if i == n - 1 else OR, k * 5 + i), cx - cs // 2, int(ry + (rh - cs) / 2), weight=0.26)
            lay = fit_text(left_text, t, fs, RED if i == n - 1 else INK, 760, int(rh - 12), weight='Bold' if i == n - 1 else 'SemiBold')
            tx = mk(lay, ox + 240, int(ry + (rh - lay.shape[0]) / 2), 'text', weight=0.18 + 0.035 * len(t))
            tl += [ci, tx]
            if i + 1 < n:
                gap0 = int(ry + (rh + cs) / 2) + 8
                gap1 = int(ry + rh + (rh - cs) / 2) - 8
                if gap1 - gap0 > 14:
                    tl.append(mk(vline(gap1 - gap0, GREY, 5), cx - 10, gap0, weight=0.07))
    else:                                                       # so sánh 2 cột
        head = [x.strip() for x in items[0].split('|')]
        if len(head) < 2:
            head = (head + ['', ''])[:2]
        rows = []
        for t in items[1:]:
            parts = [x.strip() for x in t.split('|')]
            crit = ''
            if len(parts) >= 3:
                crit, parts = parts[0], parts[1:3]
            elif ':' in parts[0]:
                crit, parts[0] = [x.strip() for x in parts[0].split(':', 1)]
            parts = (parts + [''])[:2]
            rows.append((crit, parts))
        c1, c2 = ox + 280, ox + 800
        for txt, cx, col in ((head[0], c1, BLUE), (head[1], c2, OR)):
            lay = fit_text(hand_text, txt, 58, col, 440, 100, weight='ExtraBold')
            it = mk(lay, cx - lay.shape[1] // 2, top, 'text', weight=0.18 + 0.035 * len(txt))
            tl.append(it)
            uw = min(410, lay.shape[1] + 20)
            tl.append(mk(underline(uw, col, 8), cx - uw // 2, top + lay.shape[0] + 6, weight=0.12))
        htop = top + 125
        tl.append(mk(vline(115, GREY, 5), ox + 530, top, weight=0.06))
        n = max(1, len(rows)); rh = (bottom - htop) / n
        has_crit = any(c for c, _ in rows)
        for i, (crit, (a, bb)) in enumerate(rows):
            ry = htop + i * rh
            vy = ry
            if has_crit and crit:
                cl = fit_text(hand_text, crit, 38, GREY, 880, 56, weight='Bold')
                cit = mk(cl, ox + (CW - cl.shape[1]) // 2, int(ry + 4), 'text', weight=0.12 + 0.02 * len(crit))
                tl.append(cit); vy = ry + cl.shape[0] + 12
            room = int(ry + rh - vy - 10)
            fs = int(min(50, room * 0.52))
            if room > 28:
                tl.append(mk(vline(room, GREY, 5), ox + 530, int(vy), weight=0.05))
            for txt, cx in ((a, c1), (bb, c2)):
                lay = fit_text(hand_text, txt, fs, INK, 430, room, weight='SemiBold')
                tl.append(mk(lay, cx - lay.shape[1] // 2, int(vy + (room - lay.shape[0]) / 2), 'text', weight=0.18 + 0.035 * len(txt)))
    return tl, [big], []


def build_cell(b, k, ox, oy, used_color):
    """Trả về (items, focus_box_items, focus_trigger_items)."""
    if b.get('kind'):
        return build_special(b, k, ox, oy)
    if b['image'].startswith('truong/'):
        its, (iw, ih) = photo_items(b['image'], k)
    else:
        its, (iw, ih) = kho_items(b['image'], 640, color=used_color)
    ix, iy = ox + (CW - iw) // 2, oy + 32 + (600 - ih) // 2
    for it in its:
        it.x, it.y = ix, iy
    tl = []
    if b['num']:
        badge = num_circle(b['num'], 102, OR, k)
        tl.append(mk(badge, ox + 64, oy + 40, weight=0.32))
    ty = oy + 656
    bigsz = 104 if len(b['big']) <= 12 else (88 if len(b['big']) <= 18 else 74)
    big = text_item(b['big'], bigsz, RED, 940, weight='ExtraBold')
    big.x, big.y = ox + (CW - big.layer.shape[1]) // 2, ty
    tl.append(big)
    has_num = bool(re.search(r'\d', b['big']) or (b['small'] and re.search(r'\d', b['small'])))
    circle_big = bool(not b['cta'] and re.search(r'\d', b['big']))
    is_strike = bool(not b['cta'] and not has_num and STRIKE.match(b['big'].strip()) and not used_color)
    want_ul = (not b['cta']) and (not has_num) and (not is_strike)
    ty = big.y + big.layer.shape[0] + (50 if circle_big else (42 if want_ul else 30))
    small = None
    if b['small']:
        sm_sz = 56 if len(b['small']) <= 24 else 48
        small = text_item(b['small'], sm_sz, SLATE, 940, weight='SemiBold')
        small.x, small.y = ox + (CW - small.layer.shape[1]) // 2, ty
        tl.append(small)
    items = its[:1] + tl + its[1:]
    # nhấn mạnh gọn gàng, không đè lên dấu tiếng Việt hay dòng dưới
    extra = []
    if b['cta']:
        pass
    elif has_num:
        tgt = big if circle_big else small
        w = min(CW - 40, int(tgt.layer.shape[1] * 1.24 + 72))
        h = int(tgt.layer.shape[0] * 1.56 + 44)
        extra.append(mk(rough_circle(w, h, RED, 8, k), tgt.x - (w - tgt.layer.shape[1]) // 2, tgt.y - (h - tgt.layer.shape[0]) // 2, weight=0.38))
    elif is_strike:
        extra.append(mk(cross(max(120, iw - 120), max(120, ih - 80)), ix + 60, iy + 40, weight=0.38))
    else:
        uw = min(880, big.layer.shape[1] + 16)
        lay = underline(uw, RED, 9)
        extra.append(mk(lay, ox + (CW - uw) // 2, big.y + big.layer.shape[0] + 6, weight=0.26))
    items += extra
    if extra and is_strike:
        fbox, ftrig = items, extra
    else:
        fbox, ftrig = items, [big] + extra
    return items, fbox, ftrig


# =========================================================== phụ đề
SUBF = None


def sub_chunks(text, maxw=7):
    words = text.split()
    out, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= maxw or (re.search(r'[.,:;?!]$', w) and len(cur) >= 3):
            out.append(cur); cur = []
    if cur:
        if out and len(cur) <= 2:
            out[-1] += cur
        else:
            out.append(cur)
    return out


_subcache = {}


def subtitle_img(words, wi):
    global SUBF
    key = (' '.join(words), wi)
    if key in _subcache:
        return _subcache[key]
    if SUBF is None:
        SUBF = F(48, 'Bold')
    f = SUBF
    d = ImageDraw.Draw(Image.new('L', (1, 1)))
    sp = d.textlength(' ', font=f)
    ws = [d.textlength(w, font=f) for w in words]
    tw = sum(ws) + sp * (len(words) - 1)
    pad_x = 38
    card_w = int(tw) + pad_x * 2
    card_h = 98
    sh_pad = 18
    scale = min(1.0, 920 / card_w)
    im = Image.new('RGBA', (card_w + sh_pad * 2, card_h + sh_pad * 2), (0, 0, 0, 0))
    # bóng đổ mềm tạo chiều sâu nổi khối cho thẻ phụ đề
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((sh_pad, sh_pad + 6, sh_pad + card_w - 1, sh_pad + card_h + 5), radius=28, fill=(24, 28, 38, 38))
    sh = sh.filter(ImageFilter.GaussianBlur(9))
    im.alpha_composite(sh)
    dd = ImageDraw.Draw(im)
    dd.rounded_rectangle((sh_pad, sh_pad, sh_pad + card_w - 1, sh_pad + card_h - 1), radius=28,
                         fill=(255, 255, 255, 248), outline=(232, 228, 220, 255), width=2)
    # canh giữa dọc chính xác theo textbbox mẫu tiếng Việt
    ref_bb = dd.textbbox((0, 0), 'Nghiện học giữa chừng', font=f)
    ty = sh_pad + (card_h - (ref_bb[3] - ref_bb[1])) / 2 - ref_bb[1]
    x = sh_pad + pad_x
    for i, (w, ww) in enumerate(zip(words, ws)):
        if i == wi:
            dd.rounded_rectangle((x - 11, sh_pad + 14, x + ww + 11, sh_pad + card_h - 14), radius=15, fill=OR)
            dd.text((x, ty), w, font=f, fill='white')
        else:
            dd.text((x, ty), w, font=f, fill=INK)
        x += ww + sp
    if scale < 1:
        im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
    a = np.asarray(im).copy()
    _subcache[key] = a
    return a


# =========================================================== khung cố định
def _icon(kind, size=96, color=RED):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((0, 0, size - 1, size - 1), fill=(255, 255, 255, 255), outline=(232, 228, 220), width=3)
    c, r = size / 2, size * 0.25
    if kind == 'tim':
        d.ellipse((c - r, c - r * 0.75, c, c + r * 0.25), fill=color); d.ellipse((c, c - r * 0.75, c + r, c + r * 0.25), fill=color)
        d.polygon([(c - r * 0.97, c - r * 0.1), (c + r * 0.97, c - r * 0.1), (c, c + r * 1.05)], fill=color)
    elif kind == 'luu':
        d.polygon([(c - r * 0.7, c - r), (c + r * 0.7, c - r), (c + r * 0.7, c + r), (c, c + r * 0.45), (c - r * 0.7, c + r)], fill=OR)
    elif kind == 'chiase':
        d.polygon([(c + r, c - r * 0.1), (c + r * 0.1, c - r * 0.9), (c + r * 0.1, c + r * 0.7)], fill=BLUE)
        d.line([(c + r * 0.2, c - r * 0.1), (c - r * 0.3, c - r * 0.05), (c - r * 0.8, c + r * 0.5), (c - r * 0.9, c + r)], fill=BLUE, width=int(size * 0.09), joint='curve')
    else:                                                      # theo dõi: người + dấu cộng
        d.ellipse((c - r * 0.9, c - r * 0.95, c - r * 0.1, c - r * 0.15), fill=INK)
        d.pieslice((c - r * 1.3, c - r * 0.05, c + r * 0.3, c + r * 1.55), 180, 360, fill=INK)
        d.rectangle((c + r * 0.35, c - r * 0.12, c + r * 1.15, c + r * 0.12), fill=RED)
        d.rectangle((c + r * 0.62, c - r * 0.4, c + r * 0.88, c + r * 0.4), fill=RED)
    return im


def pop_sound(sr, k):
    """Tiếng chuông gỗ / marimba êm ái tăng dần theo hợp âm ngũ cung khi biểu tượng bật ra."""
    n = int(0.16 * sr); t = np.arange(n, dtype=np.float32) / sr
    notes = (523.25, 587.33, 659.25, 783.99)
    f0 = notes[k % len(notes)]
    atk = np.clip(t / 0.004, 0.0, 1.0)
    tone = (np.sin(2 * np.pi * f0 * t) * np.exp(-t * 24.0)
            + 0.18 * np.sin(2 * np.pi * (2.0 * f0) * t) * np.exp(-t * 48.0)
            + 0.05 * np.sin(2 * np.pi * (3.0 * f0) * t) * np.exp(-t * 75.0))
    return (tone * atk * 0.19).astype(np.float32)


def _pink_noise(n, seed=11):
    """Nhiễu khí ấm (1/f^0.72) mượt tự nhiên như tiếng gió nhẹ, không chói gắt."""
    rng = np.random.default_rng(seed)
    x = rng.standard_normal(n).astype(np.float64)
    X = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(n, d=1.0 / 44100.0)
    X /= (np.maximum(freqs, 40.0) ** 0.72)
    y = np.fft.irfft(X, n=n)
    return (y / (np.std(y) + 1e-9)).astype(np.float32)


def _boxcar(x, k):
    """Trung bình trượt O(N) bằng tổng tích luỹ (nhanh gấp hàng nghìn lần np.convolve)."""
    k = max(1, int(k))
    if k <= 1 or len(x) == 0:
        return x.astype(np.float32, copy=True)
    pad_l = k // 2
    pad_r = k - 1 - pad_l
    xp = np.pad(x.astype(np.float64), (pad_l, pad_r), mode='edge')
    cs = np.concatenate([[0.0], np.cumsum(xp)])
    return ((cs[k:] - cs[:-k]) / k).astype(np.float32)


def whoosh(sr, dur=None, style='slide'):
    """Tiếng lướt gió / chuyển slide chuẩn studio (nhiễu khí mượt qua bộ lọc thông thấp mở dần, không rè, không ù)."""
    from scipy.signal import butter, sosfilt
    if dur is None:
        dur = 0.44 if style == 'glide' else 0.38
    n = max(64, int(dur * sr))
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    air = _pink_noise(n, seed=17 if style == 'slide' else 31)
    nyq = sr * 0.5
    sos_hp = butter(2, 160.0 / nyq, btype='high', output='sos')
    air = sosfilt(sos_hp, air).astype(np.float32)
    win_len = int(0.028 * sr)
    hop = win_len // 4
    win = np.hanning(win_len).astype(np.float32)
    out = np.zeros(n, dtype=np.float32)
    wsum = np.zeros(n, dtype=np.float32)
    if style == 'glide':
        f_min, f_max, gain = 260.0, 1250.0, 0.11
        env = (np.maximum(0.0, np.sin(np.pi * t)) ** 1.8).astype(np.float32)
    else:
        f_min, f_max, gain = 320.0, 2800.0, 0.14
        raw_e = (np.maximum(0.0, t) ** 1.3) * (np.maximum(0.0, 1.0 - t) ** 2.3)
        env = (raw_e / (raw_e.max() + 1e-9)).astype(np.float32)
    for start in range(0, n, hop):
        end = min(n, start + win_len)
        seg = air[start:end]
        if len(seg) < 16:
            continue
        u = (start + 0.5 * len(seg)) / n
        e_u = float(env[min(n - 1, int(u * n))])
        fc = f_min + (f_max - f_min) * (e_u ** 1.2)
        sos_lp = butter(1, min(0.92, fc / nyq), btype='low', output='sos')
        flt = sosfilt(sos_lp, seg).astype(np.float32)
        w = win[:len(seg)]
        out[start:end] += flt * w
        wsum[start:end] += w
    out /= np.maximum(wsum, 1e-6)
    y = out * env
    fade = min(int(0.015 * sr), n // 4)
    y[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)
    y[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    return (y / (np.abs(y).max() + 1e-6) * gain).astype(np.float32)


# =========================================================== nhạc nền
def music_bed(key, voice, sr, vol=50):
    """Nhạc nền đủ dài bằng voice, nhỏ dần khi có lời (ducking), vào/ra êm.
    vol 0..100: 50 = nhạc nhỏ hơn giọng khoảng 17 dB (chuẩn video nói)."""
    folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets', 'nhac')
    path = None
    for f in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        if os.path.splitext(f)[0] == key and not f.startswith(('.', '_')):
            path = os.path.join(folder, f); break
    if not path:
        log('Không thấy nhạc', key); return None
    raw = subprocess.run([FF, '-v', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', str(sr), '-'], capture_output=True).stdout
    m = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    if len(m) < sr:
        return None
    n = len(voice)
    tu_soan = key in ('nhe_nhang', 'tuoi_sang', 'tram_lang')
    if tu_soan:                                                    # vòng lặp liền mạch sẵn
        reps = n // len(m) + 1
        bed = np.tile(m, reps)[:n]
    else:                                                          # nhạc tải lên: nối vòng có đan chéo 1,5 giây
        xf = int(1.5 * sr); bed = m.copy()
        while len(bed) < n:
            r = np.linspace(0, 1, xf, dtype=np.float32)
            bed = np.concatenate([bed[:-xf], bed[-xf:] * (1 - r) + m[:xf] * r, m[xf:]])
        bed = bed[:n]
    fi, fo = int(0.8 * sr), int(2.2 * sr)
    bed[:fi] *= np.linspace(0, 1, fi); bed[-fo:] *= np.linspace(1, 0, fo)
    # độ to: so với giọng đọc (đo trên đoạn có lời)
    win = int(0.05 * sr)
    env = np.sqrt(np.maximum(0.0, _boxcar(voice ** 2, win)))
    act = env > 0.02
    v_rms = float(np.sqrt((voice[act] ** 2).mean())) if act.any() else 0.1
    m_rms = float(np.sqrt((bed[bed != 0] ** 2).mean())) + 1e-9
    rel_db = -17 + (float(vol) - 50) * 0.24
    bed *= v_rms * 10 ** (rel_db / 20) / m_rms
    # nhỏ nhạc khi đang nói (khoảng 6 dB), lên lại từ từ trong khoảng lặng
    a = np.clip(env / 0.04, 0, 1)
    k = int(0.35 * sr)
    a = _boxcar(a, k)
    bed *= 1 - 0.5 * np.clip(a * 1.6, 0, 1)
    return bed.astype(np.float32)


ICONS = ['tim', 'luu', 'chiase', 'theodoi']
MIX = [None]
VOICE_ONLY = [None]
POP0, POPD = 0.35, 0.34                                            # biểu tượng đầu bật sau 0.35s, cách nhau 0.34s


def draw_icons(fr, dt, size=120):
    """Vẽ 4 biểu tượng tim / lưu / chia sẻ / theo dõi bật lần lượt (dt = giây kể từ lúc bắt đầu đoạn cuối)."""
    gap = 52
    tw = len(ICONS) * size + (len(ICONS) - 1) * gap
    x0, cy = (W - tw) // 2, 1365
    for i, k in enumerate(ICONS):
        u = dt - (POP0 + i * POPD)
        if u <= 0:
            continue
        sc = 1.14 * ease(u / 0.18) if u < 0.18 else 1.14 - 0.14 * ease((u - 0.18) / 0.16) if u < 0.34 else 1.0
        if sc <= 0.05:
            continue
        key = (k, int(sc * 100))
        im = _ICON_CACHE.get(key)
        if im is None:
            big = _icon(k, size * 2)
            sh = Image.new('RGBA', (size * 2 + 40, size * 2 + 40), (0, 0, 0, 0))
            ImageDraw.Draw(sh).ellipse((20, 28, size * 2 + 20, size * 2 + 28), fill=(24, 28, 38, 42))
            sh = sh.filter(ImageFilter.GaussianBlur(10)); sh.alpha_composite(big, (20, 20))
            s2 = max(8, int((size + 20) * sc))
            im = np.asarray(sh.resize((s2, s2), Image.LANCZOS)).copy()
            _ICON_CACHE[key] = im
        cx = x0 + i * (size + gap) + size // 2
        over(fr, im, cx - im.shape[1] // 2, cy - im.shape[0] // 2)


_ICON_CACHE = {}


def top_band():
    """Dải mờ mềm phía trên — hoàn toàn sạch, không logo, không nhãn thừa."""
    band = np.zeros((200, W, 4), np.uint8); band[:, :, :3] = PAPER
    al = np.ones(200, np.float32); al[110:] = np.linspace(1, 0, 90)
    band[:, :, 3] = (al[:, None] * 255).astype(np.uint8)
    return band


def bottom_band():
    """Dải mờ mềm phía dưới làm nền thoáng cho phụ đề."""
    band = np.zeros((500, W, 4), np.uint8); band[:, :, :3] = PAPER
    al = np.ones(500, np.float32); al[:100] = np.linspace(0, 1, 100)
    band[:, :, 3] = (al[:, None] * 255).astype(np.uint8)
    return band


def ease(x):
    """Đường cong smootherstep (bậc 5): vào/ra cực êm, không giật cục."""
    x = min(1.0, max(0.0, x))
    return x * x * x * (x * (x * 6 - 15) + 10)


def lerp(a, b, u):
    return tuple(x + (y - x) * u for x, y in zip(a, b))


# =========================================================== chương = một tấm bảng
class Chapter:
    def __init__(self, blocks, first, last):
        self.blocks = blocks
        n = len(blocks)
        self.cols = COLS if n > 4 else 2
        self.rows = math.ceil(n / self.cols)
        self.snake = []
        for i in range(n):
            r, c = divmod(i, self.cols)
            self.snake.append((r, c if r % 2 == 0 else self.cols - 1 - c))
        self.BW = CW * self.cols + GX * (self.cols - 1) + 2 * PAD
        self.BH = CH * self.rows + GY * (self.rows - 1) + 2 * PAD
        self.first, self.last = first, last
        self.board = paper(self.BW, self.BH, seed=len(blocks) + 3)
        self.items, self.focus, self.conns = [], {}, {}

    def origin(self, k):
        r, c = self.snake[k]
        return PAD + c * (CW + GX), PAD + r * (CH + GY)

    def center(self, k):
        ox, oy = self.origin(k)
        return ox + CW / 2, oy + CH / 2

    def build(self, n_color):
        self.cells = []
        for k, b in enumerate(self.blocks):
            ox, oy = self.origin(k)
            col = (self.first and k == 0) or (k in n_color) or b.get('cta', False)
            items, fb, ft = build_cell(b, k, ox, oy, col)
            self.cells.append(items)
            self.focus[k] = (fb, ft)
            if k > 0:
                (r0, c0), (r1, c1) = self.snake[k - 1], self.snake[k]
                px, py = self.origin(k - 1)
                if r0 == r1:
                    y = py + 340
                    # mũi tên nằm gọn trong khoảng hở GX=460, không lòi vào khung ô đang xem
                    a = (px + CW + 85, y, ox - 85, y) if c1 > c0 else (px - 85, y, ox + CW + 85, y)
                else:
                    x = px + CW // 2 + (240 if c0 == self.cols - 1 else -240)
                    a = (x, py + CH + 125, x, oy - 145)
                self.conns[k] = arrow(*a)
        self.all = [it for c in self.cells for it in c] + list(self.conns.values())

    def schedule(self, times):
        """times[k] = (bắt đầu nói, hết nói) của ô k. Gán thời gian cho từng nét + sự kiện phóng to."""
        self.starts, self.ends = [], []
        n = len(self.blocks)
        for k in range(n):
            if k == 0:
                self.starts.append(self.t_begin)
            elif self.blocks[k]['cta']:
                self.starts.append(times[k][0] - 0.55)
            else:
                self.starts.append(times[k][0] - 0.45)
        for k in range(n):
            if k + 1 < n and not self.blocks[k + 1]['cta']:
                self.ends.append(self.starts[k + 1])
            else:
                self.ends.append(times[k][1] + 0.35)
        self.fev = {}
        for k, items in enumerate(self.cells):
            hook = self.first and k == 0
            if hook:                                            # chữ ô đầu hiện sẵn: giữ người xem từ giây đầu
                txt = [it for it in items[1:] if it.kind == 'line' and it.weight > 0.30 and it.layer.shape[0] > 38 and it.hand]
                for it in txt:
                    it.t0 = it.t1 = -1.0
                draw = [it for it in items if it not in txt]
                win0, win1 = self.starts[0] + 0.05, self.ends[0] - 0.4
            else:
                draw = items
                win0, win1 = self.starts[k] + (0.5 if k > 0 else 0.15), self.ends[k] - 0.3
                if k in self.conns:
                    c = self.conns[k]; c.t0, c.t1 = self.starts[k] + 0.05, self.starts[k] + 0.45
            tot = sum(it.weight for it in draw) or 1
            span = max(0.8, win1 - win0)
            rate = min(1.0, span / (tot * 0.55)) * 0.55
            t = win0
            for it in draw:
                d = it.weight * rate
                it.t0, it.t1 = t, t + d
                t += d
            fb, ft = self.focus[k]
            if ft and not self.blocks[k]['cta']:
                x0 = min(i.x for i in fb); y0 = min(i.y for i in fb)
                x1 = max(i.x + i.layer.shape[1] for i in fb); y1 = max(i.y + i.layer.shape[0] for i in fb)
                # phóng nhẹ tinh tế (tối đa 1.12x) để khung hình luôn sang và không bị cắt mép
                fs = min(1.12, 0.94 * W / max(1, x1 - x0), (VIEW1 - VIEW0) / max(1, y1 - y0))
                f0 = max(0.0, min(i.t0 for i in ft)) - 0.15
                f1 = min(max(i.t1 for i in ft) + 0.95, self.ends[k] - 0.45)
                if f1 - f0 > 0.6 and fs > 1.02:
                    self.fev[k] = (f0, f1, (x0 + x1) / 2, (y0 + y1) / 2 - ((VIEW0 + VIEW1) / 2 - SCY) / fs, fs)
        self.s_full = min(980 / max(1, self.BW - 2 * PAD), 1140 / max(1, self.BH - 2 * PAD))
        for it in self.all:
            if it.t0 < 0:
                over(self.board, it.layer, it.x, it.y); it.baked = True

    def camera(self, t):
        full = (self.BW / 2, self.BH / 2, self.s_full)
        n = len(self.blocks)
        cta = self.blocks[-1]['cta']
        last_main = n - 2 if (cta and n >= 2) else n - 1
        if cta and n >= 2 and self.starts[n - 1] <= t:
            zin = self.starts[n - 1]
            if t < zin + 0.55:
                return lerp(full, self.center(n - 1) + (1.0,), ease((t - zin) / 0.55))
            return self.center(n - 1) + (1.0,)
        if t >= self.ends[last_main]:
            zout = self.ends[last_main]
            return lerp(self.center(last_main) + (1.0,), full, ease((t - zout) / 1.0))
        k = max(i for i, s in enumerate(self.starts) if s <= t + 1e-6)
        dur = max(0.5, self.ends[k] - self.starts[k])
        c = self.center(k) + (1.0 + 0.028 * ease((t - self.starts[k]) / dur),)
        if k > 0 and t < self.starts[k] + 0.52:
            return lerp(self.center(k - 1) + (1.0,), self.center(k) + (1.0,), ease((t - self.starts[k]) / 0.52))
        fe = self.fev.get(k)
        if fe:
            f0, f1, fx, fy, fs = fe
            if f0 <= t <= f1 + 0.45:
                w = ease((t - f0) / 0.42)
                if t > f1:
                    w *= 1 - ease((t - f1) / 0.45)
                c = lerp(c, (fx, fy, fs), w)
        return c

    def frame(self, t):
        """Trả về (khung hình RGB, vị trí tay hoặc None)."""
        for it in self.all:
            if not it.baked and it.t1 <= t and it.t0 >= 0:
                over(self.board, it.layer, it.x, it.y); it.baked = True
        work = self.board
        active = [it for it in self.all if not it.baked and it.t0 <= t < it.t1]
        if active:
            work = self.board.copy()
            for it in active:
                over(work, it.part((t - it.t0) / max(1e-3, it.t1 - it.t0)), it.x, it.y)
        cx, cy, s = self.camera(t)
        if abs(s - 1.0) < 1e-4:
            x0, y0 = int(cx - SCX), int(cy - SCY)
            fr = np.full((H, W, 3), PAPER, np.uint8)
            sx0, sy0 = max(0, x0), max(0, y0)
            sx1, sy1 = min(self.BW, x0 + W), min(self.BH, y0 + H)
            if sx1 > sx0 and sy1 > sy0:
                fr[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0] = work[sy0:sy1, sx0:sx1]
        else:
            M = np.float32([[s, 0, SCX - cx * s], [0, s, SCY - cy * s]])
            fr = cv2.warpAffine(work, M, (W, H), flags=cv2.INTER_AREA if s < 1 else cv2.INTER_LINEAR,
                                borderMode=cv2.BORDER_CONSTANT, borderValue=PAPER)
        hand = None
        if s >= 0.9:
            for it in active:
                if it.hand:
                    p = (t - it.t0) / max(1e-3, it.t1 - it.t0)
                    px, py = stroke.pen_at(it.pen, p)
                    lift = stroke.pen_lift(it.pen, p) if it.kind == 'color' else 0.0
                    hand = (it.kind, SCX + (it.x + px - cx) * s, SCY + (it.y + py - cy) * s, lift)
        return fr, hand


# =========================================================== ảnh bìa cho TikTok / Reels / Shorts
def make_cover(b, title, outpath):
    """Ảnh bìa 9:16 sạch, hiện đại, không logo và không nhãn thừa; chữ và hình nằm gọn trong khung 3:4 giữa."""
    im = Image.fromarray(paper(W, H, seed=7)).convert('RGBA')
    # tiêu đề lớn sắc nét
    big = hand_text(b['big'], 128 if len(b['big']) <= 12 else 104, RED, 940, weight='ExtraBold')
    y = 330
    im.alpha_composite(Image.fromarray(big), ((W - big.shape[1]) // 2, y)); y += big.shape[0] + 18
    ul = underline(min(820, big.shape[1] + 24), RED, 11)
    im.alpha_composite(Image.fromarray(ul), ((W - ul.shape[1]) // 2, y)); y += 36
    if b['small']:
        sm = hand_text(b['small'], 68, SLATE, 920, weight='SemiBold')
        im.alpha_composite(Image.fromarray(sm), ((W - sm.shape[1]) // 2, y)); y += sm.shape[0] + 24
    # hình màu nổi bật
    if b.get('image') and b['image'] != 'logo' and not b['image'].startswith('@'):
        pic = Image.open(A + (b['image'] if b['image'].startswith('truong/') else 'kho/' + b['image'] + '.png')).convert('RGBA')
        room = 1560 - y - 20
        k = min(880 / pic.width, room / pic.height)
        if k > 0.2:
            pic = pic.resize((int(pic.width * k), int(pic.height * k)), Image.LANCZOS)
            im.alpha_composite(pic, ((W - pic.width) // 2, y + 10))
    # đáy tối dần nhẹ để số lượt xem màu trắng đọc rõ (không logo)
    g = np.zeros((H, W, 4), np.uint8); g[:, :, :3] = (22, 26, 36)
    al = np.zeros(H, np.float32); al[1480:1720] = np.linspace(0, 0.72, 240); al[1720:] = 0.72
    g[:, :, 3] = (al[:, None] * 255).astype(np.uint8)
    im.alpha_composite(Image.fromarray(g))
    im.convert('RGB').save(outpath, quality=92)
    return outpath


# =========================================================== tự kiểm tra video sau khi làm
def qa_check(job, blocks, chapters, timeline, out_mp4, total, sr, tail):
    """Trả về danh sách lỗi/lưu ý (rỗng = ổn)."""
    out = []
    # 1) khoảng lặng: đoạn không có lời quá dài (trừ phần kết), và đoạn im hẳn (kể cả nhạc)
    try:
        v = VOICE_ONLY[0]; m = MIX[0]
        win = int(0.05 * sr)
        def gaps(x, thr, min_len):
            e = np.sqrt(np.convolve(x ** 2, np.ones(win) / win, mode='same'))
            quiet = e < thr
            res, i, n = [], int(LEAD * sr), int((total - tail) * sr)
            while i < n:
                if quiet[i]:
                    j = i
                    while j < n and quiet[j]:
                        j += 1
                    if (j - i) / sr >= min_len:
                        res.append((i / sr, j / sr))
                    i = j
                else:
                    i += 1
            return res
        for a, b in gaps(m, 0.003, 1.0):
            out.append(f'Im lặng hoàn toàn {b - a:.1f} giây ở giây {a:.0f}. Nên bật nhạc nền hoặc kiểm tra lại.')
        speech = [(a, b) for a, b in gaps(v, 0.01, 2.4)]
        for a, b in speech:
            out.append(f'Không có lời đọc {b - a:.1f} giây ở giây {a:.0f}.')
    except Exception as e:
        log('Không kiểm được âm thanh:', e)
    # 2) chữ / hình tràn khỏi ô
    for ch in chapters:
        for k, items in enumerate(ch.cells):
            ox, oy = ch.origin(k)
            for it in items:
                h, w = it.layer.shape[:2]
                if it.x < ox - 12 or it.y < oy - 12 or it.x + w > ox + CW + 12 or it.y + h > oy + CH + 12:
                    out.append(f'Ô "{ch.blocks[k]["big"]}": chữ hoặc hình bị tràn khỏi ô. Nên rút ngắn chữ.'); break
    # 3) hình lặp lại
    seen = {}
    for b in blocks:
        im = b.get('image') or ''
        if im and im != 'logo' and not im.startswith('@'):
            seen.setdefault(im, []).append(b['big'])
    for im, bs in seen.items():
        if len(bs) > 1:
            out.append(f'Hình "{im}" dùng {len(bs)} lần (ô: {", ".join(bs)}). Nên đổi hình cho đỡ lặp.')
    # 4) con số trên bảng không có trong phần KIỂM TRA nguồn (nếu kịch bản có phần này)
    raw = job.get('script', '')
    mk_ = re.search(r'(?m)^\s*(KIỂM TRA|KIEM TRA)\b(.*)', raw, re.S)
    if mk_:
        src = mk_.group(0)
        srcn = re.sub(r'[.,\s]', '', src)
        for b in blocks:
            if b['cta']:
                continue
            for num in re.findall(r'\d[\d.,]*', b['big'] + ' ' + b['small'] + ' ' + ' '.join(b.get('items') or [])):
                key = re.sub(r'[.,]', '', num)
                if len(key) >= 2 and key not in srcn:
                    out.append(f'Con số "{num}" (ô "{b["big"]}") không thấy trong phần KIỂM TRA nguồn. Kiểm tra lại trước khi đăng.')
    # 5) file video: đủ độ dài, có tiếng
    try:
        r = subprocess.run([FF, '-v', 'error', '-i', out_mp4, '-map', '0:a:0', '-f', 'null', '-'], capture_output=True, text=True)
        info = subprocess.run([FF, '-i', out_mp4], capture_output=True, text=True).stderr
        md = re.search(r'Duration: (\d+):(\d+):([\d.]+)', info)
        dur = int(md.group(1)) * 3600 + int(md.group(2)) * 60 + float(md.group(3)) if md else 0
        if abs(dur - total) > 1.0:
            out.append(f'Video dài {dur:.1f} giây, lệch so với dự tính {total:.1f} giây.')
        if 'Audio' not in info:
            out.append('Video không có tiếng.')
        if r.returncode != 0 or r.stderr.strip():
            out.append('File video có lỗi khi đọc lại. Nên làm lại video.')
    except Exception as e:
        log('Không kiểm được file:', e)
    return out


# =========================================================== chính
def make(job, outdir):
    os.makedirs(outdir, exist_ok=True)
    work = os.path.join(outdir, 'tmp'); os.makedirs(work, exist_ok=True)
    d = KB.parse(job.get('script', ''))
    blocks = [b for b in d['blocks'] if b['say'] or b['big']]
    if not blocks:
        raise RuntimeError('Kịch bản trống.')
    # nếu kịch bản có ô @logo thì đưa xuống cuối làm ô kết (nhưng KHÔNG chèn logo.png, chọn hình phù hợp thay thế)
    ctas = [b for b in blocks if b['cta']]
    if ctas:
        blocks = [b for b in blocks if not b['cta']] + [ctas[-1]]
    used = []
    school = d.get('school') or job.get('school') or ''
    for b in blocks:
        if b.get('img') == 'logo':
            b['img'] = None
        b['image'] = ('@' + b['kind']) if b.get('kind') else KB.pick_image(b, used, school)
        used.append(b['image'])
    if school:                                                     # ảnh thật chưa dùng: đặt vào các ô chưa có ảnh trường
        rest = [p['file'] for p in KB.school_photos(school).values() if p['file'] not in used and not p['logo']]
        if rest and not blocks[0].get('img') and not blocks[0].get('kind') and not blocks[0]['image'].startswith('truong/'):
            blocks[0]['image'] = rest.pop(0)                       # mở đầu bằng ảnh thật của trường
        for i, b in enumerate(blocks[1:-1], start=1):
            if not rest:
                break
            if not b.get('img') and not b.get('kind') and not b['image'].startswith('truong/') and i % 3 == 1:
                b['image'] = rest.pop(0)
    log('Số ô:', len(blocks))
    # ---- giọng đọc
    phone = (job['phone'] if 'phone' in job else DEFAULT_PHONE).strip()
    want_cta = job.get('cta', True)
    last = blocks[-1]
    if phone:
        last['small'] = phone
    if want_cta:                                                   # tự thêm lời nhắc thả tim / lưu / theo dõi nếu chưa có
        low = last['say'].lower()
        if 'theo dõi' not in low and 'thả tim' not in low:
            last['say'] = last['say'].rstrip() + ' Thả tim, lưu video và theo dõi kênh để biết thêm nhiều thông tin hữu ích nhé.'
    say_txt = [clean_say(b['say']) for b in blocks]
    wavs = tts_all(say_txt, job.get('voice') or d.get('voice') or 'auto:nam', work)
    clips = [trim(read_wav(w)) for w in wavs]
    # ---- chia chương
    has_cta = bool(blocks[-1]['cta'] and len(blocks) >= 2)
    main = blocks[:-1] if has_cta else blocks
    nch = max(1, math.ceil(len(main) / PER_CHAPTER))
    per = math.ceil(len(main) / nch) if main else 0
    chapters = []
    for c in range(nch):
        part = main[c * per:(c + 1) * per]
        if has_cta and c == nch - 1:
            part = part + [blocks[-1]]
        chapters.append(Chapter(part, c == 0, c == nch - 1))
    # ---- dòng thời gian âm thanh
    sr = 44100
    t = LEAD
    timeline = []                                                  # (block index, start, end)
    sfx = []                                                       # (thời điểm, kiểu 'glide' | 'slide')
    bi = 0
    audio = [np.zeros(int(LEAD * sr), np.float32)]
    for ci, ch in enumerate(chapters):
        ch.t_begin = t - (LEAD if ci == 0 else 0.0)
        times = []
        for k, b in enumerate(ch.blocks):
            if b['cta'] and k > 0:
                sfx.append((t, 'glide'))
                pad = np.zeros(int(OVERVIEW * sr), np.float32); audio.append(pad); t += OVERVIEW
            clip = clips[bi]
            times.append((t, t + len(clip) / sr))
            timeline.append((bi, t, t + len(clip) / sr))
            audio.append(clip); t += len(clip) / sr
            audio.append(np.zeros(int(GAP * sr), np.float32)); t += GAP
            bi += 1
        if not ch.last:
            sfx.append((t, 'glide'))                               # lùi máy nhẹ
            sfx.append((t + OVERVIEW - 0.12, 'slide'))             # lật sang bảng mới (êm, rõ ràng)
            audio.append(np.zeros(int((OVERVIEW + 0.45) * sr), np.float32)); t += OVERVIEW + 0.45
        ch.times = times
        ch.t_end = t
        log(f'Chương {ci + 1}: {ch.t_begin:.1f}s → {t:.1f}s')
    TAIL = 0.2 + POP0 + 3 * POPD + 1.1 if want_cta else 1.0        # đủ chỗ cho 4 biểu tượng bật ra
    t_icons = t + 0.15                                             # ngay sau câu kết
    total = t + TAIL
    tail = np.zeros(int(TAIL * sr), np.float32)
    if want_cta:
        for i in range(len(ICONS)):
            a0 = int((0.15 + POP0 + i * POPD) * sr); snd = pop_sound(sr, i)
            tail[a0:a0 + len(snd)] += snd[:len(tail) - a0]
    audio.append(tail)
    mix = np.concatenate(audio)
    for st, style in sfx:                                          # tiếng lướt gió / chuyển slide êm chuẩn studio
        a0 = max(0, int(st * sr)); w_ = whoosh(sr, style=style)[:max(0, len(mix) - a0)]
        mix[a0:a0 + len(w_)] += w_
    VOICE_ONLY[0] = mix.copy()
    nhac = job.get('nhac', 'nhe_nhang')
    if nhac and nhac != 'tat':
        bed = music_bed(nhac, mix.copy(), sr, job.get('nhac_vol', 50))
        if bed is not None:
            mix = mix + bed
            log('Nhạc nền:', nhac, 'âm lượng', job.get('nhac_vol', 50))
    MIX[0] = mix
    pcm = (mix.clip(-1, 1) * 32767).astype(np.int16)
    voice_wav = os.path.join(work, 'voice.wav')
    with wave.open(voice_wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm.tobytes())
    # ---- dựng bảng (mặc định tô màu tất cả các ô để video sinh động, chuyên nghiệp hơn)
    mau_mode = job.get('mau') or 'het'
    for ci, ch in enumerate(chapters):
        log('Chương', ci + 1, ':', len(ch.blocks), 'ô')
        n = len(ch.blocks)
        if mau_mode == 'it':
            colored = {n - 2} if ch.last and n >= 3 else set()
        else:
            colored = set(range(n))
        ch.build(colored)
        ch.schedule(ch.times)
    # ---- phụ đề: từng cụm, chia thời gian theo độ dài chữ
    subs = []
    for bi_, s0, s1 in timeline:
        chunks = sub_chunks(blocks[bi_]['say'])
        lens = [sum(len(w) + 1 for w in c) for c in chunks]
        tot = sum(lens) or 1
        tt = s0
        for c, ln in zip(chunks, lens):
            d_ = (s1 - s0) * ln / tot
            subs.append((tt, tt + d_, c))
            tt += d_

    def sub_at(tm):
        for i, (a, b_, words) in enumerate(subs):
            nxt = subs[i + 1][0] if i + 1 < len(subs) else total
            if a - 0.05 <= tm < min(nxt, b_ + 0.35):
                wi = min(len(words) - 1, int((tm - a) / max(0.01, b_ - a) * len(words)))
                return words, max(0, wi)
        return None

    # ---- ghi video
    TB, BB = top_band(), bottom_band()
    HAND, HAND_C = load_hand('hand'), load_hand('hand_to')
    out_mp4 = os.path.join(outdir, 'video.mp4')
    n = int(total * FPS)
    only = job.get('_frames')
    ff = None if only else subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
                           '-i', '-', '-i', voice_wav, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
                           '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
                           '-shortest', '-movflags', '+faststart', out_mp4], stdin=subprocess.PIPE)
    cover = None
    for fi in ([x if x >= 0 else n + x for x in only] if only else range(n)):
        tm = fi / FPS
        ci = max(i for i, ch in enumerate(chapters) if ch.t_begin <= tm + 1e-6)
        ch = chapters[ci]
        fr, hand = ch.frame(tm)
        if ci + 1 < len(chapters) and tm > ch.t_end - 0.55:        # sang bảng mới: trượt mượt có bóng mép trang
            u = ease((tm - (ch.t_end - 0.55)) / 0.55)
            nx_, _ = chapters[ci + 1].frame(chapters[ci + 1].t_begin)
            off = int(W * u)
            if off > 0:
                fr = np.concatenate([fr[:, off:], nx_[:, :off]], axis=1)
                seam = W - off
                sw = min(36, seam)
                if sw > 0:
                    sh = np.linspace(1.0, 0.88, sw, dtype=np.float32)[None, :, None]
                    fr[:, seam - sw:seam] = (fr[:, seam - sw:seam].astype(np.float32) * sh).astype(np.uint8)
            hand = None
        if hand:
            im, sh, tip = HAND if hand[0] != 'color' else HAND_C
            hx, hy = hand[1] - tip[0] + hand[3] * 16, hand[2] - tip[1] - hand[3] * 30
            over(fr, sh, int(hx + 22), int(hy + 30)); over(fr, im, int(hx), int(hy))
        over(fr, TB, 0, 0); over(fr, BB, 0, 1420)
        s = sub_at(tm)
        if s:
            sb = subtitle_img(*s)
            over(fr, sb, (W - sb.shape[1]) // 2, SUB_Y)
        if want_cta and tm > t_icons:                              # 4 biểu tượng bật lần lượt + chuông gỗ nhẹ
            draw_icons(fr, tm - t_icons)
        if only:
            Image.fromarray(fr).resize((540, 960)).save(os.path.join(outdir, f'thu_{fi:05d}.jpg'), quality=88)
            continue
        ff.stdin.write(fr.tobytes())
        if cover is None and tm >= 2.6:
            cover = fr.copy()
        if fi % 300 == 0:
            log(f'Khung {fi}/{n}')
    if ff is not None:
        ff.stdin.close(); ff.wait()
    title = d.get('title') or blocks[0]['big']
    try:
        make_cover(blocks[0], title, os.path.join(outdir, 'bia.jpg'))
    except Exception as e:                                         # bìa lỗi: dùng khung hình trong video
        log('Không vẽ được bìa:', e)
        if cover is not None:
            Image.fromarray(cover).save(os.path.join(outdir, 'bia.jpg'), quality=88)
    kiem_tra = qa_check(job, blocks, chapters, timeline, out_mp4, total, sr, TAIL)
    slug = re.sub(r'[^a-z0-9]+', '-', KB.khong_dau(title)).strip('-')[:60] or 'video'
    info = {'ok': True, 'file': f'{slug}.mp4', 'title': title, 'source': d.get('source', ''),
            'seconds': round(total, 1), 'cells': len(blocks), 'images': [b['image'] for b in blocks],
            'warnings': d['warnings'], 'voice': USED_VOICE[0] or job.get('voice') or 'auto:nam', 'voices': VOICES,
            'script': job.get('script', '')[:60000], 'kiem_tra': kiem_tra, 'nhac': job.get('nhac', 'nhe_nhang')}
    json.dump(info, open(os.path.join(outdir, 'info.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    log('Xong', info)
    return info


if __name__ == '__main__':
    job = json.load(open(sys.argv[1], encoding='utf-8'))
    out = sys.argv[2] if len(sys.argv) > 2 else 'out'
    try:
        make(job, out)
    except Exception as e:
        import traceback; traceback.print_exc()
        os.makedirs(out, exist_ok=True)
        json.dump({'ok': False, 'error': str(e)[:1500]}, open(os.path.join(out, 'info.json'), 'w', encoding='utf-8'),
                  ensure_ascii=False)
        sys.exit(1)
