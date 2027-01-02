# -*- coding: utf-8 -*-
"""Dựng phim Giấy cổ (phong cách Stay Growth) từ kịch bản.
Cách chạy:  python giay_co/dung_phim.py job.json out
job.json = {"id": "...", "script": "...", "khung": "ngang"|"doc"|"ca_hai", "giong": "Hải Đăng", "nhac": "tat", "nhac_vol": 35, "phude": false}
FAKE_TTS=1: thử nhanh không cần giọng đọc."""
import base64, json, os, re, subprocess, sys, time, unicodedata
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

HERE = os.path.dirname(os.path.abspath(__file__))
GOC = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(GOC, 'ke_chuyen'))
import dung_phim as KC_AUDIO

SR = 44100
FPS = 30
FF = os.environ.get('FFMPEG', 'ffmpeg')
def log(*a): print(*a, flush=True)


# ---------------- hiệu ứng âm thanh chuẩn Stay Growth (gõ máy chữ, pop, nét bút, vút gió) ----------------
_RNG = np.random.default_rng(42)


def _pink(n, seed=11):
    rng = np.random.default_rng(seed)
    x = rng.standard_normal(n).astype(np.float64)
    X = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(n, d=1.0 / SR)
    X /= (np.maximum(freqs, 40.0) ** 0.72)
    y = np.fft.irfft(X, n=n)
    return (y / (np.std(y) + 1e-9)).astype(np.float32)


def sfx_type(k=0):
    """Tiếng gõ máy chữ / phím cơ giòn gọn (~26ms), hơi biến đổi sắc thái giữa các phím."""
    n = int(0.028 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(100 + k * 17)
    x = rng.standard_normal(n).astype(np.float32)
    nyq = SR * 0.5
    lo = (1600.0 + (k % 4) * 260.0) / nyq
    hi = min(0.92, (5600.0 + (k % 3) * 450.0) / nyq)
    snap = sosfilt(butter(2, [lo, hi], btype='band', output='sos'), x).astype(np.float32)
    snap /= (np.abs(snap).max() + 1e-6)
    thump = np.sin(2 * np.pi * (310.0 + (k % 3) * 35.0) * t) * np.exp(-t * 280.0)
    env = np.minimum(1.0, t / 0.0015) * np.exp(-t * 145.0)
    y = (snap * 0.75 + thump * 0.35) * env
    return (y / (np.abs(y).max() + 1e-6) * 0.22).astype(np.float32)


def sfx_pop(k=0):
    """Tiếng bật pop mềm giòn (bubble pop) khi hình/biểu tượng/đám mây xuất hiện."""
    n = int(0.072 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f0 = 330.0 + (k % 3) * 32.0
    f1 = 760.0 + (k % 3) * 48.0
    phase = 2 * np.pi * (f0 * t + 0.5 * (f1 - f0) * (t ** 2) / 0.072)
    atk = np.minimum(1.0, t / 0.003)
    body = np.sin(phase) * np.exp(-t * 52.0) * atk
    return (body / (np.abs(body).max() + 1e-6) * 0.24).astype(np.float32)


def sfx_draw():
    """Tiếng bút vẽ mũi tên cong / gạch X dứt khoát trên giấy cổ."""
    dur = 0.24
    n = int(dur * SR)
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    air = _pink(n, seed=53)
    nyq = SR * 0.5
    y = sosfilt(butter(2, [750.0 / nyq, 3600.0 / nyq], btype='band', output='sos'), air).astype(np.float32)
    env = (np.maximum(0.0, t) ** 0.9) * (np.maximum(0.0, 1.0 - t) ** 1.8)
    env /= (env.max() + 1e-9)
    y = y * env
    return (y / (np.abs(y).max() + 1e-6) * 0.16).astype(np.float32)


def sfx_whoosh():
    """Tiếng lướt gió mềm tinh tế cho cú lia máy quay (Whip-Pan) giữa các cảnh."""
    dur = 0.26
    n = int(dur * SR)
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    air = _pink(n, seed=31)
    nyq = SR * 0.5
    air = sosfilt(butter(2, 180.0 / nyq, btype='high', output='sos'), air).astype(np.float32)
    win_len = int(0.024 * SR)
    hop = win_len // 4
    win = np.hanning(win_len).astype(np.float32)
    out = np.zeros(n, dtype=np.float32)
    wsum = np.zeros(n, dtype=np.float32)
    env = (np.maximum(0.0, np.sin(np.pi * t)) ** 1.6).astype(np.float32)
    for start in range(0, n, hop):
        end = min(n, start + win_len)
        seg = air[start:end]
        if len(seg) < 16:
            continue
        u = (start + 0.5 * len(seg)) / n
        fc = 260.0 + 1500.0 * (float(env[min(n - 1, int(u * n))]) ** 1.2)
        flt = sosfilt(butter(1, min(0.92, fc / nyq), btype='low', output='sos'), seg).astype(np.float32)
        w = win[:len(seg)]
        out[start:end] += flt * w
        wsum[start:end] += w
    out /= np.maximum(wsum, 1e-6)
    y = out * env
    return (y / (np.abs(y).max() + 1e-6) * 0.13).astype(np.float32)


def sfx_marker(k=0):
    """Tiếng bút dạ quang highlight quẹt nhanh trên giấy mỹ thuật (khớp lúc ==...== sáng lên)."""
    dur = 0.19
    n = int(dur * SR)
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    air = _pink(n, seed=71 + k * 13)
    nyq = SR * 0.5
    lo = (1150.0 + (k % 3) * 140.0) / nyq
    hi = min(0.92, (3450.0 + (k % 2) * 320.0) / nyq)
    stroke = sosfilt(butter(2, [lo, hi], btype='band', output='sos'), air).astype(np.float32)
    # thêm chút ma sát đầu bút dạ (2kHz) nhẹ
    grit = sosfilt(butter(2, [1950.0 / nyq, 2450.0 / nyq], btype='band', output='sos'), air).astype(np.float32)
    env = (np.maximum(0.0, t) ** 0.55) * (np.maximum(0.0, 1.0 - t) ** 1.35)
    env /= (env.max() + 1e-9)
    y = (stroke * 0.78 + grit * 0.28) * env
    return (y / (np.abs(y).max() + 1e-6) * 0.17).astype(np.float32)


def sfx_impact():
    """Tiếng trầm ấm (editorial sub-thump) khi đảo cực nền tối hoặc đập con số chốt."""
    dur = 0.28
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    # rơi cao độ 128Hz -> 46Hz mượt, có lực nhưng gọn không ù
    freq = 46.0 + 82.0 * np.exp(-t * 24.0)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    sub = np.sin(phase) * np.minimum(1.0, t / 0.004) * np.exp(-t * 14.5)
    thud_noise = _pink(n, seed=97)
    nyq = SR * 0.5
    thud = sosfilt(butter(2, 340.0 / nyq, btype='low', output='sos'), thud_noise).astype(np.float32)
    thud *= np.minimum(1.0, t / 0.003) * np.exp(-t * 32.0)
    y = sub * 0.85 + thud * 0.32
    return (y / (np.abs(y).max() + 1e-6) * 0.30).astype(np.float32)


def _boxcar(x, k):
    k = max(1, int(k))
    if k <= 1 or len(x) == 0:
        return x.astype(np.float32, copy=True)
    pl = k // 2; pr = k - 1 - pl
    xp = np.pad(x.astype(np.float64), (pl, pr), mode='edge')
    cs = np.concatenate([[0.0], np.cumsum(xp)])
    return ((cs[k:] - cs[:-k]) / k).astype(np.float32)


def tron_tieng(tl, giong, nhac, vol, work):
    N = int(tl['T'] * SR)
    vo = np.zeros(N + SR * 4, dtype=np.float32)
    fx = np.zeros(N + SR * 4, dtype=np.float32)
    for q, x in zip(tl['noi'], giong):
        i = int(q['t'] * SR)
        m = min(len(x), len(vo) - i)
        if m > 0:
            vo[i:i + m] += x[:m]
    tk = pk = mk = 0
    for a in tl['am']:
        ten = a['ten']
        if ten == 'type':
            snd = sfx_type(tk); tk += 1
        elif ten == 'pop':
            snd = sfx_pop(pk); pk += 1
        elif ten == 'draw':
            snd = sfx_draw()
        elif ten == 'whoosh':
            snd = sfx_whoosh()
        elif ten == 'marker':
            snd = sfx_marker(mk); mk += 1
        elif ten == 'impact':
            snd = sfx_impact()
        else:
            continue
        i = max(0, int(a['t'] * SR))
        m = min(len(snd), len(fx) - i)
        if m > 0:
            fx[i:i + m] += snd[:m] * float(a.get('to', 1.0))

    mu = np.zeros_like(vo)
    if nhac and nhac != 'tat':
        f = next((os.path.join(GOC, 'engine', 'assets', 'nhac', nhac + e)
                  for e in ('.m4a', '.mp3', '.wav')
                  if os.path.exists(os.path.join(GOC, 'engine', 'assets', 'nhac', nhac + e))), None)
        if f:
            raw = subprocess.run([FF, '-v', 'error', '-i', f, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
            m_arr = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
            if len(m_arr) >= SR:
                # mức nền êm tinh tế (0.105) để giọng đọc & SFX luôn rõ, đồng thời làm nổi bật cú Silence Drop
                m_arr = m_arr / (np.sqrt((m_arr ** 2).mean()) + 1e-9) * 0.105 * 10 ** ((-18.0 + (vol - 50) * 0.24) / 20.0)
                mu = np.tile(m_arr, len(mu) // len(m_arr) + 1)[:len(mu)]
                env = np.sqrt(np.maximum(0.0, _boxcar(vo ** 2, int(0.05 * SR))))
                duck = np.clip(_boxcar(np.clip(env / 0.04, 0, 1), int(0.35 * SR)) * 1.6, 0, 1)
                mu *= (1.0 - 0.55 * duck)
                # Silence Drop: ngắt nhạc đột ngột 1.5–2.4s tại cảnh đảo cực / câu chốt rồi fade-in lại mượt ở câu sau
                for drop in (tl.get('lang') or []):
                    d0 = max(0, int(float(drop.get('t0', 0)) * SR))
                    d1 = min(len(mu), int(float(drop.get('t1', 0)) * SR))
                    if d1 <= d0:
                        continue
                    fade_out = min(int(0.075 * SR), max(1, d0))
                    if fade_out > 1:
                        mu[d0 - fade_out:d0] *= np.linspace(1.0, 0.0, fade_out, dtype=np.float32)
                    mu[d0:d1] = 0.0
                    fade_in = min(int(0.65 * SR), len(mu) - d1)
                    if fade_in > 1:
                        mu[d1:d1 + fade_in] *= np.linspace(0.0, 1.0, fade_in, dtype=np.float32)
                fi = min(SR, len(mu) // 4); mu[:fi] *= np.linspace(0, 1, fi)

    y = (vo * 1.45 + fx * 0.92 + mu)[:N]
    fo = min(int(0.6 * SR), len(y) // 4)
    if fo > 0:
        y[-fo:] *= np.linspace(1, 0, fo)
    y = np.tanh(y)
    p = os.path.join(work, 'tieng.wav')
    wavfile.write(p, SR, (y / (np.abs(y).max() + 1e-9) * 0.92 * 32767).astype(np.int16))
    return p


# ---------------- dựng hình bằng Playwright + FFmpeg ----------------
def mo_trang(p):
    args = ['--allow-file-access-from-files', '--force-color-profile=srgb']
    try:
        b = p.chromium.launch(args=args)
    except Exception:
        b = p.chromium.launch(args=args, channel='chrome')
    pg = b.new_page()
    loi = []
    pg.on('pageerror', lambda e: loi.append(str(e)))
    pg.goto('file://' + os.path.join(HERE, 'dung.html'))
    pg.evaluate("Promise.all([500,700,800,900].map(w=>document.fonts.load(w+' 40px \"GC Chu\"','Ắ')).concat([document.fonts.load('40px \"GC Tay\"','Ắ')]))")
    return b, pg, loi


def load_anh_map(anh_ids):
    """Đọc ảnh riêng trong giay_co/anh/<id>.(jpg|png|webp) thành data URL để Canvas vẽ trực tiếp."""
    anh_dir = os.path.join(HERE, 'anh')
    out = {}
    if not os.path.isdir(anh_dir):
        return out
    for aid in anh_ids:
        for ext in ('.jpg', '.jpeg', '.png', '.webp'):
            fp = os.path.join(anh_dir, aid + ext)
            if os.path.exists(fp):
                mime = 'image/png' if ext == '.png' else 'image/webp' if ext == '.webp' else 'image/jpeg'
                b64 = base64.b64encode(open(fp, 'rb').read()).decode('ascii')
                out[aid] = f'data:{mime};base64,{b64}'
                break
    return out


def dung(job, out):
    from playwright.sync_api import sync_playwright
    t0 = time.time()
    os.makedirs(out, exist_ok=True)
    work = os.path.join(out, '_tam')
    os.makedirs(work, exist_ok=True)

    with sync_playwright() as p:
        b, pg, loi_js = mo_trang(p)
        kb = pg.evaluate('s=>{window.kb=GC.parse(s);return {ten:kb.ten,khung:kb.khung,phong_cach:kb.phong_cach,giong:kb.giong,nhac:kb.nhac,phude:kb.phude,anh:Object.keys(kb.anh||{}),bao:kb.bao,loi:GC.loiCua(kb)}}', job['script'])
        if not kb['loi']:
            raise RuntimeError('Kịch bản chưa có cảnh nào. Mỗi cảnh bắt đầu bằng "--- CẢNH: ...".')
        if job.get('giong'):
            for l in kb['loi']:
                l['giong'] = job['giong']
        log(f"Giấy cổ: {kb['ten']} – {len(kb['loi'])} cảnh")
        giong, kt = KC_AUDIO.doc_giong(kb['loi'], work)
        log(f'Giọng xong sau {time.time() - t0:.0f}s')

        tl = pg.evaluate('([d,nh])=>{window.tl=GC.build(kb,d,nh);return {T:tl.T,noi:tl.noi,am:tl.am,lang:tl.lang}}',
                         [[round(len(x) / SR, 3) for x in giong], [KC_AUDIO.nhip_cau(x) for x in giong]])
        nhac = job.get('nhac') if job.get('nhac') is not None else (kb['nhac'] or 'nhe_nhang')
        vol = float(job.get('nhac_vol', 28))
        phude = bool(job['phude']) if 'phude' in job else bool(kb['phude'])
        phong_cach = job.get('phong_cach') or kb.get('phong_cach') or 'vox'
        tieng_f = tron_tieng(tl, giong, nhac, vol, work)

        anh_urls = load_anh_map(kb['anh'])
        pg.evaluate("""async ([urls, phude, phongCach]) => {
          window.IMGS = {};
          await Promise.all(Object.entries(urls).map(([id, src]) => new Promise(ok => {
            const im = new Image(); im.onload = () => { window.IMGS[id] = im; ok(); }; im.onerror = ok; im.src = src;
          })));
          window.G = document.getElementById('c').getContext('2d', { alpha: false });
          window.PHUDE = phude;
          window.PHONG_CACH = phongCach;
          window.KH = t => { GC.draw(G, tl, t, { imgs: window.IMGS, phude: window.PHUDE, phong_cach: window.PHONG_CACH }); return document.getElementById('c').toDataURL('image/jpeg', 0.92); };
        }""", [anh_urls, phude, phong_cach])

        khung = job.get('khung') or kb['khung'] or 'ngang'
        if khung == 'ngang':
            ban = [('video.mp4', 1)]
        elif khung == 'doc':
            ban = [('video.mp4', 0)]
        else:
            ban = [('video.mp4', 1), ('video_doc.mp4', 0)]

        n = int(tl['T'] * FPS)
        for ten_f, ng in ban:
            pg.evaluate('n=>{const c=document.getElementById("c");c.width=n?1920:1080;c.height=n?1080:1920}', ng)
            ff = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(FPS),
                                   '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
                                   '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                                   '-c:v', 'libx264', '-crf', '19', '-preset', 'veryfast', os.path.join(work, ten_f)], stdin=subprocess.PIPE)
            for i in range(0, n, 10):
                frames = pg.evaluate('([a,b])=>{const r=[];for(let i=a;i<b;i++)r.push(KH(i/%d));return r}' % FPS, [i, min(n, i + 10)])
                for u in frames:
                    ff.stdin.write(base64.b64decode(u.split(',')[1]))
                if i % 600 == 0:
                    log(f'  hình {"ngang" if ng else "dọc"} {i}/{n} ({time.time() - t0:.0f}s)')
            ff.stdin.close()
            assert ff.wait() == 0, 'ffmpeg lỗi'

        bia_ngang = 1 if ban[0][1] == 1 else 0
        bia = pg.evaluate('ng=>{const c=document.getElementById("c");c.width=ng?1920:1080;c.height=ng?1080:1920;GC.bia(c.getContext("2d"),tl,{imgs:window.IMGS,phong_cach:window.PHONG_CACH});return c.toDataURL("image/jpeg",0.92)}', bia_ngang)
        open(os.path.join(out, 'bia.jpg'), 'wb').write(base64.b64decode(bia.split(',')[1]))
        b.close()
        if loi_js:
            raise RuntimeError('Lỗi vẽ: ' + loi_js[0])

    aac = os.path.join(work, 'tieng.m4a')
    subprocess.run([FF, '-v', 'error', '-y', '-i', tieng_f, '-af', 'loudnorm=I=-15:TP=-1.5', '-ar', '44100', '-c:a', 'aac', '-b:a', '160k', aac], check=True)
    for ten_f, _ in ban:
        subprocess.run([FF, '-v', 'error', '-y', '-i', os.path.join(work, ten_f), '-i', aac, '-map', '0:v', '-map', '1:a', '-c', 'copy', '-shortest', '-movflags', '+faststart', os.path.join(out, ten_f)], check=True)

    ten = re.sub(r'[^a-z0-9]+', '_', unicodedata.normalize('NFD', kb['ten'].lower().replace('đ', 'd')).encode('ascii', 'ignore').decode()).strip('_')[:50] or 'giay_co'
    info = {
        'ok': True, 'loai': 'giay_co', 'title': kb['ten'], 'seconds': round(tl['T'], 1),
        'file': ten + ('_ngang_16x9.mp4' if ban[0][1] == 1 else '.mp4'),
        'file_doc': ten + '_doc_9x16.mp4' if len(ban) > 1 else '',
        'khung': khung, 'phude': phude, 'script': job['script'],
        'canh_bao': kb['bao'], 'doc_chua_ro': [k for k in kt if k['diem'] < 0.8],
        'phut_dung': round((time.time() - t0) / 60, 1),
    }
    json.dump(kt, open(os.path.join(out, 'kiem_tra_giong.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return info


if __name__ == '__main__':
    job = json.load(open(sys.argv[1], encoding='utf-8'))
    out = sys.argv[2]
    os.makedirs(out, exist_ok=True)
    try:
        info = dung(job, out)
    except Exception as e:
        import traceback; traceback.print_exc()
        info = {'ok': False, 'loai': 'giay_co', 'error': str(e)[:400]}
    json.dump(info, open(os.path.join(out, 'info.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    log(json.dumps({k: v for k, v in info.items() if k != 'script'}, ensure_ascii=False))
    sys.exit(0 if info['ok'] else 1)
