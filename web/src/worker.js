// Xưởng Video.
// Trang web chỉ nhận kịch bản và chuyển lệnh; video được dựng trên GitHub Actions và lưu ở mục Releases.
import PAGE from './page.html';
import KC_PAGE from './ke_chuyen.html';
import PH_PAGE from './phim_hay.html';
import KT_PAGE from './kich_tinh.html';
import AM_PAGE from './anime.html';
import GC_PAGE from './giay_co.html';
import SUA_CANH from './sua_canh.html';     // bảng sửa từng cảnh
import CHUNG from './chung.html';           // thanh chuyển phần mềm, lưu vào Ảnh, xem phim trong trang: dùng chung cho mọi trang
import TAO_ANH from './tao_anh.html';
import { taoAnhGemini } from './tao_anh_api.js';

const WF = 'render.yml';
const KC_WF = 'ke-chuyen.yml';        // phim người que (kênh Chuyện du học)
const PH_WF = 'phim-hay.yml';         // phim hoạt hình 2D, máy dựng ở kho kenhgt247/Phim-hay
const AM_WF = 'anime.yml';            // phim anime vẽ bằng code, máy dựng ở anime/
const KT_WF = 'kich-tinh.yml';        // phim kịch tính (tổng tài, thần y, xuyên không), máy dựng ở tong_tai/
const GC_WF = 'giay-co.yml';          // phim giấy cổ phong cách Stay Growth, máy dựng ở giay_co/
const enc = new TextEncoder();

async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
}
const err = (msg, status = 400) => json({ error: msg }, status);
function cookieVal(req, name) {
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? m[1] : null;
}
async function authed(req, env) {
  return !!env.APP_PASSWORD && cookieVal(req, 'hdvt') === await sha256(env.APP_PASSWORD + '|hdvetay');
}

function gh(env, path, opt = {}) {
  return fetch(`https://api.github.com/repos/${env.REPO}${path}`, {
    ...opt,
    headers: {
      authorization: `Bearer ${env.GH_TOKEN}`, 'user-agent': 'dung-video', 'x-github-api-version': '2022-11-28',
      accept: 'application/vnd.github+json', ...(opt.headers || {}),
    },
  });
}
async function ghJson(env, path) {
  const r = await gh(env, path);
  return r.ok ? r.json() : null;
}
function b64utf8(s) {
  const bytes = enc.encode(s); let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
// AI miễn phí của Cloudflare: thử lần lượt từng mô hình, chỉ nhận câu trả lời đúng dạng
async function goiAI(env, lenh, dung) {
  let loi = '';
  for (const [m, o] of [['@cf/openai/gpt-oss-120b', { input: lenh, reasoning: { effort: 'medium' } }], ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', { messages: [{ role: 'user', content: lenh }], max_tokens: 3000 }]]) {
    try {
      const r = await env.AI.run(m, o);
      const t = String((typeof r === 'string' ? r : typeof r.response === 'string' ? r.response : r.output_text || r.choices?.[0]?.message?.content || (r.output || []).filter(x => x.type === 'message' || !x.type).flatMap(x => x.content || []).map(x => x.text || '').join('\n')) || '').normalize('NFC');
      if (dung(t)) return { t };
      loi = 'AI trả lời sai dạng';
    } catch (e) { loi = String(e && e.message || e).slice(0, 160); }
  }
  return { loi };
}

// Gemini 2.5 Flash (nếu đã gắn GEMINI_API_KEY), tự động dự phòng sang Workers AI miễn phí nếu gặp lỗi/hạn mức
async function goiGeminiText(env, lenh, dung, maxTokens = 4096) {
  let loi = '';
  if (env.GEMINI_API_KEY) {
    for (const model of ['gemini-2.5-flash', 'gemini-2.5-flash-lite']) {
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: lenh }] }],
            generationConfig: { temperature: 0.78, maxOutputTokens: maxTokens },
          }),
        });
        if (!r.ok) { loi = `Gemini ${model} (${r.status})`; continue; }
        const d = await r.json().catch(() => null);
        const t = String((d?.candidates?.[0]?.content?.parts || []).map(x => x.text || '').join('\n')).normalize('NFC').trim();
        if (dung(t)) return { t, engine: model };
        loi = `Gemini ${model} trả sai dạng`;
      } catch (e) { loi = String(e && e.message || e).slice(0, 140); }
    }
  }
  if (env.AI) {
    const fb = await goiAI(env, lenh, dung);
    if (fb.t) return { t: fb.t, engine: 'workers-ai' };
    return { loi: loi || fb.loi };
  }
  return { loi: loi || 'Chưa có AI khả dụng' };
}

// Gemini Nano Banana (vẽ tranh toàn cảnh & đồ vật vẽ tay chuẩn phong cách), trả về dataUrl
async function veGeminiAnh(env, prompt, aspectRatio = '1:1') {
  if (!env.GEMINI_API_KEY) return { err: 'no_key' };
  let lastErr = '';
  for (const model of ['gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview']) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ['IMAGE'],
            imageConfig: { aspectRatio },
          },
        }),
      });
      if (!r.ok) {
        const txt = await r.text().catch(() => '');
        lastErr = `${model} (${r.status}): ${txt.slice(0, 120)}`;
        continue;
      }
      const d = await r.json().catch(() => null);
      const parts = d?.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find(p => (p.inlineData && p.inlineData.data) || (p.inline_data && p.inline_data.data));
      const inl = imgPart && (imgPart.inlineData || imgPart.inline_data);
      if (inl && inl.data) {
        const mime = inl.mimeType || inl.mime_type || 'image/png';
        return { dataUrl: `data:${mime};base64,${inl.data}`, engine: model };
      }
      lastErr = `${model}: không trả ảnh`;
    } catch (e) {
      lastErr = String(e && e.message || e).slice(0, 140);
    }
  }
  return { err: lastErr || 'Gemini chưa trả ảnh' };
}
async function rawFile(env, path) {
  return gh(env, `/contents/${path}`, { headers: { accept: 'application/vnd.github.raw' } });
}

// ---------- Claude viết kịch bản (cần CLAUDE_KEY) ----------
// Claude không nhận yêu cầu từ vài nơi (vd máy chủ Hồng Kông gần Việt Nam) -> gọi qua Durable Object đặt ở Mỹ
export class AiProxy {
  constructor(state, env) { this.env = env; }
  async fetch(req) {
    const { body } = await req.json();
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', body,
      headers: { 'content-type': 'application/json', 'x-api-key': this.env.CLAUDE_KEY, 'anthropic-version': '2023-06-01' },
    });
    return new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json' } });
  }
}
function claudeFetch(env, body) {
  if (env.AIPROXY) {
    const stub = env.AIPROXY.get(env.AIPROXY.idFromName('ai-wnam'), { locationHint: 'wnam' });
    return stub.fetch('https://proxy/', { method: 'POST', body: JSON.stringify({ body: JSON.stringify(body) }) });
  }
  return fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'x-api-key': env.CLAUDE_KEY, 'anthropic-version': '2023-06-01' },
  });
}
const OFFICIAL = ['roc-taiwan.org', 'studyintaiwan.org', 'edu.tw', 'gov.tw', 'go.kr', 'ac.kr', 'gov.vn', 'mofa.go.kr', 'studyinkorea.go.kr', 'hikorea.go.kr'];
async function claudeWrite(env, system, user) {
  const tool = { type: 'web_search_20250305', name: 'web_search', max_uses: 6 };
  let domains = true;
  const blocks = [];
  const call = async (messages, extra = {}) => {
    for (let k = 0; k < 2; k++) {
      const r = await claudeFetch(env, { model: 'claude-sonnet-5-5', max_tokens: 12000, system, messages,
        tools: [domains ? { ...tool, allowed_domains: OFFICIAL } : tool], ...extra });
      const d = await r.json().catch(() => ({}));
      if (r.ok) return d;
      const msg = (d.error && d.error.message) || ('Claude lỗi ' + r.status);
      if (r.status === 400 && domains && /domain/i.test(msg)) { domains = false; continue; }
      if (/credit|balance/i.test(msg)) throw new Error('Tài khoản Claude API đã hết tiền nạp (Claude Console → Billing).');
      if (/web search/i.test(msg)) throw new Error('Cần bật Web search trong Claude Console → Settings.');
      throw new Error(msg);
    }
    throw new Error('Claude từ chối danh sách trang chính thức');
  };
  for (let step = 0; step < 5; step++) {
    const msgs = blocks.length ? [{ role: 'user', content: user }, { role: 'assistant', content: blocks }] : [{ role: 'user', content: user }];
    const d = await call(msgs);
    blocks.push(...(d.content || []));
    if (d.stop_reason !== 'pause_turn') break;
  }
  const textOf = () => blocks.filter(b => b.type === 'text').map(b => b.text).join('');
  if (!/```/.test(textOf())) {
    const d = await call([{ role: 'user', content: user }, { role: 'assistant', content: blocks },
      { role: 'user', content: 'Bạn đã tra đủ. Viết NGAY kịch bản trong một khối ``` theo đúng định dạng, không tìm thêm.' }], { tool_choice: { type: 'none' } });
    blocks.push(...(d.content || []));
  }
  const text = textOf();
  const m = text.match(/```[a-z]*\n?([\s\S]*?)```/);
  const script = (m ? m[1] : text).trim();
  const sources = [];
  for (const b of blocks) if (b.type === 'text') for (const c of (b.citations || [])) if (c.url && !sources.includes(c.url)) sources.push(c.url);
  return { script, sources };
}

// ---------- danh sách video: chỉ hiện video làm trong 2 ngày gần đây, video cũ tự ẩn (không xoá). Thêm ?het=1 để xem hết. ----------
// Dùng published_at (lúc dựng xong). created_at của GitHub là ngày của bản mã nguồn, không phải ngày làm video.
const GIU_NGAY = 2;
async function dsPhim(env, url, dau, mon) {
  const het = url.searchParams.get('het') === '1', han = Date.now() - GIU_NGAY * 864e5, items = []; let an = 0;
  for (let trang = 1; trang <= (het ? 5 : 1); trang++) {
    const rels = await ghJson(env, `/releases?per_page=100&page=${trang}`) || [];
    for (const r of rels) {
      if (!r.tag_name.startsWith(dau)) continue;
      let info = {}; try { info = JSON.parse(r.body || '{}'); } catch (e) { /* bỏ qua */ }
      if (!info.ok) continue;
      const at = r.published_at || r.created_at;
      if (!het && Date.parse(at) < han) { an++; continue; }
      items.push({ id: r.tag_name.slice(dau.length), title: info.title, seconds: info.seconds, at, script: info.script || '', ...mon(info) });
    }
    if (rels.length < 100) break;
  }
  items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return { items, an };
}

// ---------- chép lời video (TikTok / Facebook / YouTube) qua Supadata (cần SUPADATA_KEY) ----------
// Video dài: Supadata trả mã việc, trang web tự hỏi lại vài giây một lần nên không bị giới hạn thời gian chờ của máy chủ.
const supadata = (env, path) => fetch('https://api.supadata.ai/v1/transcript' + path, { headers: { 'x-api-key': env.SUPADATA_KEY } });
function loiSupadata(ma, d) {
  if (ma === 404) return 'Không tìm thấy video (riêng tư hoặc đã xoá).';
  if (ma === 403) return 'Video bị giới hạn, cần đăng nhập mới xem được.';
  if (ma === 206) return 'Video này không có lời nói để lấy.';
  if (ma === 401) return 'Khoá Supadata sai.';
  if (ma === 402 || ma === 429) return 'Hết lượt lấy lời miễn phí tháng này, hoặc bấm quá nhanh (Supadata).';
  const m = d && (d.message || d.details || (d.error && d.error.message) || d.error);
  return 'Không lấy được lời video này' + (m ? ': ' + (typeof m === 'string' ? m : JSON.stringify(m)).slice(0, 200) : ' (lỗi ' + ma + ').');
}
function gonLoi(c) {
  const text = (Array.isArray(c) ? c.map(x => x.text).join(' ') : String(c || '')).replace(/\s+/g, ' ').trim();
  if (text.length < 20) throw new Error('Video này gần như không có lời nói.');
  return { text: text.slice(0, 60000) };
}
async function getTranscript(env, link) {
  const r = await supadata(env, '?text=true&mode=auto&lang=vi&url=' + encodeURIComponent(link));
  const d = await r.json().catch(() => ({}));
  if (r.status === 202 && d.jobId) return { job: String(d.jobId) };
  if (!r.ok || r.status === 206) throw new Error(loiSupadata(r.status, d));
  return gonLoi(d.content);
}
async function hoiTranscript(env, job) {
  const r = await supadata(env, '/' + encodeURIComponent(job));
  const d = await r.json().catch(() => ({}));
  if (r.status === 429 || r.status >= 500) return { job };          // bận tạm thời: lát hỏi lại
  if (!r.ok) throw new Error(loiSupadata(r.status, d));
  if (d.status === 'failed') throw new Error(loiSupadata(500, d));
  if (d.status && d.status !== 'completed') return { job };
  return gonLoi(d.content);
}

// ---------- dữ liệu cho trang: danh sách hình + từ khoá + từ điển phát âm ----------
let KHO_MEMO = null;
async function khoData(env) {
  if (KHO_MEMO && Date.now() - KHO_MEMO.t < 300000) return KHO_MEMO.d;
  const [list, kw] = await Promise.all([ghJson(env, '/contents/engine/assets/kho'), rawFile(env, 'engine/assets/kho/_tu_khoa.json')]);
  const names = (list || []).map(f => f.name).filter(n => n.endsWith('.png')).map(n => n.slice(0, -4));
  const dirs = (await ghJson(env, '/contents/engine/assets/truong') || []).filter(f => f.type === 'dir').map(f => f.name);
  const truong = {};
  await Promise.all(dirs.map(async id => {
    const files = await ghJson(env, `/contents/engine/assets/truong/${id}`) || [];
    truong[id] = files.map(f => f.name).filter(n => /\.(jpe?g|png|webp)$/i.test(n));
  }));
  const d = { names, meta: kw.ok ? await kw.json() : {}, truong };
  KHO_MEMO = { t: Date.now(), d };
  return d;
}
async function phatAm(env) {
  const r = await gh(env, '/contents/engine/phat_am.json');
  if (!r.ok) return { map: {}, sha: null };
  const j = await r.json();
  const txt = new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\n/g, '')), c => c.charCodeAt(0)));
  return { map: JSON.parse(txt), sha: j.sha };
}


// ---------- PHIM HAY (phim hoạt hình 2D) ----------
// Máy dựng, ảnh nhân vật có sẵn và bối cảnh nằm ở kho công khai kenhgt247/Phim-hay (thư mục phim3).
// Nhân vật anh tự thêm trên trang web lưu ở phim_hay/nhan_vat trong kho này.
const PH_POSES = ['bình thường', 'vẫy tay', 'chỉ tay', 'tức giận', 'lo lắng', 'ngạc nhiên', 'cười', 'điện thoại', 'suy nghĩ'];
const PH_MOTIONS = ['nhẹ nhàng', 'gật đầu', 'lắc đầu', 'nghiêng đầu', 'giật mình', 'nhún vai', 'cúi đầu', 'nhấn mạnh'];
const PH_SCENES = ['Sân bay B7', 'Sân nhà', 'Phòng khách', 'Bếp nhà', 'Phòng ngủ', 'Băng chuyền hành lý', 'Máy bay', 'Đại học', 'Lớp học',
  'Thư viện', 'Ký túc xá', 'Văn phòng du học', 'Căng tin', 'Chợ đêm', 'Nhà hàng', 'Bếp nhà hàng', 'Cửa hàng tiện lợi', 'Tàu điện',
  'Đường phố', 'Bệnh viện', 'Ngân hàng', 'Công viên', 'Đón taxi', 'Lễ tốt nghiệp', 'Chợ Tết'];
const PH_BRAND = 'XƯỞNG VIDEO';
const PH_USER = 'phim_hay/nhan_vat';
function phRaw(env, path) {
  return fetch(`https://raw.githubusercontent.com/kenhgt247/Phim-hay/${env.PH_REF || 'main'}/phim3/${path}`, { cf: { cacheTtl: 300 } });
}
function phSlug(name) {
  return String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'nhan_vat';
}
async function phUserList(env) {
  const r = await gh(env, `/contents/${PH_USER}/nhan_vat.json`);
  if (!r.ok) return { list: [], sha: null };
  const j = await r.json();
  try {
    const txt = new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\n/g, '')), c => c.charCodeAt(0)));
    const list = JSON.parse(txt);
    return { list: Array.isArray(list) ? list : [], sha: j.sha };
  } catch (e) { return { list: [], sha: j.sha }; }
}
// Cùng thứ tự với kho.py: nhân vật có sẵn trước, rồi nhân vật tự thêm, bỏ tên trùng.
async function phCatalog(env) {
  const [r, user] = await Promise.all([phRaw(env, 'nhan_vat.json'), phUserList(env)]);
  if (!r.ok) throw new Error('Không đọc được nhan_vat.json từ kho Phim-hay (' + r.status + '). Hãy gộp yêu cầu Phim Hay 4.1 vào nhánh chính.');
  const base = await r.json();
  const voices = base.giong.map(g => g.vieneu), seen = new Set(), items = [];
  const vIndex = g => typeof g === 'string' ? Math.max(0, voices.findIndex(v => v.toLowerCase() === g.toLowerCase())) : Math.min(Math.max(+g || 0, 0), voices.length - 1);
  for (const nv of base.nhan_vat) items.push({ ...nv, tu_them: false });
  for (const nv of user.list) if (nv && nv.ten && nv.anh && Array.isArray(nv.mieng) && nv.mieng.length === 9) items.push({ ...nv, tu_them: true });
  const list = items.filter(nv => !seen.has(nv.ten) && seen.add(nv.ten)).map(nv => ({ ...nv, giong: vIndex(nv.giong) }));
  return { base, user, list, voices };
}
async function phSaveUser(env, list, sha, message) {
  const r = await gh(env, `/contents/${PH_USER}/nhan_vat.json`, { method: 'PUT', body: JSON.stringify({ message, content: b64utf8(JSON.stringify(list, null, 1)), sha: sha || undefined }) });
  if (!r.ok) throw new Error('Không lưu được danh sách nhân vật: ' + r.status);
}

// ---------- trạng thái một video ----------
async function status(env, id, loai = 'job', wf = WF) {
  const rel = await ghJson(env, `/releases/tags/${loai}-${id}`);
  if (rel) {
    let info = {};
    try { info = JSON.parse(rel.body || '{}'); } catch (e) { info = {}; }
    const mp4 = (rel.assets || []).find(a => a.name.endsWith('.mp4'));
    if (info.ok && mp4) return { state: 'xong', info, name: mp4.name };
    return { state: 'loi', error: info.error || 'Máy dựng báo lỗi.' };
  }
  const runs = await ghJson(env, `/actions/workflows/${wf}/runs?per_page=20`);
  const run = (runs && runs.workflow_runs || []).find(r => (r.display_title || '') === `${loai} ${id}`);
  if (!run) return { state: 'cho' };
  if (run.status === 'completed' && run.conclusion !== 'success') {
    // máy chưa chạy bước nào = GitHub chặn tài khoản (thường do thanh toán), không phải lỗi phần mềm
    const js = await ghJson(env, `/actions/runs/${run.id}/jobs`);
    if (js && js.jobs && js.jobs.length && js.jobs.every(j => j.conclusion === 'failure' && !(j.steps || []).length))
      return { state: 'loi', error: 'GitHub chưa cho máy dựng chạy, thường do thẻ thanh toán bị từ chối. Kịch bản của anh không sai. Mở mục Billing trên GitHub để xử lý rồi dựng lại.', url: 'https://github.com/settings/billing' };
    return { state: 'loi', error: run.conclusion === 'startup_failure' || run.conclusion === 'failure' && !run.run_started_at
      ? 'GitHub Actions không chạy được (kho riêng tư cần thanh toán, hãy đặt kho ở chế độ Public).'
      : 'Máy dựng gặp lỗi. Mở mục Actions trên GitHub để xem chi tiết.', url: run.html_url };
  }
  return { state: run.status === 'queued' ? 'cho' : 'dang', url: run.html_url, since: run.run_started_at || run.created_at };
}

async function videoProxy(req, env, id, dl, loai = 'job') {
  const rel = await ghJson(env, `/releases/tags/${loai}-${id}`);
  const ngang = String(dl).startsWith('ngang'), doc = String(dl).startsWith('doc');
  const la169 = a => a.name.endsWith('_ngang_16x9.mp4'), la916 = a => a.name.endsWith('_doc_9x16.mp4');
  const asset = rel && (rel.assets || []).find(a =>
    dl === 'bia_ngang' ? a.name === 'bia_ngang.jpg'
    : dl === 'bia' ? a.name.endsWith('.jpg')
    : !a.name.endsWith('.mp4') ? false
    : loai === 'gc' ? (doc ? la916(a) : !la916(a))
    : la169(a) === ngang
  );
  if (!asset) return new Response('Chưa có video', { status: 404 });
  const r = await gh(env, `/releases/assets/${asset.id}`, { headers: { accept: 'application/octet-stream' }, redirect: 'manual' });
  const loc = r.headers.get('location');
  const range = req.headers.get('range');
  const src = loc ? await fetch(loc, { headers: range ? { range } : {} }) : r;
  const h = new Headers({ 'content-type': String(dl).startsWith('bia') ? 'image/jpeg' : 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=86400' });
  for (const k of ['content-length', 'content-range', 'etag', 'last-modified']) { const v = src.headers.get(k); if (v) h.set(k, v); }
  if (dl === '1' || dl === 'ngang_tai' || dl === 'doc_tai') h.set('content-disposition', `attachment; filename="${asset.name.replace(/[^A-Za-z0-9_.-]/g, '_')}"`);
  return new Response(src.body, { status: src.status === 206 ? 206 : 200, headers: h });
}

const trang = h => new Response(h.replace(/(<\/body>\s*)?<\/html>\s*$/, () => CHUNG + SUA_CANH + '</body></html>'), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (p === '/' || p === '/index.html') {
      return trang(PAGE);
    }
    if (p === '/phim-hay' || p === '/phim-hay/') {
      return trang(PH_PAGE);
    }
    if (p === '/anime' || p === '/anime/') {
      return trang(AM_PAGE);
    }
    if (p === '/kich-tinh' || p === '/kich-tinh/') {
      return trang(KT_PAGE);
    }
    if (p === '/ke-chuyen/mot-nguoi' || p === '/ke-chuyen/mot-nguoi/') {   // chuyện du học, một người kể: dùng máy của Kịch tính, câu lệnh riêng
      return trang(KT_PAGE.replace('<style>', '<script>window.DH=1</script><style>'));
    }
    if (p === '/ke-chuyen' || p === '/ke-chuyen/') {
      return trang(KC_PAGE);
    }
    if (p === '/giay-co' || p === '/giay-co/') {
      return trang(GC_PAGE);
    }
    if (p === '/tao-anh' || p === '/tao-anh/') {
      return trang(TAO_ANH);
    }
    // ---------- biểu tượng ứng dụng (thêm vào màn hình chính) ----------
    if (p === '/apple-touch-icon.png' || p === '/apple-touch-icon-precomposed.png' || p === '/icon-180.png' || p === '/icon-512.png' || p === '/favicon.ico') {
      const r = await rawFile(env, `engine/assets/app_icon_${p === '/icon-512.png' ? 512 : 180}.png`);
      return new Response(r.body, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
    }
    if (p === '/manifest.webmanifest') {
      return new Response(JSON.stringify({
        name: 'Xưởng Video', short_name: 'Xưởng Video', start_url: '/', scope: '/', display: 'standalone',
        background_color: '#f7f3e9', theme_color: '#2046aa', lang: 'vi',
        icons: [{ src: '/icon-180.png', sizes: '180x180', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
      }), { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'public, max-age=3600' } });
    }
    if (p === '/api/login' && req.method === 'POST') {
      const { pw } = await req.json().catch(() => ({}));
      if (!env.APP_PASSWORD || pw !== env.APP_PASSWORD) return err('Sai mật khẩu', 401);
      const v = await sha256(env.APP_PASSWORD + '|hdvetay');
      return json({ ok: true }, 200, { 'set-cookie': `hdvt=${v}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` });
    }
    if (!await authed(req, env)) {
      if (p.startsWith('/api/') || p.startsWith('/img/')) return err('Cần đăng nhập', 401);
      return new Response('Không tìm thấy', { status: 404 });
    }
    try {
      if (p === '/api/tao-anh/trang-thai' && req.method === 'GET') return json({ configured: !!env.GEMINI_API_KEY });
      if (p === '/api/tao-anh' && req.method === 'POST') {
        const result = await taoAnhGemini(env, await req.json().catch(() => ({})));
        return result.error ? err(result.error, result.status) : json(result);
      }
      // ---------- PHIM HAY ----------
      if (p === '/api/ph/catalog') {
        const { base, list, voices } = await phCatalog(env);
        const teller = Math.max(0, list.findIndex(nv => nv.nguoi_ke));
        return json({
          actor: list.map(nv => nv.ten), voices, piper: base.giong.map(g => g.piper), default_cast: list.map(nv => nv.giong),
          added: list.filter(nv => nv.tu_them).map(nv => nv.ten), teller, walker: list.map(nv => !!nv.di_bo),
          pose: PH_POSES, motion: PH_MOTIONS, scene: PH_SCENES, brand: PH_BRAND,
        });
      }
      let ph = p.match(/^\/ph\/nv\/(\d{1,3})\.png$/);
      if (ph) {
        const { list } = await phCatalog(env);
        const nv = list[+ph[1]];
        if (!nv) return new Response('Không có', { status: 404 });
        const r = nv.tu_them ? await rawFile(env, `${PH_USER}/${nv.anh}`) : await phRaw(env, 'assets/' + nv.anh);
        if (!r.ok) return new Response('Không có', { status: 404 });
        return new Response(r.body, { headers: { 'content-type': 'image/png', 'cache-control': 'private, max-age=600' } });
      }
      ph = p.match(/^\/ph\/canh\/(\d{1,2})\.jpg$/);
      if (ph && +ph[1] < PH_SCENES.length) {
        const r = await phRaw(env, `assets/canh/${+ph[1]}.jpg`);
        if (!r.ok) return new Response('Không có', { status: 404 });
        return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=604800' } });
      }
      if (p === '/ph/mau.txt') {
        const r = await phRaw(env, 'MAU.txt');
        return new Response(r.ok ? r.body : '', { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'private, max-age=300' } });
      }
      if (p === '/api/ph/tao' && req.method === 'POST') {
        const d = await req.json();
        const script = String(d.script || '');
        if (script.trim().length < 10) return err('Kịch bản quá ngắn.');
        if (script.length > 45000) return err('Kịch bản quá dài.');
        const giong = {};
        for (const [k, v] of Object.entries(d.giong || {}).slice(0, 60)) giong[String(k).slice(0, 30)] = String(v).slice(0, 40);
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const job = JSON.stringify({
          id, script, voice: d.voice === 'piper' ? 'piper' : 'vieneu', khung: ['doc', 'ngang', 'ca_hai'].includes(d.khung) ? d.khung : 'doc',
          hd: d.hd !== false, music: ['tắt', 'ấm áp', 'căng thẳng', 'bí ẩn', 'buồn'].includes(d.music) ? d.music : 'ấm áp',
          intro: !!d.intro, subs: d.subs !== false, kenh: String(d.kenh ?? '').slice(0, 60), giong,
        });
        if (job.length > 60000) return err('Kịch bản quá dài.');
        const r = await gh(env, `/actions/workflows/${PH_WF}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { job_id: id, job, ph_ref: env.PH_REF || 'main' } }) });
        if (!r.ok) return err('GitHub không nhận lệnh dựng (' + r.status + '): ' + (await r.text()).slice(0, 200), 502);
        return json({ ok: true, id });
      }
      ph = p.match(/^\/api\/ph\/trangthai\/([a-z0-9]+)$/);
      if (ph) return json(await status(env, ph[1], 'ph', PH_WF));
      ph = p.match(/^\/ph\/v\/([a-z0-9]+)(?:\/(tai|ngang|ngang_tai))?$/);
      if (ph) return videoProxy(req, env, ph[1], ph[2] === 'tai' ? '1' : ph[2] || '', 'ph');
      if (p === '/api/ph/ds') return json(await dsPhim(env, new URL(req.url), 'ph-', i => ({ ngang: !!i.file_ngang, khung: i.khung })));
      if (p === '/api/ph/xoa' && req.method === 'POST') {
        const id = String((await req.json()).id || '').replace(/[^a-z0-9]/g, '');
        const rel = id && await ghJson(env, `/releases/tags/ph-${id}`);
        if (rel) {
          await gh(env, `/releases/${rel.id}`, { method: 'DELETE' });
          await gh(env, `/git/refs/tags/ph-${id}`, { method: 'DELETE' });
        }
        return json({ ok: true });
      }
      if (p === '/api/ph/them-nv' && req.method === 'POST') {
        const d = await req.json();
        const ten = String(d.ten || '').split(/\s+/).join(' ').trim();
        if (!/^[\p{L}\p{N} ]{1,20}$/u.test(ten)) return err('Tên nhân vật 1–20 chữ, không dùng ký hiệu.');
        const { base, user, voices } = await phCatalog(env);
        const taken = base.nhan_vat.flatMap(nv => [nv.ten, ...(nv.goi_khac || [])]).map(n => n.toLowerCase());
        if (taken.includes(ten.toLowerCase())) return err('Tên này trùng nhân vật có sẵn.');
        if (!voices.includes(d.giong)) return err('Chọn giọng cho nhân vật.');
        const pts = (v, n) => Array.isArray(v) && v.length === n && v.every(q => Array.isArray(q) && q.length === 2 && q.every(x => typeof x === 'number' && x >= 0 && x <= 1))
          ? v.map(q => [Math.round(q[0] * 418), Math.round(q[1] * 418)]) : null;
        const mieng = pts(d.mieng, 9), mat = pts(d.mat, 2);
        if (!mieng || !mat) return err('Chưa bấm đủ điểm miệng và mắt.');
        const b64 = String(d.anh || '').split(',').pop();
        if (!/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length < 1000 || b64.length > 9_000_000) return err('Ảnh không hợp lệ hoặc quá lớn.');
        const head = atob(b64.slice(0, 16));
        if (!head.startsWith('\x89PNG')) return err('Ảnh phải gửi dạng PNG.');
        const file = phSlug(ten) + '.png';
        const old = await ghJson(env, `/contents/${PH_USER}/${file}`);
        const up = await gh(env, `/contents/${PH_USER}/${file}`, { method: 'PUT', body: JSON.stringify({ message: 'Phim Hay: ảnh nhân vật ' + ten, content: b64, sha: old && old.sha }) });
        if (!up.ok) return err('Không lưu được ảnh: ' + up.status, 500);
        const gap = Math.abs(mat[1][0] - mat[0][0]);
        const entry = { ten, anh: file, giong: d.giong, mieng, mat: { 0: { diem: mat, co: [Math.max(6, Math.round(gap * 0.22)), Math.max(4, Math.round(gap * 0.14))] } } };
        const fresh = await phUserList(env);
        await phSaveUser(env, [...fresh.list.filter(nv => nv.ten !== ten), entry], fresh.sha, 'Phim Hay: thêm nhân vật ' + ten);
        return json({ ok: true });
      }
      if (p === '/api/ph/xoa-nv' && req.method === 'POST') {
        const ten = String((await req.json()).ten || '');
        const { list, sha } = await phUserList(env);
        const keep = list.filter(nv => nv.ten !== ten);
        if (keep.length === list.length) return err('Chỉ xóa được nhân vật anh tự thêm.');
        await phSaveUser(env, keep, sha, 'Phim Hay: xóa nhân vật ' + ten);
        return json({ ok: true });
      }
      // ---------- PHIM ANIME (vẽ bằng code) ----------
      let am = p.match(/^\/am\/(?:([a-z0-9_]+)\.js|mau\/([a-z_]+)\.txt)$/);
      if (am) {
        const r = await rawFile(env, am[1] ? `anime/${am[1]}.js` : `anime/mau/${am[2]}.txt`);
        if (!r.ok) return new Response('Không có', { status: 404 });
        return new Response(r.body, { headers: { 'content-type': (am[1] ? 'text/javascript' : 'text/plain') + '; charset=utf-8', 'cache-control': 'private, max-age=300' } });
      }
      if (p === '/api/am/tao' && req.method === 'POST') {
        const d = await req.json(), script = String(d.script || '');
        if (script.trim().length < 20) return err('Kịch bản quá ngắn.');
        if (script.length > 40000 || script.split(/^VẼ (?:ĐỒ|CẢNH|NGƯỜI)/m)[0].length > 16000) return err('Kịch bản quá dài. Kiểu này dựng tối đa khoảng 8 phút, hãy chia thành nhiều phần.');
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const job = JSON.stringify({ id, script, che: ['ke', 'duhoc', 'cotich'].includes(d.che) ? d.che : 'ke', nhac: String(d.nhac || '').replace(/[^a-z0-9_]/g, '').slice(0, 50), nhac_vol: 50, giong_ke: String(d.giong_ke || '').slice(0, 30) });
        const r = await gh(env, `/actions/workflows/${AM_WF}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { job_id: id, job } }) });
        if (!r.ok) return err('GitHub không nhận lệnh dựng (' + r.status + '): ' + (await r.text()).slice(0, 200), 502);
        return json({ ok: true, id });
      }
      // vẽ thử trên máy chủ, cho máy tính yếu
      if (p === '/api/am/xemthu' && req.method === 'POST') {
        const d = await req.json(), script = String(d.script || '');
        if (script.trim().length < 20 || script.length > 40000) return err('Kịch bản quá ngắn hoặc quá dài.');
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const job = JSON.stringify({ script, che: ['ke', 'duhoc', 'cotich'].includes(d.che) ? d.che : 'ke' });
        const r = await gh(env, '/actions/workflows/xem-thu.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { job_id: id, job } }) });
        if (!r.ok) return err('GitHub không nhận lệnh vẽ thử (' + r.status + ').', 502);
        return json({ ok: true, id });
      }
      am = p.match(/^\/api\/am\/xemthu\/([a-z0-9]+)$/);
      if (am) {
        const rel = await ghJson(env, `/releases/tags/axt-${am[1]}`);
        if (!rel) { const s = await status(env, am[1], 'axt', 'xem-thu.yml'); return json(s); }
        let info = {}; try { info = JSON.parse(rel.body || '{}'); } catch (e) { /* bỏ qua */ }
        return json(info.ok ? { state: 'xong', info } : { state: 'loi', error: info.error || 'Máy chủ chưa vẽ được.' });
      }
      am = p.match(/^\/am\/x\/([a-z0-9]+)$/);
      if (am) return videoProxy(req, env, am[1], 'bia', 'axt');
      // máy tự vẽ thứ còn thiếu: AI chỉ trả về danh sách khối hình (dữ liệu), trang web kiểm tra rồi mới dùng
      if (p === '/api/am/ve' && req.method === 'POST') {
        const lenh = String((await req.json()).lenh || '');
        if (lenh.length < 200 || lenh.length > 9000) return err('Câu lệnh vẽ không hợp lệ.');
        if (!env.AI) return err('Chưa bật máy tự vẽ.', 503);
        const { t, loi } = await goiAI(env, lenh, x => /VẼ\s+(ĐỒ|CẢNH|NGƯỜI)/iu.test(x));
        if (t) return json({ ok: true, ve: t });
        return err('Máy tự vẽ đang bận hoặc hết lượt miễn phí hôm nay (' + loi + ').', 503);
      }
      am = p.match(/^\/api\/am\/trangthai\/([a-z0-9]+)$/);
      if (am) return json(await status(env, am[1], 'am', AM_WF));
      am = p.match(/^\/am\/v\/([a-z0-9]+)(?:\/(tai|bia))?$/);
      if (am) return videoProxy(req, env, am[1], am[2] === 'tai' ? '1' : am[2] || '', 'am');
      if (p === '/api/am/ds') return json(await dsPhim(env, new URL(req.url), 'am-', i => ({ che: i.che, bai: i.bai || '', doc_chua_ro: i.doc_chua_ro || [], cau_mat_tieng: i.cau_mat_tieng || [], chua_kiem_giong: !!i.chua_kiem_giong })));
      if (p === '/api/am/xoa' && req.method === 'POST') {
        const id = String((await req.json()).id || '').replace(/[^a-z0-9]/g, '');
        const rel = id && await ghJson(env, `/releases/tags/am-${id}`);
        if (rel) {
          await gh(env, `/releases/${rel.id}`, { method: 'DELETE' });
          await gh(env, `/git/refs/tags/am-${id}`, { method: 'DELETE' });
        }
        return json({ ok: true });
      }
      // ---------- PHIM KỊCH TÍNH ----------
      let kt = p.match(/^\/kt\/(nhan_vat|kho|do_vat|ghep|may)\.js$/);
      if (kt || p === '/kt/mau.txt' || p === '/kt/mau_ke.txt' || p === '/kt/mau_du_hoc.txt') {
        const r = await rawFile(env, kt ? `tong_tai/${kt[1]}.js` : p === '/kt/mau_du_hoc.txt' ? 'tong_tai/phim/du_hoc_mot_nguoi_ke.txt' : p === '/kt/mau_ke.txt' ? 'tong_tai/phim/hon_le_mot_nguoi_ke.txt' : 'tong_tai/phim/trong_sinh_thu.txt');
        if (!r.ok) return new Response('Không có', { status: 404 });
        return new Response(r.body, { headers: { 'content-type': (kt ? 'text/javascript' : 'text/plain') + '; charset=utf-8', 'cache-control': 'private, max-age=60' } });
      }
      kt = p.match(/^\/kt\/nen\/(cu\/)?([a-z0-9_]+\.jpg)$/);
      if (kt) {
        const r = await rawFile(env, `${kt[1] ? 'ke_chuyen' : 'tong_tai'}/nen/${kt[2]}`);
        if (!r.ok) return new Response('Không có', { status: 404 });
        return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=604800' } });
      }
      if (p === '/api/kt/tao' && req.method === 'POST') {
        const d = await req.json(), script = String(d.script || '');
        if (script.trim().length < 20) return err('Kịch bản quá ngắn.');
        if (script.length > 45000) return err('Kịch bản quá dài (tối đa khoảng 20 phút). Hãy chia thành nhiều tập.');
        const id = (d.che === 'duhoc' ? 'dh' : '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const job = JSON.stringify({ id, script, khung: ['doc', 'ngang'].includes(d.khung) ? d.khung : 'ca', nhac: String(d.nhac || 'tram_lang').replace(/[^a-z0-9_]/g, '').slice(0, 50), nhac_vol: 50 });
        const r = await gh(env, `/actions/workflows/${KT_WF}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { job_id: id, job } }) });
        if (!r.ok) return err('GitHub không nhận lệnh dựng (' + r.status + '): ' + (await r.text()).slice(0, 200), 502);
        return json({ ok: true, id });
      }
      kt = p.match(/^\/api\/kt\/trangthai\/([a-z0-9]+)$/);
      if (kt) return json(await status(env, kt[1], 'kt', KT_WF));
      kt = p.match(/^\/kt\/v\/([a-z0-9]+)(?:\/(tai|bia|bia_ngang|ngang|ngang_tai))?$/);
      if (kt) return videoProxy(req, env, kt[1], kt[2] === 'tai' ? '1' : kt[2] || '', 'kt');
      if (p === '/api/kt/ds') return json(await dsPhim(env, new URL(req.url), 'kt-', i => ({ file_ngang: i.file_ngang, co_doc: i.co_doc, bai: i.bai || '', doc_chua_ro: i.doc_chua_ro || [], cau_mat_tieng: i.cau_mat_tieng || [], chua_kiem_giong: !!i.chua_kiem_giong })));
      if (p === '/api/kt/xoa' && req.method === 'POST') {
        const id = String((await req.json()).id || '').replace(/[^a-z0-9]/g, '');
        const rel = id && await ghJson(env, `/releases/tags/kt-${id}`);
        if (rel) {
          await gh(env, `/releases/${rel.id}`, { method: 'DELETE' });
          await gh(env, `/git/refs/tags/kt-${id}`, { method: 'DELETE' });
        }
        return json({ ok: true });
      }
      // ---------- SỔ TAY VẼ TAY (/giay-co): nền giấy sáng #FBF8F0, đồ vật có màu trong suốt, duyệt nháp AI ----------
      if (p === '/gc/may_ve.js' || p === '/gc/mau.txt') {
        const [f, ct] = p === '/gc/may_ve.js' ? ['giay_co/may_ve.js', 'text/javascript; charset=utf-8'] : ['giay_co/MAU_IQ.txt', 'text/plain; charset=utf-8'];
        const r = await rawFile(env, f);
        if (!r.ok) return new Response('Không có', { status: 404 });
        return new Response(r.body, { headers: { 'content-type': ct, 'cache-control': 'private, max-age=60' } });
      }
      let gc = p.match(/^\/gc\/anh\/([a-z0-9_]+)\.(jpg|jpeg|png|webp)$/i);
      if (gc) {
        const ext = gc[2].toLowerCase();
        const r = await rawFile(env, `giay_co/anh/${gc[1]}.${ext}`);
        if (!r.ok) return new Response('Không có ảnh', { status: 404 });
        const ct = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
        return new Response(r.body, { headers: { 'content-type': ct, 'cache-control': 'private, max-age=3600' } });
      }
      if (p === '/api/gc/anh' && req.method === 'GET') {
        const ds = await ghJson(env, '/contents/giay_co/anh') || [];
        return json({
          co: ds.filter(f => /\.(jpe?g|png|webp)$/i.test(f.name)).map(f => ({ id: f.name.replace(/\.[^.]+$/, ''), file: f.name })),
          gemini: !!env.GEMINI_API_KEY,
          gemini_img: env.GEMINI_IMAGE_ENABLED === '1',
          flux_free: !!env.AI,
          pexels: !!env.PEXELS_API_KEY,
          pixabay: !!env.PIXABAY_API_KEY,
          unsplash: !!env.UNSPLASH_ACCESS_KEY,
        });
      }
      if (p === '/api/gc/anh' && req.method === 'POST') {
        const b = await req.json();
        const id = String(b.id || '').toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_|_$/g, '').slice(0, 40);
        if (id.length < 2) return err('Tên ảnh phải dài ít nhất 2 ký tự (chữ không dấu, số, _).');
        const raw = String(b.b64 || '');
        const dm = raw.match(/^data:image\/(png|webp|jpeg|jpg);base64,/i);
        let ext = String(b.ext || (dm ? dm[1] : 'png')).toLowerCase().replace(/[^a-z]/g, '');
        if (ext === 'jpeg') ext = 'jpg';
        if (!['png', 'webp', 'jpg'].includes(ext)) ext = 'png';
        const b64 = raw.replace(/^data:image\/[a-z0-9+.-]+;base64,/i, '');
        if (b64.length < 300 || b64.length > 8e6) return err('Ảnh không hợp lệ hoặc quá nặng (tối đa ~6 MB).');
        const path = `giay_co/anh/${id}.${ext}`;
        const old = await ghJson(env, `/contents/${path}`);
        const r = await gh(env, `/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message: `Sổ tay vẽ tay: lưu ảnh ${id}.${ext}`, content: b64, sha: old && old.sha || undefined }) });
        if (!r.ok) return err('Không lưu được ảnh lên GitHub: ' + r.status, 502);
        // dọn file cũ nếu trước đó lưu khác đuôi (VD .jpg cũ khi chuyển sang .webp/.png trong suốt)
        for (const alt of ['webp', 'png', 'jpg']) {
          if (alt === ext) continue;
          const stale = await ghJson(env, `/contents/giay_co/anh/${id}.${alt}`);
          if (stale && stale.sha) {
            await gh(env, `/contents/giay_co/anh/${id}.${alt}`, { method: 'DELETE', body: JSON.stringify({ message: `Sổ tay vẽ tay: dọn bản cũ ${id}.${alt}`, sha: stale.sha }) });
          }
        }
        return json({ ok: true, id, file: `${id}.${ext}` });
      }
      if (p === '/api/gc/anh/xoa' && req.method === 'POST') {
        const id = String((await req.json()).id || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
        if (!id) return err('Thiếu tên ảnh.');
        for (const ext of ['webp', 'png', 'jpg', 'jpeg']) {
          const path = `giay_co/anh/${id}.${ext}`;
          const cur = await ghJson(env, `/contents/${path}`);
          if (cur && cur.sha) await gh(env, `/contents/${path}`, { method: 'DELETE', body: JSON.stringify({ message: `Sổ tay vẽ tay: xóa ảnh ${id}.${ext}`, sha: cur.sha }) });
        }
        return json({ ok: true });
      }
      if (p === '/api/gc/ve' && req.method === 'POST') {
        if (!env.GEMINI_API_KEY && !env.AI) return err('Chưa bật GEMINI_API_KEY hoặc Workers AI trên Cloudflare.');
        const b = await req.json();
        const id = String(b.id || '').toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_|_$/g, '').slice(0, 40);
        const moTa = String(b.mo_ta || '').trim().slice(0, 360);
        const nguCanh = String(b.ngu_canh || '').trim().slice(0, 420);
        const isScene = b.loai === 'tranh' || /^(tranh|canh|boi_canh)_/i.test(id);
        const phongCach = ['vox', 'chan_that', 'mau_nuoc'].includes(b.phong_cach) ? b.phong_cach : 'vox';
        const isRealistic = phongCach !== 'mau_nuoc';
        const steps = Math.max(4, Math.min(8, Number(b.steps) || 6));
        if (id.length < 2 && moTa.length < 2) return err('Cần nhập tên ảnh và mô tả ngắn.');

        // BƯỚC 1: AI Prompt Engineer (Gemini 2.5 Flash Text miễn phí -> viết mô tả TẢ THỰC sát câu chuyện!)
        const hasViAccent = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(moTa);
        const hasViAscii = /\b(nguoi|khong|chiec|canh|trong|truoc|sau|dang|nhung|mot|nhieu|duoc|nhu|voi|cho|khi|nay|thay|buoc|vach|thuyen|xoay|chan|xac|tuong|hinh|cua|khep|dong|dau|chay|dung|ngoi|nhin|hoc|lam|viec|cuoc|doi|suy|nghi|tinh|cam|tien|bac|sach|tranh|duong|song|nui)\b/i.test(moTa);
        const hasWatercolorClue = /\b(watercolor|pastel\s*tones|hand[- ]drawn|sketchbook|minimalist\s*watercolor)\b/i.test(moTa);
        const hasEnVisual = /\b(photo|photograph|candid|documentary|cinematic|portrait|person|student|office|desk|coffee|phone|laptop|street|room|kitchen|hand|hands|studio|wooden|metal|glass|ceramic|coral|teal|golden|open|closed|bright|natural|lighting|table|chair|morning|night|book|clock)\b/i.test(moTa);
        // Nếu người dùng đang chọn phong cách tả thực (vox / chan_that) nhưng mô tả cũ vẫn ghi "watercolor..." -> ép Gemini viết lại thành cảnh đời thực!
        const forceRewriteToReal = isRealistic && hasWatercolorClue;
        const isAlreadyRichEnglish = !forceRewriteToReal && (!!b.raw_prompt
          || (moTa.split(/\s+/).length >= (isScene ? 10 : 7) && !hasViAccent && !hasViAscii && hasEnVisual
              && moTa.toLowerCase() !== id.replace(/_/g, ' ')));

        const cleanPeOut = raw => String(raw || '')
          .replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[—–]/g, '-')
          .split(/\r?\n/).map(x => x.trim()).filter(Boolean)
          .map(x => x.replace(/^[-*•\d.)\s]+/, '').replace(/^(prompt|subject|description|output)\s*:\s*/i, '').replace(/^["'`]+|["'`]+$/g, '').replace(/\.$/, '').trim())
          .find(x => x.length >= 6 && x.length <= 280 && !/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(x)) || '';

        let subj = moTa || id.replace(/_/g, ' ');
        if (!isAlreadyRichEnglish) {
          const pePrompt = isRealistic
            ? (isScene
              ? `You are a Vox / Johnny Harris documentary photo director.
Convert the scene ID, input description, and Vietnamese narration context into ONE vivid, concrete, grounded English photography description (16 to 28 words) depicting the ACTUAL real-world story moment.

Scene ID: @${id}
Input: "${moTa || id.replace(/_/g, ' ')}"
${nguCanh ? `Vietnamese narration context (PRIORITIZE THIS REAL SITUATION): "${nguCanh}"` : ''}

STRICT RULES:
- Depict a REAL, concrete everyday human moment, workplace, room, street, or real physical scene that directly illustrates the narration.
- FORBIDDEN abstract clichés: NO lighthouses in storms, NO floating clockwork gears, NO cosmic chessboards, NO misty fantasy cliffs, NO glowing monoliths, NO crystal balls (unless the narration literally mentions them!).
- People ARE encouraged when natural to the story — prefer cinematic candid angles (over-the-shoulder, side profile, hands working on desk, environmental medium-wide shot) so faces/hands look 100% authentic and natural.
- Specify real setting, concrete props, natural daylight or warm lamp lighting, and 35mm documentary camera framing.
- Never include text, letters, numbers, logos, watermarks, or stick figures.
- Output ONLY one single plain ASCII English line, no quotes, no prefix.`
              : `You are a Vox editorial cutout studio photographer.
Convert the asset ID, input, and Vietnamese narration context into ONE concise, concrete English studio product photo description (9 to 18 words) of ONE real-world physical object or clean cutout subject.

Asset ID: @${id}
Input: "${moTa || id.replace(/_/g, ' ')}"
${nguCanh ? `Vietnamese narration context: "${nguCanh}"` : ''}

STRICT RULES:
- Describe ONE real, tangible physical object (real materials: ceramic, brushed aluminum, leather, paper, glass, wood) that directly fits the narration.
- Avoid abstract metaphors and avoid text/letters/numbers/logos on the object.
- Output ONLY one single plain ASCII English line, no quotes, no prefix.`)
            : (isScene
              ? `You are a senior editorial illustrator art director (warm watercolor sketchbook style).
Decode the scene ID and user input plus narration context into ONE vivid English description (14 to 26 words) of a wide editorial storytelling watercolor scene.

Scene ID: @${id}
User input: "${moTa || id.replace(/_/g, ' ')}"
${nguCanh ? `Scene narration context (Vietnamese): "${nguCanh}"` : ''}

Rules:
- Describe a warm, sunlit, colorful hand-drawn editorial scene closely illustrating the real situation in the narration.
- Never include words, letters, numbers, labels, or stick figures.
- Output ONLY one single plain ASCII English line, no quotes, no prefix.`
              : `You are an expert AI visual prompt engineer for minimalist flat hand-drawn educational icons.
Decode the asset ID and user input plus narration context into ONE concise concrete English description (8 to 18 words) of ONE isolated physical object.

Asset ID: @${id}
User input: "${moTa || id.replace(/_/g, ' ')}"
${nguCanh ? `Scene narration context (Vietnamese): "${nguCanh}"` : ''}

Rules:
- Describe ONLY concrete shapes, colors, and visual details of one isolated physical object.
- Never include words, letters, numbers, labels, or stick figures.
- Output ONLY one single plain ASCII English line, no quotes, no prefix.`);
          const tr = await goiGeminiText(env, pePrompt, t => !!cleanPeOut(t), 320);
          const peClean = cleanPeOut(tr.t);
          if (peClean) subj = peClean;
        }
        subj = subj.replace(/\b(sketchbook|notebook\s*page|spiral\s*binding|watercolor\s*border)\b/gi, '').replace(/\s{2,}/g, ' ').trim();

        // BƯỚC 2: Tạo ảnh miễn phí 100% bằng Cloudflare Flux-1-Schnell (chỉ gọi Gemini Image nếu người dùng chủ động bật GEMINI_IMAGE_ENABLED=1 sau khi mở billing)
        let artPrompt = '';
        if (phongCach === 'vox') {
          artPrompt = isScene
            ? `Editorial documentary 35mm film photograph of ${subj}, authentic candid real-life moment, warm natural daylight, crisp focus, rich magazine photojournalism color grading, subtle natural grain, clean composition, purely visual with zero text, zero letters, zero logos, zero watermarks, zero borders`
            : `Crisp high-resolution studio cutout photograph of ONE isolated ${subj} floating centered on a completely flat pure solid #FFFFFF white background, sharp clean silhouette edges, bright even studio lighting, generous empty pure white margin all around, zero cast shadow on border, purely visual with zero text, zero letters, zero logos, zero watermarks`;
        } else if (phongCach === 'chan_that') {
          artPrompt = isScene
            ? `Cinematic realistic documentary photograph of ${subj}, authentic real-world scene, natural lighting, 35mm lens shallow depth of field, sharp realistic details, true-to-life colors, purely visual with zero text, zero letters, zero logos, zero watermarks, zero borders`
            : `Crisp realistic studio photograph of ONE isolated ${subj} centered on a completely flat pure solid #FFFFFF white background, sharp focus, natural studio lighting, generous empty pure white margin all around, purely visual with zero text, zero letters, zero logos, zero watermarks`;
        } else {
          artPrompt = isScene
            ? `Editorial hand-drawn dark slate-navy ink (#24303C) and luminous watercolor illustration of ${subj}, painted directly onto warm sunlit cream cotton paper (#FBF8F0), cheerful editorial marker accents in coral red (#E6544F), teal green (#2E9B88), golden yellow (#E8B339) and cobalt blue (#4C72C4), soft organic unpainted #FBF8F0 warm cream paper edges melting gently around the borders, generous clean open cream paper breathing room in the lower area for typography, expressive magazine illustration style, purely visual with zero text, zero letters, zero numbers, zero borders`
            : `Clean 2D flat hand-inked spot illustration of ONE isolated ${subj} floating centered on a plain pure solid #FFFFFF white background, crisp uniform dark slate-navy ink contour outline (#24303C), smooth lively marker and watercolor fills in coral red (#E6544F), teal green (#2E9B88), golden yellow (#E8B339) and cobalt blue (#4C72C4), charming modern editorial sketchbook icon style, generous empty pure white margin all around, purely visual with zero text, zero letters, zero numbers`;
        }

        let dataUrl = '', engine = '', gemErr = '';
        const useGeminiImg = env.GEMINI_API_KEY && (env.GEMINI_IMAGE_ENABLED === '1' || b.engine === 'gemini');
        if (useGeminiImg) {
          const gRes = await veGeminiAnh(env, artPrompt, isScene ? '16:9' : '1:1');
          if (gRes.dataUrl) {
            dataUrl = gRes.dataUrl;
            engine = gRes.engine;
          } else {
            gemErr = gRes.err || '';
          }
        }
        if (!dataUrl && env.AI) {
          try {
            const res = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt: artPrompt, steps });
            if (res && res.image) {
              dataUrl = `data:image/jpeg;base64,${res.image}`;
              engine = 'flux-1-schnell';
            }
          } catch (aiErr) {
            const msg = String(aiErr && aiErr.message || aiErr);
            if (/429|quota|limit|neuron|capacity/i.test(msg)) {
              return err('Flux miễn phí trên Cloudflare đang chạm hạn mức ngày. Bạn có thể tự tải ảnh từ máy hoặc thử lại sau.', 429);
            }
            return err('AI vẽ gặp lỗi: ' + (gemErr ? `Gemini [${gemErr}] · ` : '') + msg.slice(0, 140), 502);
          }
        }
        if (!dataUrl) return err('AI chưa trả về ảnh (' + (gemErr || 'thử bấm Vẽ lại sau vài giây') + ').', 502);
        return json({ ok: true, draft: true, id, loai: isScene ? 'tranh' : 'vat', phong_cach: phongCach, engine, prompt: subj, dataUrl });
      }
      // ---------- TÌM ẢNH THẬT SẠCH BẢN QUYỀN (Pexels nếu có key + Openverse + Wikimedia Commons miễn phí) ----------
      if (p === '/api/gc/tim-anh' && req.method === 'POST') {
        const b = await req.json();
        const rawQ = String(b.q || '').trim().slice(0, 260);
        const nguCanh = String(b.ngu_canh || '').trim().slice(0, 420);
        const id = String(b.id || '').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 40);
        const isScene = b.loai === 'tranh' || /^(tranh|canh|boi_canh)_/i.test(id);
        const nguon = ['tat_ca', 'unsplash', 'pixabay', 'pexels', 'openverse', 'wikimedia'].includes(b.nguon) ? b.nguon : 'tat_ca';
        const manual = !!b.manual;
        if (!rawQ && !nguCanh && !id) return err('Nhập từ khóa hoặc chọn cảnh có lời đọc để tìm ảnh.');

        const hasViAccent = s => /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(s);
        const hasViAscii = s => /\b(nguoi|khong|chiec|canh|trong|truoc|sau|dang|nhung|mot|nhieu|duoc|nhu|voi|cho|khi|nay|thay|hoc|lam|viec|cuoc|doi|suy|nghi|tien|bac|sach|tranh|duong|ban|khuya|dem|sang|ca|phe|dien|thoai|sinh|vien|van|phong)\b/i.test(s);
        const cleanKw = s => String(s || '')
          .replace(/[“”"'`•*#]/g, ' ')
          .split(/\r?\n/).map(x => x.trim()).filter(Boolean)
          .map(x => x.replace(/^(query|keywords?|search|output)\s*:\s*/i, '').replace(/[.,;:!?]+$/g, '').trim())
          .find(x => x.length >= 2 && x.length <= 72 && !hasViAccent(x)) || '';

        let qEn = rawQ;
        const looksLongPrompt = rawQ.split(/\s+/).length > 6 || /\b(watercolor|illustration|documentary|35mm|pastel|studio\s*cutout)\b/i.test(rawQ);
        const needAiKw = (!rawQ && (nguCanh || id))
          || hasViAccent(rawQ)
          || hasViAscii(rawQ)
          || (!manual && looksLongPrompt);

        if (needAiKw && (env.GEMINI_API_KEY || env.AI)) {
          const kwPrompt = `Convert this Vietnamese/mixed video scene into ONE short, ultra-effective English stock photo search query (2 to 4 concrete words ONLY).
${rawQ ? `User input: "${rawQ}"` : ''}
${nguCanh ? `Scene narration: "${nguCanh}"` : ''}
${id ? `Scene ID: ${id.replace(/_/g, ' ')}` : ''}

Rules:
- Output ONLY 2 to 4 plain ASCII English search words for finding a real photograph (e.g. "student laptop night", "albert einstein portrait", "coffee desk notebook", "person running rain", "office meeting discussion").
- If a real person, historical figure, landmark, or book/science concept is mentioned, use their exact English name!
- NO camera jargon (no "35mm", "cinematic", "watercolor", "photo", "4k"), NO punctuation, NO quotes, NO explanation.`;
          const tr = await goiGeminiText(env, kwPrompt, t => !!cleanKw(t), 120);
          const got = cleanKw(tr.t);
          if (got) qEn = got;
        }
        if (!qEn || hasViAccent(qEn)) {
          qEn = (rawQ || id.replace(/_/g, ' ')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^a-z0-9\s]+/gi, ' ').trim();
        }
        qEn = qEn.replace(/\s{2,}/g, ' ').trim().slice(0, 70);
        if (!qEn) return err('Không tạo được từ khóa tìm ảnh, hãy gõ vài từ khóa ngắn.');

        const UA = { 'User-Agent': 'DungVideoEditorial/1.0 (https://github.com/kyvu09/dung-video)' };
        const fetchJsonTimeout = async (url, headers = {}, ms = 6500) => {
          const ac = new AbortController();
          const tm = setTimeout(() => ac.abort(), ms);
          try {
            const r = await fetch(url, { headers, signal: ac.signal });
            if (!r.ok) return { ok: false, status: r.status, data: null };
            return { ok: true, status: r.status, data: await r.json().catch(() => null) };
          } catch (e) {
            return { ok: false, status: 0, data: null };
          } finally {
            clearTimeout(tm);
          }
        };

        const pexelsOn = !!env.PEXELS_API_KEY;
        const pixabayOn = !!env.PIXABAY_API_KEY;
        const unsplashOn = !!env.UNSPLASH_ACCESS_KEY;
        const warns = [];

        const runUnsplash = async () => {
          if (!unsplashOn || (nguon !== 'tat_ca' && nguon !== 'unsplash')) return [];
          const ori = isScene ? '&orientation=landscape' : '';
          const r = await fetchJsonTimeout(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(qEn)}&per_page=8${ori}&content_filter=high`, {
            Authorization: `Client-ID ${env.UNSPLASH_ACCESS_KEY}`,
            'Accept-Version': 'v1',
          });
          if (!r.ok || !r.data) { warns.push('Unsplash tạm thời không phản hồi (' + r.status + ')'); return []; }
          return (r.data.results || []).map(u => ({
            src: 'Unsplash',
            thumb: (u.urls && (u.urls.small || u.urls.thumb)) || '',
            full: (u.urls && (u.urls.regular || u.urls.small)) || '',
            fallback: (u.urls && u.urls.small) || '',
            w: u.width || 0,
            h: u.height || 0,
            title: String(u.alt_description || u.description || qEn).slice(0, 90),
            author: String((u.user && u.user.name) || '').slice(0, 50),
            lic: 'Unsplash Free',
          })).filter(x => x.thumb && x.full);
        };

        const runPixabay = async () => {
          if (!pixabayOn || (nguon !== 'tat_ca' && nguon !== 'pixabay')) return [];
          const ori = isScene ? '&orientation=horizontal' : '';
          const r = await fetchJsonTimeout(`https://pixabay.com/api/?key=${encodeURIComponent(env.PIXABAY_API_KEY)}&q=${encodeURIComponent(qEn)}&image_type=photo&safesearch=true&per_page=8${ori}`, UA);
          if (!r.ok || !r.data) { warns.push('Pixabay tạm thời không phản hồi (' + r.status + ')'); return []; }
          return (r.data.hits || []).map(h => ({
            src: 'Pixabay',
            thumb: h.webformatURL || h.previewURL || '',
            full: h.largeImageURL || h.webformatURL || '',
            fallback: h.webformatURL || '',
            w: h.imageWidth || 0,
            h: h.imageHeight || 0,
            title: String(h.tags || qEn).slice(0, 90),
            author: String(h.user || '').slice(0, 50),
            lic: 'Pixabay Free',
          })).filter(x => x.thumb && x.full);
        };

        const runPexels = async () => {
          if (!pexelsOn || (nguon !== 'tat_ca' && nguon !== 'pexels')) return [];
          const ori = isScene ? '&orientation=landscape' : '';
          const r = await fetchJsonTimeout(`https://api.pexels.com/v1/search?query=${encodeURIComponent(qEn)}&per_page=8${ori}`, { Authorization: env.PEXELS_API_KEY });
          if (!r.ok || !r.data) { warns.push('Pexels tạm thời không phản hồi (' + r.status + ')'); return []; }
          return (r.data.photos || []).map(ph => ({
            src: 'Pexels',
            thumb: (ph.src && (ph.src.medium || ph.src.large)) || '',
            full: (ph.src && (ph.src.large2x || ph.src.large || ph.src.original)) || '',
            fallback: (ph.src && ph.src.medium) || '',
            w: ph.width || 0,
            h: ph.height || 0,
            title: String(ph.alt || qEn).slice(0, 90),
            author: String(ph.photographer || '').slice(0, 50),
            lic: 'Pexels Free',
          })).filter(x => x.thumb && x.full);
        };

        const runOpenverse = async () => {
          if (nguon !== 'tat_ca' && nguon !== 'openverse') return [];
          const r = await fetchJsonTimeout(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(qEn)}&page_size=10&mature=false`, UA);
          if (!r.ok || !r.data) {
            if (r.status === 429) warns.push('Openverse tạm giới hạn tốc độ');
            return [];
          }
          return (r.data.results || [])
            .filter(x => x && x.url && !/\.svg($|\?)/i.test(x.url) && (!x.width || x.width >= 380))
            .map(x => ({
              src: 'Openverse',
              thumb: x.thumbnail || x.url,
              full: x.url,
              fallback: x.thumbnail || '',
              w: x.width || 0,
              h: x.height || 0,
              title: String(x.title || qEn).slice(0, 90),
              author: String(x.creator || x.source || '').slice(0, 50),
              lic: 'CC-' + String(x.license || 'by').toUpperCase(),
            }))
            .slice(0, 8);
        };

        const runWiki = async () => {
          if (nguon !== 'tat_ca' && nguon !== 'wikimedia') return [];
          const queryWiki = async qs => {
            const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(qs)}&gsrlimit=10&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=960&format=json`;
            const r = await fetchJsonTimeout(url, UA);
            if (!r.ok || !r.data || !r.data.query || !r.data.query.pages) return [];
            return Object.values(r.data.query.pages)
              .map(pg => {
                const ii = (pg.imageinfo && pg.imageinfo[0]) || {};
                return {
                  src: 'Wikimedia',
                  mime: ii.mime || '',
                  thumb: ii.thumburl || ii.url || '',
                  full: ii.thumburl || ii.url || '',
                  fallback: ii.url || '',
                  w: ii.width || 0,
                  h: ii.height || 0,
                  title: String(pg.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '').replace(/_/g, ' ').slice(0, 90),
                  author: 'Wikimedia Commons',
                  lic: 'CC / Public',
                };
              })
              .filter(x => /^image\/(jpeg|png|webp)$/i.test(x.mime) && x.w >= 450 && x.thumb);
          };
          let list = await queryWiki(qEn);
          const words = qEn.split(/\s+/).filter(Boolean);
          if (!list.length && words.length > 2) {
            list = await queryWiki(words.slice(0, 2).join(' '));
          }
          return list.slice(0, 8).map(({ mime, ...rest }) => rest);
        };

        const [un, pb, px, ov, wk] = await Promise.all([runUnsplash(), runPixabay(), runPexels(), runOpenverse(), runWiki()]);
        // xen kẽ kết quả từ các nguồn để người dùng xem đa dạng ngay hàng đầu
        const items = [];
        const seen = new Set();
        const maxLen = Math.max(un.length, pb.length, px.length, ov.length, wk.length);
        for (let i = 0; i < maxLen && items.length < 20; i++) {
          for (const bucket of [un, pb, px, ov, wk]) {
            const it = bucket[i];
            if (it && !seen.has(it.full)) {
              seen.add(it.full);
              items.push(it);
            }
          }
        }
        return json({
          ok: true, query_en: qEn,
          unsplash_on: unsplashOn, pixabay_on: pixabayOn, pexels_on: pexelsOn,
          counts: { unsplash: un.length, pixabay: pb.length, pexels: px.length, openverse: ov.length, wikimedia: wk.length },
          items, warns,
        });
      }
      // ---------- PROXY TẢI ẢNH THẬT AN TOÀN (chống CORS trình duyệt + chặn SSRF nội bộ) ----------
      if (p === '/api/gc/tai-anh-mang' && req.method === 'POST') {
        const b = await req.json();
        const candidates = [b.url, b.fallback].map(u => String(u || '').trim()).filter(Boolean);
        if (!candidates.length) return err('Thiếu đường dẫn ảnh.');
        const isSafePublicHttps = raw => {
          let u;
          try { u = new URL(raw); } catch { return false; }
          if (u.protocol !== 'https:') return false;
          if (u.port && u.port !== '443') return false;
          const h = u.hostname.toLowerCase();
          if (!h || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || h.startsWith('[') || h.includes(':')) return false;
          if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return false;
          return true;
        };
        const toB64 = buf => {
          const u8 = new Uint8Array(buf);
          let bin = '';
          const CHUNK = 0x8000;
          for (let i = 0; i < u8.length; i += CHUNK) {
            bin += String.fromCharCode.apply(null, u8.subarray(i, i + CHUNK));
          }
          return btoa(bin);
        };
        let lastReason = 'không tải được ảnh từ nguồn này';
        for (const target of candidates) {
          if (!isSafePublicHttps(target)) { lastReason = 'URL không hợp lệ'; continue; }
          const ac = new AbortController();
          const tm = setTimeout(() => ac.abort(), 9000);
          try {
            const r = await fetch(target, {
              headers: { 'User-Agent': 'DungVideoEditorial/1.0 (https://github.com/kyvu09/dung-video)', Accept: 'image/webp,image/jpeg,image/png,image/*;q=0.8' },
              redirect: 'follow',
              signal: ac.signal,
            });
            clearTimeout(tm);
            if (!r.ok) { lastReason = 'nguồn trả mã ' + r.status; continue; }
            if (r.url && !isSafePublicHttps(r.url)) { lastReason = 'đích chuyển hướng không hợp lệ'; continue; }
            const ctRaw = String(r.headers.get('content-type') || '').toLowerCase();
            const mCt = ctRaw.match(/image\/(jpeg|jpg|png|webp)/);
            if (!mCt) { lastReason = 'tệp không phải ảnh JPG/PNG/WebP'; continue; }
            const buf = await r.arrayBuffer();
            if (buf.byteLength < 600 || buf.byteLength > 7_500_000) { lastReason = 'kích thước ảnh không phù hợp'; continue; }
            const mime = mCt[1] === 'jpg' ? 'image/jpeg' : `image/${mCt[1]}`;
            return json({ ok: true, dataUrl: `data:${mime};base64,${toB64(buf)}`, bytes: buf.byteLength });
          } catch (e) {
            clearTimeout(tm);
            lastReason = 'hết thời gian chờ nguồn ảnh';
          }
        }
        return err('Không lấy được ảnh này (' + lastReason + ') — hãy bấm chọn tấm khác trong danh sách.', 502);
      }
      // ---------- GEMINI AI ART DIRECTOR: Tự viết mới / biến hóa bố cục / viết bộ bài đăng SEO ----------
      if (p === '/api/gc/dao-dien' && req.method === 'POST') {
        if (!env.GEMINI_API_KEY && !env.AI) return err('Chưa bật GEMINI_API_KEY hoặc Workers AI.');
        const b = await req.json();
        const mode = b.mode === 'remix' ? 'remix' : (b.mode === 'bai_dang' ? 'bai_dang' : 'viet');
        const topic = String(b.topic || '').trim().slice(0, 260);
        const idea = String(b.idea || '').trim().slice(0, 1800);
        const oldScript = String(b.script || '').trim().slice(0, 24000);
        const len = Math.max(45, Math.min(360, Number(b.len) || 120));
        const khung = ['ngang', 'doc', 'ca_hai'].includes(b.khung) ? b.khung : 'ngang';
        const giong = String(b.giong || 'Hải Đăng').slice(0, 40);
        const nhac = String(b.nhac || 'nhe_nhang').replace(/[^a-z0-9_]/g, '').slice(0, 40) || 'nhe_nhang';
        const phude = b.phude ? 'bat' : 'tat';
        const phongCach = ['vox', 'chan_that', 'mau_nuoc'].includes(b.phong_cach) ? b.phong_cach : 'vox';
        const isRealistic = phongCach !== 'mau_nuoc';
        const scenes = Math.max(7, Math.round(len / 8));
        const words = Math.round(len * 3.1);

        const cleanGcOutput = raw => {
          const mCode = String(raw || '').match(/```[a-z]*\n([\s\S]*?)```/i);
          let out = (mCode ? mCode[1] : String(raw || '')).replace(/\r\n/g, '\n').trim();
          out = out
            .replace(/^#{1,6}\s+(?=(?:TÊN|KHUNG|GIỌNG|NHẠC|PHỤ ĐỀ|PHONG CÁCH|ẢNH|BÀI |BÌNH LUẬN GHIM|TIÊU ĐỀ))/gmi, '')
            .replace(/^\*\*\s*(TÊN|KHUNG|GIỌNG|NHẠC|PHỤ ĐỀ|PHONG CÁCH|ẢNH|LỜI|HIỆN|BÀI YOUTUBE|BÀI TIKTOK|BÀI FACEBOOK|BÌNH LUẬN GHIM|TIÊU ĐỀ)\s*:?\s*\*\*\s*:?\s*/gmi, '$1: ')
            .replace(/^(---\s*)\*\*\s*(CẢNH|CANH)\s*:?\s*\*\*\s*:?\s*/gmi, '$1CẢNH: ')
            .replace(/^ẢNH:\s*$/gmi, '')
            .replace(/^((?:ẢNH:\s*)?@[a-z0-9_]+\s*=\s*)["'`“”](.+)["'`“”]\s*$/gmi, '$1$2')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
          return out;
        };

        const postSpec = `SAU CẢNH CUỐI CÙNG, BẮT BUỘC viết thêm trọn bộ bài đăng & SEO đúng định dạng sau (KHÔNG dùng dấu ** in đậm quanh tên mục):
BÀI YOUTUBE:
TIÊU ĐỀ: <dưới 70 ký tự, gợi tò mò tự nhiên, có từ khóa tìm kiếm, không giật tít sai sự thật>
<mô tả 3–4 câu hấp dẫn chứa từ khóa chính + lời kêu gọi bình luận / đăng ký kênh>
<5–7 hashtag tiếng Việt không dấu sát chủ đề${khung === 'doc' ? ', kèm #shorts ở cuối' : ''}>

BÀI TIKTOK:
<1–2 câu mở cuốn hút + 1 câu hỏi ngắn, tổng dưới 160 ký tự, kèm 4–6 hashtag>

BÀI FACEBOOK:
<80–140 chữ: câu đầu giữ chân ngay lập tức, chia đoạn thoáng kiểu chia sẻ giá trị gần gũi, KHÔNG tiết lộ hết đoạn kết, chốt bằng 1 câu hỏi mở + 4–6 hashtag>

BÌNH LUẬN GHIM: <1 câu hỏi mở thật tự nhiên khiến người xem muốn kể trải nghiệm của họ ngay dưới video>`;

        if (mode === 'bai_dang') {
          if (oldScript.length < 25) return err('Hãy có kịch bản ở Bước 2 trước khi nhờ Gemini viết bài đăng & SEO.');
          const postPrompt = `Bạn là chuyên gia Content & YouTube/TikTok/Facebook SEO cho kênh video "Sổ tay vẽ tay" (giáo dục, tư duy, phát triển bản thân).
Hãy đọc kỹ kịch bản video bên dưới và viết trọn bộ tiêu đề, mô tả, hashtag và bình luận ghim thật cuốn hút, sát 100% nội dung kịch bản (không bịa số liệu hay chi tiết ngoài kịch bản).

${postSpec}

KỊCH BẢN VIDEO:
${oldScript.slice(0, 14000)}

TRẢ VỀ DUY NHẤT 4 MỤC TRÊN (bắt đầu ngay bằng dòng "BÀI YOUTUBE:"), KHÔNG giải thích thêm bên ngoài, KHÔNG dùng dấu ** in đậm quanh tên mục.`;
          const res = await goiGeminiText(env, postPrompt, t => /BÀI\s*(?:YOUTUBE|YT|FACEBOOK|FB|TIKTOK)/i.test(t), 2200);
          if (!res.t) return err('Gemini chưa viết được bài đăng (' + (res.loi || 'thử lại sau vài giây') + ').', 502);
          const postBlock = cleanGcOutput(res.t);
          return json({ ok: true, engine: res.engine, postBlock });
        }

        if (mode === 'viet' && topic.length < 2 && idea.length < 6) return err('Hãy nhập Chủ đề hoặc Ý tưởng ở Bước 1 trước.');
        if (mode === 'remix' && oldScript.length < 30) return err('Hãy dán kịch bản vào Bước 2 trước khi nhờ Gemini biến hóa bố cục.');

        const visualRule = isRealistic
          ? `LUẬT HÌNH ẢNH TẢ THỰC SÁT CÂU CHUYỆN — PHONG CÁCH ${phongCach === 'vox' ? 'VOX CẮT DÁN TẠP CHÍ (DÙNG ẢNH CHỤP ĐỜI THỰC)' : 'ẢNH CHỤP PHÓNG SỰ CHÂN THỰC'}:
- CÂU LỜI KỂ CHUYỆN GÌ → MÔ TẢ ĐÚNG KHUNG CẢNH ĐỜI THỰC ĐÓ (con người thật, bối cảnh thật: bàn làm việc, phòng học, quán cà phê, đường phố, căn phòng ban đêm, phòng họp, đôi tay cầm sổ/điện thoại...).
- TUYỆT ĐỐI CẤM dùng ẩn dụ trừu tượng sáo rỗng như: ngọn hải đăng giữa sóng, bánh răng bay giữa mây, bàn cờ vũ trụ, vách đá sương mù, quả cầu pha lê, cánh cổng phát sáng — TRỪ KHI câu LỜI thực sự nhắc trực tiếp đến vật đó!
- ĐƯỢC PHÉP VÀ KHUYẾN KHÍCH có CON NGƯỜI THẬT trong ảnh (ưu tiên góc sau vai, góc nghiêng, cận đôi tay, góc rộng tự nhiên để ảnh thật 100% — KHÔNG stickman!).
- Khai báo đầu bài cho MỌI mã @tranh_... (ảnh chụp toàn cảnh 16:9) và @ma_vat (ảnh chụp studio 1 vật tách nền):
  VD: ẢNH: @tranh_khuya_dien_thoai = candid documentary 35mm photo over the shoulder of a young person sitting on bed late at night scrolling a glowing smartphone, warm bedside lamp, open book beside
  VD: @ly_ca_phe_ban = crisp studio cutout photo of a ceramic coffee mug next to a yellow notepad on pure white background`
          : `LUẬT HÌNH ẢNH MÀU NƯỚC SÁNG ẤM:
- Mọi mã @tranh_... (tranh màu nước toàn cảnh) và @ma_... (đồ vật vẽ tay đơn lập) phải bám sát tình huống thực tế của câu LỜI, tránh ẩn dụ quá xa rời nội dung. Khai báo từng dòng dạng "ẢNH: @ma = mô tả tiếng Anh..." ở đầu kịch bản (KHÔNG đặt mô tả trong ngoặc kép).`;

        const minVariety = len >= 240 ? '11–14' : (len >= 150 ? '9–12' : '7–10');
        const styleSpec = `HỆ THỐNG 15 HÌNH THÁI SÁNG TẠO + 4 KIỂU BIẾN HÓA KHUNG TRANH (100% NỀN GIẤY SÁNG ẤM — TUYỆT ĐỐI KHÔNG DÙNG NỀN ĐEN / ĐẢO CỰC):
1) tranh (Tự xoay vòng 4 kiểu khung — hoặc gọi đích danh: "tranh cắt dán", "tranh chia đôi", "tranh cận cảnh", "tranh xếp chồng"! DÙNG CHO 30–40% SỐ CẢNH KỂ CHUYỆN):
   • Cắt dán washi / Chia đôi 55-45: HIỆN: @tranh_<ten_khong_dau> | <câu chữ ngắn 4–10 từ có *từ nhấn* / ==highlight==>
   • Cận cảnh + khoanh đỏ chỉ mũi tên chú thích: HIỆN: @tranh_<ten> | <Câu chính> | <Chú thích ngắn chỉ vào chi tiết>
   • Xếp chồng 2–3 ảnh Polaroid bật lần lượt theo câu nói: HIỆN: @tranh_1 : Nhãn 1 + @tranh_2 : Nhãn 2 + @tranh_3 : Nhãn 3 | <Câu chốt>
2) chương (Mở chương toàn màn hình 4 bảng màu giấy xoay vòng — dùng chia nhịp mỗi 50–70 giây ở video dài 2–5 phút):
   HIỆN: 01 | *Tên Chương* | <1 dòng phụ đề gợi tò mò>
3) báo chí (Trích đoạn bài báo / nghiên cứu dán băng dính + quét bút dạ vàng trực tiếp):
   HIỆN: <NGUỒN · NĂM> | <Tiêu đề bài báo> | <Trích đoạn đắt giá có ==cụm highlight==>
4) bảng ghim (Bảng ghim 2–4 ảnh/thẻ nối sợi chỉ đỏ động kiểu điều tra VOX):
   HIỆN: @tranh_1 : <Mảnh 1> | @tranh_2 : <Mảnh 2> | @tranh_3 : <Mảnh *chốt*>
5) trích dẫn (Chân dung nhân vật + dấu ngoặc kép lớn + câu nói đắt giá):
   HIỆN: @tranh_nhan_vat | <Câu nói lớn có *từ nhấn* và ==highlight==> | <Tên Nhân Vật · Chức danh>
6) dòng thời gian (Camera trượt ngang mượt qua 2–5 mốc lịch sử):
   HIỆN: <Mốc 1> : <Sự kiện *1*> | <Mốc 2> : <Sự kiện 2> | <Mốc 3> : <Sự kiện ==3==>
7) bộ đếm (Số chạy lớn 0 → X HOẶC thanh so sánh ngang dùng dấu ;):
   HIỆN: 100 tỷ | <Câu chính có ==highlight==> | <Phụ đề ngắn>
   (Hoặc thanh so sánh: HIỆN: Mục A : 10000 năm ; Mục B : 200 giây | <Tiêu đề so sánh *tốc độ*>)
8) lồng chữ (Chữ khổng lồ lồng vật thể thật trực tiếp giữa câu kiểu VOX motion graphic):
   HIỆN: ĐỪNG [@dien_thoai_sang] *LƯỚT MÃI* | HÃY [@cuon_so_mo] ==BẮT ĐẦU==
9) gạch sửa (Cú twist / phản biện mạnh — tự động bật Silence Drop ngắt nhạc 2 giây! Gạch xoẹt đỏ câu sai → viết sửa tay phía dưới):
   HIỆN: <Quan niệm cũ sai> | <Sự thật sắc bén có *từ nhấn* & ==highlight==>
10) đường cong (Đồ thị vẽ tay sống kiểu VOX có đường kỳ vọng nét đứt + chấm phát sáng):
    HIỆN: <thung_lung|tang|song|giam|cat_nhau> | <Trục X> -> <Trục Y> | <Điểm ngoặt> -> <Điểm *bứt phá*>
11) cân nghiêng (Cân bập bênh cơ học động nghiêng theo bên thắng):
    HIỆN: @vat_nhe : <Bên nhẹ/ảo tưởng> | @vat_nang : <Bên nặng/*thực tế*>
12) tầng ẩn (Mặt cắt mặt nước gợn sóng: 10% bề nổi trên nước / 90% tầng sâu dưới nước):
    HIỆN: @vat_noi : <Bề nổi *10%*> | <Tầng ẩn 1> ; <Tầng ẩn 2> ; <Tầng ẩn 3 ==đắt giá==>
13) hành trình (Con đường nét đứt chữ S có camera bay bám dọc 3–4 cột mốc):
    HIỆN: @vat_1 : <Chặng 1> | @vat_2 : <Chặng 2> | @vat_3 : <Chặng *đích*>
14) truyện tranh (2–4 mảnh ảnh dán băng dính washi bật nối tiếp kiểu tạp chí):
    HIỆN: @vat_1 : <Ý 1> | @vat_2 : <Ý 2> | @vat_3 : <Ý *chốt*>
15) tỉ lệ (Vòng tròn đếm số chạy sống 0% -> X%):
    HIỆN: 85% | <Câu chốt có *từ nhấn* và ==highlight==> | <Chú thích ngắn>
(Ngoài ra có thể dùng "tiêu đề" 1 lần đầu video và "đơn" tối đa 1–2 lần, KHÔNG lạm dụng!)

${visualRule}

LUẬT CHỐNG LẶP CỨNG, PHÁT ÂM SONG NGỮ & ĐỊNH DẠNG SẠCH (BẮT BUỘC TUÂN THỦ):
- TUYỆT ĐỐI KHÔNG lặp lại cùng 1 kiểu cảnh trong 3 cảnh liên tiếp!
- Cả video phải dùng ÍT NHẤT ${minVariety} kiểu hình thái KHÁC NHAU trong danh sách 15 kiểu trên (kết hợp linh hoạt 4 kiểu khung "tranh" + các hình thái phóng sự mới: "chương", "báo chí", "bảng ghim", "trích dẫn", "dòng thời gian", "bộ đếm" cùng các hình thái sổ tay).
- Phá nhịp điệu: xen kẽ 3–4 cảnh CỰC NGẮN (4–9 tiếng, ~1.5–2 giây) với các cảnh giải thích sâu 16–24 tiếng (~4–5 giây).
- Phát âm song ngữ (VieNeu 48kHz): trong LỜI giữ nguyên chính tả tiếng Anh tự nhiên (Albert Einstein, Big Bang, telomere, robot, podcast) — KHÔNG tự phiên âm sang tiếng Việt; từ viết tắt khó có thể bọc <en>U A P</en> hoặc <en>The Diary Of A C E O</en>.
- TUYỆT ĐỐI KHÔNG dùng dấu ** in đậm quanh TÊN:, KHUNG:, PHONG CÁCH:, GIỌNG:, NHẠC:, PHỤ ĐỀ:, ẢNH:, CẢNH:, LỜI:, HIỆN:, BÀI YOUTUBE:, BÀI TIKTOK:, BÀI FACEBOOK:, BÌNH LUẬN GHIM: và KHÔNG đặt mô tả ảnh trong dấu ngoặc kép.
- Chỉ bọc 1–2 từ đắt giá trong *...* (tô đỏ + phóng to + vật lý chữ) và 1 cụm ngắn trong ==...== (bút highlight vàng).`;

        const prompt = mode === 'remix'
          ? `Bạn là Đạo diễn Nghệ thuật Video Explainer hàng đầu phong cách ${isRealistic ? 'VOX Editorial / Johnny Harris (ảnh chụp đời thực cắt dán trên giấy sáng ấm)' : 'sổ tay màu nước hiện đại'} (100% sáng ấm, KHÔNG nền đen).
Nhiệm vụ: Giữ nguyên toàn bộ câu LỜI tiếng Việt hay và mạch kể của kịch bản gốc bên dưới (chỉ tách/gọn lại nếu cần tạo nhịp), ĐẬP BỎ toàn bộ các bố cục lặp đi lặp lại VÀ THAY THẾ mọi ảnh ẩn dụ trừu tượng sáo rỗng bằng mô tả ảnh đời thực sát 100% câu chuyện!

${styleSpec}

${postSpec}

KỊCH BẢN GỐC CẦN BIẾN HÓA:
${oldScript}

TRẢ VỀ DUY NHẤT TOÀN BỘ KỊCH BẢN MỚI KÈM 4 MỤC BÀI ĐĂNG Ở CUỐI (bắt đầu từ TÊN:, KHUNG:, PHONG CÁCH: ${phongCach}, GIỌNG:, NHẠC:, PHỤ ĐỀ:, danh sách ẢNH: ..., các khối --- CẢNH: / LỜI: / HIỆN:, rồi BÀI YOUTUBE / BÀI TIKTOK / BÀI FACEBOOK / BÌNH LUẬN GHIM), KHÔNG giải thích thêm bên ngoài.`
          : `Bạn là Biên kịch kiêm Đạo diễn Nghệ thuật Video Explainer hàng đầu phong cách ${isRealistic ? 'VOX Editorial / Johnny Harris (ảnh chụp đời thực cắt dán trên giấy sáng ấm)' : 'sổ tay màu nước hiện đại'} (100% sáng ấm, KHÔNG nền đen, KHÔNG stickman).
Hãy viết kịch bản video tiếng Việt cực cuốn, giàu tình huống thực tế gần gũi cho chủ đề: "${topic || 'theo dàn ý dưới đây'}"
${idea ? `Ý tưởng / Dàn ý chi tiết:\n${idea}\n` : ''}Độ dài mục tiêu: khoảng ${len} giây (~${scenes} cảnh, tổng lời đọc khoảng ${words} tiếng).

Phần đầu kịch bản BẮT BUỘC ghi đúng (KHÔNG dùng dấu ** in đậm):
TÊN: <Tiêu đề hấp dẫn, gọn>
KHUNG: ${khung}
PHONG CÁCH: ${phongCach}
GIỌNG: ${giong}
NHẠC: ${nhac}
PHỤ ĐỀ: ${phude}
(Ngay dưới đây khai báo toàn bộ dòng ẢNH: @tranh_... = ... và ẢNH: @ma_vat = ...)

${styleSpec}

${postSpec}

TRẢ VỀ DUY NHẤT TOÀN BỘ KỊCH BẢN KÈM 4 MỤC BÀI ĐĂNG Ở CUỐI (không giải thích thêm bên ngoài).`;

        const res = await goiGeminiText(env, prompt, t => /---\s*\**\s*CẢNH\s*\**\s*:/i.test(t) && /LỜI\s*\**\s*:/i.test(t) && /HIỆN\s*\**\s*:/i.test(t), 7800);
        if (!res.t) return err('Gemini Đạo diễn chưa tạo được kịch bản (' + (res.loi || 'thử lại sau vài giây') + ').', 502);
        const script = cleanGcOutput(res.t);
        return json({ ok: true, engine: res.engine, script });
      }
      if (p === '/api/gc/goi-y' && req.method === 'POST') {
        if (!env.GEMINI_API_KEY && !env.AI) return err('Chưa bật GEMINI_API_KEY hoặc Workers AI trên Cloudflare.');
        const b = await req.json();
        const loi = String(b.loi || '').trim().slice(0, 600);
        const hien = String(b.hien || '').trim().slice(0, 300);
        const kieu = String(b.kieu || 'don').trim().slice(0, 40);
        const phongCach = ['vox', 'chan_that', 'mau_nuoc'].includes(b.phong_cach) ? b.phong_cach : 'vox';
        const isRealistic = phongCach !== 'mau_nuoc';
        const forceNew = !!b.force_new;
        const ds = Array.isArray(b.ds_anh) ? b.ds_anh.map(x => String(x || '').replace(/[^a-z0-9_]/g, '')).filter(Boolean).slice(0, 120) : [];
        if (loi.length < 4) return err('Cảnh này chưa có câu LỜI để gợi ý hình.');
        const parseJsonObj = raw => {
          const m = String(raw || '').match(/\{[\s\S]*\}/);
          if (!m) return null;
          try { const o = JSON.parse(m[0]); return o && o.id && (o.mo_ta_en || o.da_co) ? o : null; } catch { return null; }
        };
        const isSceneMode = ['tranh', 'bang_ghim', 'trich_dan', 'bao_chi'].includes(kieu);
        const rule = isSceneMode
          ? (isRealistic
            ? `Đây là cảnh ẢNH ĐỜI THỰC ("tranh"): BẮT BUỘC sáng tạo 1 mã mới bắt đầu bằng "tranh_" (VD: tranh_ban_lam_viec_dem), đặt da_co=false, mo_ta_en mô tả 1 bức ảnh chụp chân thực 16–24 từ về đúng tình huống đời thực trong câu LỜI (KHÔNG ẩn dụ sáo rỗng như hải đăng/bánh răng/bàn cờ).`
            : `Đây là cảnh TRANH TOÀN CẢNH ("tranh"): BẮT BUỘC sáng tạo 1 mã tranh mới bắt đầu bằng "tranh_" (VD: tranh_hoc_tap_sang), đặt da_co=false, mo_ta_en mô tả khung cảnh màu nước sát nội dung 14–22 từ.`)
          : forceNew
            ? `BẮT BUỘC sáng tạo 1 mã vật thể/hình ảnh MỚI (không trùng kho: ${ds.join(', ')}) thật sát thực tế với câu LỜI, đặt da_co=false.`
            : `Nếu trong kho (${ds.join(', ')}) đã có mã KHỚP SÁT 100% với ý chính câu LỜI thì chọn đúng mã đó (da_co=true); nếu không thì sáng tạo 1 mã MỚI sát thực tế câu LỜI (da_co=false).`;
        const prompt = `Bạn là đạo diễn hình ảnh video giải thích phong cách ${isRealistic ? '"VOX Cắt dán & Ảnh phóng sự chân thực" (dùng ảnh chụp đời thực, KHÔNG ẩn dụ trừu tượng sáo rỗng, KHÔNG stickman, KHÔNG chữ trong ảnh)' : '"Sổ tay vẽ tay" (KHÔNG stickman, KHÔNG chữ trong hình)'}.
Câu LỜI của cảnh (${kieu}): "${loi}"
Dòng HIỆN hiện tại: "${hien}"
${rule}
Trả về DUY NHẤT 1 JSON hợp lệ (không giải thích thêm ngoài JSON):
{"da_co":false,"id":"ma_khong_dau_ngan","mo_ta_vi":"mô tả ngắn tiếng Việt 4-10 từ","mo_ta_en":"concise concrete real-world visual description in English, no text/letters","ly_do":"giải thích 1 câu ngắn vì sao khớp câu LỜI"}`;
        const { t, loi: errMsg } = await goiGeminiText(env, prompt, x => !!parseJsonObj(x), 800);
        const obj = parseJsonObj(t);
        if (!obj) return err('AI chưa gợi ý được hình phù hợp (' + (errMsg || 'thử bấm lại') + ').', 502);
        let cleanId = String(obj.id || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9_]+/g, '_').replace(/^_|_$/g, '').slice(0, 36) || 'vat_minh_hoa';
        if (isSceneMode && !/^tranh_/.test(cleanId)) cleanId = 'tranh_' + cleanId.slice(0, 30);
        const inLib = ds.includes(cleanId);
        return json({
          ok: true,
          da_co: !forceNew && !isSceneMode && inLib,
          loai: isSceneMode ? 'tranh' : 'vat',
          id: cleanId,
          mo_ta_vi: String(obj.mo_ta_vi || cleanId.replace(/_/g, ' ')).slice(0, 120),
          mo_ta_en: String(obj.mo_ta_en || obj.mo_ta_vi || cleanId.replace(/_/g, ' ')).slice(0, 220),
          ly_do: String(obj.ly_do || '').slice(0, 180),
        });
      }
      if (p === '/api/gc/ra-soat' && req.method === 'POST') {
        if (!env.GEMINI_API_KEY && !env.AI) return err('Chưa bật GEMINI_API_KEY hoặc Workers AI trên Cloudflare.');
        const b = await req.json();
        const canh = Array.isArray(b.canh) ? b.canh.slice(0, 28) : [];
        const ds = Array.isArray(b.ds_anh) ? b.ds_anh.map(x => String(x || '').replace(/[^a-z0-9_]/g, '')).filter(Boolean).slice(0, 120) : [];
        if (!canh.length) return err('Chưa có cảnh nào để rà soát.');
        const parseArr = raw => {
          const m = String(raw || '').match(/\[[\s\S]*\]/);
          if (!m) return null;
          try { const a = JSON.parse(m[0]); return Array.isArray(a) ? a : null; } catch { return null; }
        };
        const lines = canh.map(c => `#${c.idx} [${c.kieu}] LỜI: ${String(c.loi || '').slice(0, 180)} | HIỆN: ${String(c.hien || '').slice(0, 140)}`).join('\n');
        const prompt = `Bạn là biên tập hình ảnh cho video "Sổ tay vẽ tay" (chỉ dùng đồ vật vẽ tay có màu, không stickman, không chữ trong hình).
Kho đồ vật hiện có (${ds.length} mã): ${ds.join(', ')}

Hãy rà soát các cảnh dưới đây và CHỈ liệt kê những cảnh bị: (1) hình minh họa lệch nghĩa câu LỜI, hoặc (2) lặp lại cùng 1 đồ vật quá nhiều lần. Bỏ qua cảnh tiêu đề thuần chữ hoặc cảnh đã khớp đẹp rồi (tối đa 8 gợi ý đắt giá nhất).
${lines}

Trả về DUY NHẤT 1 mảng JSON (không chữ ngoài JSON), mỗi phần tử có dạng:
{"idx":2,"da_co":true,"id":"ma_do_vat","mo_ta_vi":"mô tả ngắn tiếng Việt","mo_ta_en":"concise English visual description of one isolated object, no text","ly_do":"1 câu ngắn vì sao đổi sẽ hay hơn"}
Nếu thấy mọi cảnh đã ổn hết, trả về [].`;
        const { t, loi: errMsg } = await goiGeminiText(env, prompt, x => !!parseArr(x), 1800);
        const arr = parseArr(t);
        if (!arr) return err('AI chưa rà soát được (' + (errMsg || 'thử lại sau vài giây') + ').', 502);
        const items = arr.slice(0, 10).map(o => {
          const cid = String(o && o.id || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9_]+/g, '_').replace(/^_|_$/g, '').slice(0, 36);
          return {
            idx: Number(o && o.idx) || 0,
            da_co: ds.includes(cid),
            id: cid,
            mo_ta_vi: String(o && o.mo_ta_vi || cid.replace(/_/g, ' ')).slice(0, 120),
            mo_ta_en: String(o && o.mo_ta_en || o && o.mo_ta_vi || cid.replace(/_/g, ' ')).slice(0, 180),
            ly_do: String(o && o.ly_do || '').slice(0, 180),
          };
        }).filter(x => x.idx > 0 && x.id.length >= 2);
        return json({ ok: true, items });
      }
      if (p === '/api/gc/tao' && req.method === 'POST') {
        const d = await req.json(), script = String(d.script || '');
        if (script.trim().length < 20) return err('Kịch bản quá ngắn.');
        if (script.length > 45000) return err('Kịch bản quá dài.');
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const job = JSON.stringify({
          id, script,
          khung: ['ngang', 'doc', 'ca_hai'].includes(d.khung) ? d.khung : 'ngang',
          phong_cach: ['vox', 'chan_that', 'mau_nuoc'].includes(d.phong_cach) ? d.phong_cach : 'vox',
          giong: String(d.giong || 'Hải Đăng').slice(0, 40),
          mastering: ['storytelling', 'natural', 'short_punchy', 'raw', 'none'].includes(d.mastering) ? d.mastering : 'storytelling',
          speed: Math.max(0.75, Math.min(1.35, Number(d.speed) || 1.0)),
          nhac: String(d.nhac || 'nhe_nhang').replace(/[^a-z0-9_]/g, '').slice(0, 40),
          nhac_vol: Math.max(0, Math.min(100, Number(d.nhac_vol ?? 28) || 0)),
          phude: !!d.phude,
        });
        const r = await gh(env, `/actions/workflows/${GC_WF}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { job_id: id, job } }) });
        if (!r.ok) return err('GitHub không nhận lệnh dựng (' + r.status + '): ' + (await r.text()).slice(0, 200), 502);
        return json({ ok: true, id });
      }
      gc = p.match(/^\/api\/gc\/trangthai\/([a-z0-9]+)$/);
      if (gc) return json(await status(env, gc[1], 'gc', GC_WF));
      gc = p.match(/^\/gc\/v\/([a-z0-9]+)(?:\/(tai|bia|doc|doc_tai))?$/);
      if (gc) return videoProxy(req, env, gc[1], gc[2] === 'tai' ? '1' : gc[2] || '', 'gc');
      if (p === '/api/gc/ds') return json(await dsPhim(env, new URL(req.url), 'gc-', i => ({ file_doc: i.file_doc || '', khung: i.khung || 'ngang', phude: !!i.phude })));
      if (p === '/api/gc/xoa' && req.method === 'POST') {
        const id = String((await req.json()).id || '').replace(/[^a-z0-9]/g, '');
        const rel = id && await ghJson(env, `/releases/tags/gc-${id}`);
        if (rel) {
          await gh(env, `/releases/${rel.id}`, { method: 'DELETE' });
          await gh(env, `/git/refs/tags/gc-${id}`, { method: 'DELETE' });
        }
        return json({ ok: true });
      }
      // ---------- KỂ CHUYỆN (phim người que) ----------
      if (p === '/kc/may_dien.js' || p === '/kc/mau.txt' || p === '/kc/mau_yt.txt' || p === '/kc/mau_chuyen.txt' || p === '/kc/mau_phim.txt' || p === '/kc/mau_phim_han.txt' || p === '/kc/cau_lenh_nen.txt' || p === '/kc/tay.ttf' || p === '/kc/chu.ttf' || /^\/kc\/than-(500|700|800)\.otf$/.test(p)) {
        const [f, ct, age] = { '/kc/may_dien.js': ['ke_chuyen/may_dien.js', 'text/javascript; charset=utf-8', 300], '/kc/mau.txt': ['ke_chuyen/MAU_HU_RUOC.txt', 'text/plain; charset=utf-8', 300], '/kc/mau_yt.txt': ['ke_chuyen/LANG_TAP_1.txt', 'text/plain; charset=utf-8', 300], '/kc/mau_chuyen.txt': ['ke_chuyen/PHO_TAP_1.txt', 'text/plain; charset=utf-8', 300], '/kc/mau_phim_han.txt': ['ke_chuyen/MAU_PHIM_HAN.txt', 'text/plain; charset=utf-8', 300], '/kc/mau_phim.txt': ['ke_chuyen/MAU_PHIM.txt', 'text/plain; charset=utf-8', 300], '/kc/cau_lenh_nen.txt': ['ke_chuyen/CAU_LENH_NEN.txt', 'text/plain; charset=utf-8', 300], '/kc/tay.ttf': ['engine/assets/PatrickHand-Regular.ttf', 'font/ttf', 604800], '/kc/chu.ttf': ['engine/assets/fonts/Montserrat.ttf', 'font/ttf', 604800] }[p] || ['ke_chuyen/chu/' + p.slice(4), 'font/otf', 604800];
        const r = await rawFile(env, f);
        if (!r.ok) return new Response('Không có', { status: 404 });
        return new Response(r.body, { headers: { 'content-type': ct, 'cache-control': 'private, max-age=' + age } });
      }
      // kho nền của kiểu phim: xem đã có hình nào, tải hình lên, thêm nơi mới, xóa
      if (p === '/api/kc/nen' && req.method === 'GET') {
        const ds = await ghJson(env, '/contents/ke_chuyen/nen') || [];
        const r = await rawFile(env, 'ke_chuyen/nen/_them.json');
        return json({ co: ds.filter(f => /\.jpg$/.test(f.name)).map(f => f.name.slice(0, -4)), them: r.ok ? await r.json().catch(() => []) : [] });
      }
      if (p === '/api/kc/nen' && req.method === 'POST') {
        const b = await req.json();
        const id = String(b.id || '');
        if (!/^[a-z0-9_]{2,40}$/.test(id)) return err('Mã nơi không đúng.');
        const b64 = String(b.b64 || '').replace(/^data:image\/jpeg;base64,/, '');
        if (b64.length < 2000 || b64.length > 9e6 || !/^\/9j\//.test(b64)) return err('Ảnh không đúng dạng JPG hoặc quá nặng.');
        if (b.moi) { // nơi anh tự đặt tên
          const ten = String(b.moi.ten || '').trim().slice(0, 40), tu = String(b.moi.k || '').trim().slice(0, 200), amb = String(b.moi.amb || 'phong').replace(/[^a-z]/g, '');
          if (ten.length < 3) return err('Tên nơi quá ngắn.');
          const cu = await ghJson(env, '/contents/ke_chuyen/nen/_them.json');
          const ds = cu ? JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(cu.content.replace(/\n/g, '')), c => c.charCodeAt(0)))) : [];
          const r = await gh(env, '/contents/ke_chuyen/nen/_them.json', { method: 'PUT', body: JSON.stringify({ message: `Nền: thêm nơi ${ten}`, content: b64utf8(JSON.stringify([...ds.filter(x => x.id !== id), { id, ten, k: tu, amb }], null, 1)), sha: cu && cu.sha || undefined }) });
          if (!r.ok) return err('Không lưu được tên nơi: ' + r.status, 502);
        }
        const old = await ghJson(env, `/contents/ke_chuyen/nen/${id}.jpg`);
        const r = await gh(env, `/contents/ke_chuyen/nen/${id}.jpg`, { method: 'PUT', body: JSON.stringify({ message: `Nền: ${old ? 'thay' : 'thêm'} ${id}`, content: b64, sha: old && old.sha || undefined }) });
        if (!r.ok) return err('Không lưu được ảnh: ' + r.status, 502);
        return json({ ok: true });
      }
      let k = p.match(/^\/kc\/nen\/([a-z0-9_]+\.jpg)$/);
      if (k) {
        const r = await rawFile(env, `ke_chuyen/nen/${k[1]}`);
        if (!r.ok) return new Response('Không có', { status: 404 });
        return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=600' } });
      }
      if (p === '/api/kc/tao' && req.method === 'POST') {
        const { script, nhac, nhac_vol, kenh, ghichu, bia, che, khung } = await req.json();
        if (!script || script.trim().length < 20) return err('Kịch bản quá ngắn.');
        if (script.length > 45000) return err('Kịch bản quá dài (tối đa khoảng 20 phút).');
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const job = JSON.stringify({ id, script, nhac: String(nhac || '').replace(/[^a-z0-9_]/g, '').slice(0, 50), nhac_vol: Math.max(0, Math.min(100, Number(nhac_vol ?? 50) || 0)),
          kenh: String(kenh ?? '').slice(0, 60), ghichu: String(ghichu ?? '').slice(0, 80), che: ['yt','doi','sankhau','phim'].includes(che) ? che : 'duhoc', khung: ['doc', 'ngang', 'ca_hai'].includes(khung) ? khung : 'ca_hai',
          bia: bia ? { k: Number(bia.k) || 0, d1: String(bia.d1 ?? '').slice(0, 60), d2: String(bia.d2 ?? '').slice(0, 60) } : undefined });
        const r = await gh(env, `/actions/workflows/${KC_WF}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { job_id: id, job } }) });
        if (!r.ok) return err('GitHub không nhận lệnh dựng (' + r.status + '): ' + (await r.text()).slice(0, 200), 502);
        return json({ ok: true, id });
      }
      k = p.match(/^\/api\/kc\/trangthai\/([a-z0-9]+)$/);
      if (k) return json(await status(env, k[1], 'kc', KC_WF));
      k = p.match(/^\/kc\/v\/([a-z0-9]+)(?:\/(tai|bia|ngang|ngang_tai))?$/);
      if (k) return videoProxy(req, env, k[1], k[2] === 'tai' ? '1' : k[2] || '', 'kc');
      if (p === '/api/kc/ds') return json(await dsPhim(env, new URL(req.url), 'kc-', i => ({ ngang: !!i.file_ngang, khung: i.khung || (i.file_ngang ? 'ca_hai' : 'doc'), che: i.che || 'duhoc', chuong: i.chuong || [] })));
      if (p === '/api/kc/xoa' && req.method === 'POST') {
        const id = String((await req.json()).id || '').replace(/[^a-z0-9]/g, '');
        const rel = id && await ghJson(env, `/releases/tags/kc-${id}`);
        if (rel) {
          await gh(env, `/releases/${rel.id}`, { method: 'DELETE' });
          await gh(env, `/git/refs/tags/kc-${id}`, { method: 'DELETE' });
        }
        return json({ ok: true });
      }
      if (p === '/api/kho') return json({ ...(await khoData(env)), ai: !!env.CLAUDE_KEY, link: !!env.SUPADATA_KEY });
      let m = p.match(/^\/img\/a\/truong\/([a-z0-9_]+)\/([a-z0-9_]+\.(jpe?g|png|webp))$/i);
      if (m) {
        const r = await rawFile(env, `engine/assets/truong/${m[1]}/${m[2]}`);
        if (!r.ok) return new Response('Không có ảnh', { status: 404 });
        return new Response(r.body, { headers: { 'content-type': m[3].toLowerCase() === 'png' ? 'image/png' : 'image/jpeg', 'cache-control': 'private, max-age=604800' } });
      }
      m = p.match(/^\/api\/truong\/([a-z0-9_]+)$/);
      if (m && req.method === 'GET') {
        const r = await rawFile(env, `truong_data/${m[1]}.json`);
        return json(r.ok ? await r.json() : {});
      }
      if (p === '/api/truong-anh' && req.method === 'POST') {
        const { school, name, b64 } = await req.json();
        const sid = String(school || '').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 40);
        const nm = String(name || '').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 40);
        if (!sid || !nm || !b64) return err('Thiếu trường, tên ảnh hoặc ảnh.');
        const path = `engine/assets/truong/${sid}/${nm}.jpg`;
        const old = await ghJson(env, `/contents/${path}`);
        const r = await gh(env, `/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message: `Ảnh trường ${sid}: ${nm}`, content: b64, sha: old && old.sha }) });
        if (!r.ok) return err('Không lưu được ảnh: ' + r.status, 500);
        KHO_MEMO = null;
        return json({ ok: true, file: `${nm}.jpg` });
      }
      // ---------- nhạc nền: danh sách, nghe thử, tải nhạc của mình lên ----------
      if (p === '/api/nhac' && req.method === 'GET') {
        const [dir, ds] = await Promise.all([ghJson(env, '/contents/engine/assets/nhac'), rawFile(env, 'engine/assets/nhac/_danh_sach.json')]);
        const meta = ds.ok ? await ds.json().catch(() => ({})) : {};
        const files = (dir || []).map(f => f.name).filter(n => /\.(m4a|mp3|aac|wav|ogg)$/i.test(n));
        const list = files.map(f => { const k = f.replace(/\.[^.]+$/, ''); const m = meta[k] || {}; return { key: k, file: f, ten: m.ten || k.replace(/_/g, ' '), mo_ta: m.mo_ta || 'Nhạc tải lên', tu_soan: !!m.tu_soan }; })
          .sort((a, b) => (b.tu_soan - a.tu_soan) || (a.key === 'nhe_nhang' ? -1 : 0));
        return json({ list });
      }
      m = p.match(/^\/a\/nhac\/([a-z0-9_]+\.(m4a|mp3|aac|wav|ogg))$/i);
      if (m) {
        const r = await rawFile(env, `engine/assets/nhac/${m[1]}`);
        if (!r.ok) return new Response('Không có', { status: 404 });
        const ct = { m4a: 'audio/mp4', mp3: 'audio/mpeg', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg' }[m[2].toLowerCase()];
        return new Response(r.body, { headers: { 'content-type': ct, 'cache-control': 'private, max-age=86400' } });
      }
      if (p === '/api/nhac' && req.method === 'POST') {
        const b = await req.json();
        const ext = String(b.ext || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!['m4a', 'mp3', 'aac', 'wav', 'ogg'].includes(ext)) return err('Chỉ nhận file nhạc mp3, m4a, aac, wav, ogg.');
        const ten = String(b.ten || '').trim().slice(0, 50);
        const key = 'tl_' + ten.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
        if (key === 'tl_') return err('Đặt tên cho bài nhạc.');
        if (!b.b64 || b.b64.length > 20e6) return err('File trống hoặc quá lớn (tối đa khoảng 14 MB).');
        let r = await gh(env, `/contents/engine/assets/nhac/${key}.${ext}`, { method: 'PUT', body: JSON.stringify({ message: `Nhạc nền: thêm ${ten}`, content: b.b64 }) });
        if (!r.ok) return err('Không lưu được nhạc: ' + r.status, 500);
        const cur = await ghJson(env, '/contents/engine/assets/nhac/_danh_sach.json');
        const meta = cur ? JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(cur.content.replace(/\n/g, '')), c => c.charCodeAt(0)))) : {};
        meta[key] = { ten, mo_ta: String(b.nguon || 'Nhạc tải lên').slice(0, 120) };
        await gh(env, '/contents/engine/assets/nhac/_danh_sach.json', { method: 'PUT', body: JSON.stringify({ message: `Nhạc nền: ghi tên ${ten}`, content: b64utf8(JSON.stringify(meta, null, 1)), sha: cur && cur.sha }) });
        return json({ ok: true, key });
      }
      // ---------- kho hình: thêm ảnh (1 hình hoặc lưới 2x2), xoá ảnh, xem ảnh đang xử lý ----------
      if (p === '/api/kho-them' && req.method === 'POST') {
        const b = await req.json();
        const ext = String(b.ext || 'png').toLowerCase().replace(/[^a-z]/g, '');
        if (!['png', 'jpg', 'jpeg', 'webp'].includes(ext)) return err('Chỉ nhận ảnh png, jpg, webp.');
        const names = (Array.isArray(b.names) ? b.names : []).map(x => String(x || '').trim().slice(0, 60));
        if (!b.b64) return err('Chưa có ảnh.');
        if (b.b64.length > 14e6) return err('Ảnh quá lớn (tối đa khoảng 10 MB).');
        if (!names.some(x => x && x !== '-')) return err('Hãy đặt tên cho hình (VD: phỏng vấn visa).');
        const tu_khoa = (Array.isArray(b.tu_khoa) ? b.tu_khoa : []).map(a => (Array.isArray(a) ? a : String(a || '').split(',')).map(x => String(x).trim()).filter(Boolean).slice(0, 8));
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const meta = { names, grid: !!b.grid, tu_khoa };
        // ghi file mô tả trước, ảnh sau (ảnh lên mới chạy xử lý)
        let r = await gh(env, `/contents/engine/assets/kho_moi/${id}.json`, { method: 'PUT', body: JSON.stringify({ message: `Kho: mô tả ${id}`, content: b64utf8(JSON.stringify(meta)) }) });
        if (!r.ok) return err('Không lưu được: ' + r.status, 500);
        r = await gh(env, `/contents/engine/assets/kho_moi/${id}.${ext}`, { method: 'PUT', body: JSON.stringify({ message: `Kho: thêm ${names.filter(x => x && x !== '-').join(', ')}`, content: b.b64 }) });
        if (!r.ok) return err('Không lưu được ảnh: ' + r.status, 500);
        KHO_MEMO = null;
        return json({ ok: true, id });
      }
      // ---------- ô chưa có hình hợp: AI chọn trong kho hoặc chọn đồ vật để trang tự ghép; hình ghép lưu thẳng vào kho ----------
      if (p === '/api/kho-chon' && req.method === 'POST') {
        const lenh = String((await req.json()).lenh || '');
        if (lenh.length < 200 || lenh.length > 40000) return err('Câu lệnh chọn hình không hợp lệ.');
        if (!env.AI) return err('Chưa bật máy tự chọn hình.', 503);
        const { t, loi } = await goiAI(env, lenh, x => /^\W*Ô\s*\d+\s*[:=]/imu.test(x));
        return t ? json({ ok: true, chon: t }) : err('Máy chọn hình đang bận hoặc hết lượt miễn phí hôm nay (' + loi + ').', 503);
      }
      if (p === '/api/kho-ve' && req.method === 'POST') {
        const b = await req.json(), nm = String(b.name || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 60), im = String(b.b64 || '');
        if (!/^ve_[a-z0-9]/.test(nm) || !im.startsWith('iVBOR')) return err('Hình không hợp lệ.');
        if (im.length > 4e6) return err('Hình quá lớn.');
        const path = `/contents/engine/assets/kho/${nm}.png`, old = await ghJson(env, path);
        if (!old) {
          const r = await gh(env, path, { method: 'PUT', body: JSON.stringify({ message: `Kho: máy vẽ ${nm}`, content: im }) });
          if (!r.ok) return err('Không lưu được hình: ' + r.status, 500);
          for (let k = 0; k < 3; k++) {          // hai người cùng ghi thì đọc lại rồi ghi tiếp
            const mj = await ghJson(env, '/contents/engine/assets/kho/_tu_khoa.json'); if (!mj) break;
            const meta = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(mj.content.replace(/\n/g, '')), c => c.charCodeAt(0))));
            meta[nm] = { ten: String(b.ten || nm).slice(0, 80), tu_khoa: (Array.isArray(b.tu_khoa) ? b.tu_khoa : []).map(x => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, 8), may_ve: 1 };
            if ((await gh(env, '/contents/engine/assets/kho/_tu_khoa.json', { method: 'PUT', body: JSON.stringify({ message: `Kho: từ khoá ${nm}`, content: b64utf8(JSON.stringify(meta, null, 1)), sha: mj.sha }) })).ok) break;
          }
        }
        KHO_MEMO = null;
        return json({ ok: true, name: nm });
      }
      if (p === '/api/kho-cho') {
        const list = await ghJson(env, '/contents/engine/assets/kho_moi') || [];
        return json({ n: list.filter(f => /\.(png|jpe?g|webp)$/i.test(f.name)).length });
      }
      if (p === '/api/kho-xoa' && req.method === 'POST') {
        const { name } = await req.json();
        const nm = String(name || '').replace(/[^a-z0-9_]/g, '');
        const cur = await ghJson(env, `/contents/engine/assets/kho/${nm}.png`);
        if (!cur) return err('Không thấy hình này.', 404);
        await gh(env, `/contents/engine/assets/kho/${nm}.png`, { method: 'DELETE', body: JSON.stringify({ message: `Kho: xoá ${nm}`, sha: cur.sha }) });
        const mj = await ghJson(env, '/contents/engine/assets/kho/_tu_khoa.json');
        if (mj) {
          const meta = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(mj.content.replace(/\n/g, '')), c => c.charCodeAt(0))));
          if (meta[nm]) {
            delete meta[nm];
            await gh(env, '/contents/engine/assets/kho/_tu_khoa.json', { method: 'PUT', body: JSON.stringify({ message: `Kho: xoá từ khoá ${nm}`, content: b64utf8(JSON.stringify(meta, null, 1)), sha: mj.sha }) });
          }
        }
        KHO_MEMO = null;
        return json({ ok: true });
      }
      m = p.match(/^\/img\/kho\/([a-z0-9_]+)\.png$/);
      if (m) {
        const r = await rawFile(env, `engine/assets/kho/${m[1]}.png`);
        if (!r.ok) return new Response('Không có hình', { status: 404 });
        return new Response(r.body, { headers: { 'content-type': 'image/png', 'cache-control': 'private, max-age=604800' } });
      }
      if (p === '/api/giong' && req.method === 'GET') {
        const [rels, dir] = await Promise.all([ghJson(env, '/releases?per_page=100'), ghJson(env, '/contents/engine/assets/giong')]);
        let voices = [];
        for (const r of rels || []) {
          let info = {}; try { info = JSON.parse(r.body || '{}'); } catch (e) { /* bỏ qua */ }
          if (Array.isArray(info.voices) && info.voices.length) { voices = info.voices; break; }
        }
        const clones = (dir || []).map(f => f.name).filter(n => /\.(wav|mp3|m4a|aac|ogg|webm|mp4)$/i.test(n));
        return json({ voices, clones });
      }
      if (p === '/api/giong' && req.method === 'POST') {
        const { name, b64, ext } = await req.json();
        const safe = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
          .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
        const e = String(ext || 'm4a').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!safe || !b64) return err('Thiếu tên hoặc file ghi âm.');
        if (b64.length > 6_000_000) return err('File quá lớn, hãy ghi âm 10–15 giây thôi.');
        const path = `engine/assets/giong/${safe}.${e}`;
        const old = await ghJson(env, `/contents/${path}`);
        const r = await gh(env, `/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message: 'Giọng mẫu: ' + safe, content: b64, sha: old && old.sha }) });
        if (!r.ok) return err('Không lưu được giọng: ' + r.status, 500);
        return json({ ok: true, file: `${safe}.${e}` });
      }
      if (p === '/api/viet' && req.method === 'POST') {
        if (!env.CLAUDE_KEY) return err('Chưa có khoá Claude API (CLAUDE_KEY). Tạm thời anh nhắn chủ đề cho Claude trong khung chat, hoặc dùng nút "Chép câu lệnh" với ChatGPT/Gemini.', 400);
        const { system, user } = await req.json();
        if (!system || !user) return err('Thiếu nội dung.');
        const kho = await khoData(env);
        const list = kho.names.map(n => `${n}: ${(kho.meta[n] && kho.meta[n].ten) || n.replace(/_/g, ' ')}`).join('\n');
        const sys = system + `\n\nKHO HÌNH (chọn hình hợp nhất cho mỗi Ô, ghi "@tên_hình" ở cuối dòng chữ to | chữ nhỏ; không lặp hình; Ô cuối dùng @logo):\n` + list +
          '\n\nTrả kịch bản (kể cả phần KIỂM TRA) trong MỘT khối ``` duy nhất.';
        return json(await claudeWrite(env, sys, user));
      }
      if (p === '/api/nghethu' && req.method === 'GET') {
        const rel = await ghJson(env, '/releases/tags/giong-mau');
        if (!rel) {
          const runs = await ghJson(env, '/actions/workflows/nghe-thu.yml/runs?per_page=1');
          const run = runs && runs.workflow_runs && runs.workflow_runs[0];
          return json({ items: [], running: !!(run && run.status !== 'completed'), at: null });
        }
        const meta = (rel.assets || []).find(a => a.name === 'giong.json');
        let list = [];
        if (meta) {
          const r = await gh(env, `/releases/assets/${meta.id}`, { headers: { accept: 'application/octet-stream' } });
          try { list = await r.json(); } catch (e) { list = []; }
        }
        const ids = Object.fromEntries((rel.assets || []).map(a => [a.name, a.id]));
        const runs = await ghJson(env, '/actions/workflows/nghe-thu.yml/runs?per_page=1');
        const run = runs && runs.workflow_runs && runs.workflow_runs[0];
        return json({ items: list.filter(x => ids[x.file]).map(x => ({ label: x.label, id: ids[x.file] })), at: rel.created_at,
          running: !!(run && run.status !== 'completed') });
      }
      if (p === '/api/nghethu' && req.method === 'POST') {
        const r = await gh(env, '/actions/workflows/nghe-thu.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main' }) });
        if (!r.ok) return err('GitHub không nhận lệnh (' + r.status + ')', 502);
        return json({ ok: true });
      }
      m = p.match(/^\/a\/giong\/(\d+)$/);
      if (m) {
        const r = await gh(env, `/releases/assets/${m[1]}`, { headers: { accept: 'application/octet-stream' }, redirect: 'manual' });
        const loc = r.headers.get('location');
        const range = req.headers.get('range');
        const src = loc ? await fetch(loc, { headers: range ? { range } : {} }) : r;
        const h = new Headers({ 'content-type': 'audio/mp4', 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=86400' });
        for (const k of ['content-length', 'content-range']) { const v = src.headers.get(k); if (v) h.set(k, v); }
        return new Response(src.body, { status: src.status === 206 ? 206 : 200, headers: h });
      }
      if (p === '/api/chep-loi' && req.method === 'POST') {
        const { url } = await req.json();
        const link = String(url || '').trim();
        if (!/^https?:\/\/([a-z0-9-]+\.)*(tiktok\.com|facebook\.com|fb\.watch|youtube\.com|youtu\.be|instagram\.com)\//i.test(link))
          return err('Hãy dán link video TikTok, Facebook, YouTube hoặc Instagram.');
        if (!env.SUPADATA_KEY) return err('Chưa gắn khoá lấy lời video (SUPADATA_KEY). Tạm thời anh tự dán lời video vào ô bên dưới (hoặc nhờ Claude trong chat chép lời từ file video).');
        try { return json(await getTranscript(env, link)); } catch (e) { return err(String(e.message || e), 502); }
      }
      m = p.match(/^\/api\/chep-loi\/([A-Za-z0-9_-]{4,80})$/);
      if (m) {
        if (!env.SUPADATA_KEY) return err('Chưa gắn khoá lấy lời video.');
        try { return json(await hoiTranscript(env, m[1])); } catch (e) { return err(String(e.message || e), 422); }
      }
      if (p === '/api/mau-truong') {
        const r = await rawFile(env, 'KICH_BAN_TRUONG_MAU.txt');
        return new Response(r.ok ? await r.text() : '', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
      }
      if (p === '/api/phatam' && req.method === 'GET') return json((await phatAm(env)).map);
      if (p === '/api/phatam' && req.method === 'POST') {
        const body = await req.json();
        const { map, sha } = await phatAm(env);
        for (const [k, v] of Object.entries(body.add || {})) {
          const kk = String(k).trim(), vv = String(v).trim();
          if (kk && vv) map[kk] = vv;
        }
        for (const k of body.remove || []) delete map[k];
        const r = await gh(env, '/contents/engine/phat_am.json', {
          method: 'PUT',
          body: JSON.stringify({ message: 'Từ điển phát âm: cập nhật', content: b64utf8(JSON.stringify(map, null, 2) + '\n'), sha }),
        });
        if (!r.ok) return err('Không lưu được từ điển: ' + r.status, 500);
        return json({ ok: true, map });
      }
      if (p === '/api/tao' && req.method === 'POST') {
        const { script, voice, phone, cta, nhac, nhac_vol, mau } = await req.json();
        if (!script || script.trim().length < 20) return err('Kịch bản quá ngắn.');
        if (script.length > 60000) return err('Kịch bản quá dài (tối đa khoảng 15 phút).');
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const job = JSON.stringify({ id, script, voice: voice || 'auto:nam', phone: String(phone || '').slice(0, 60), cta: cta !== false,
          nhac: String(nhac ?? 'nhe_nhang').replace(/[^a-z0-9_]/g, '').slice(0, 50) || 'tat', nhac_vol: Math.max(0, Math.min(100, Number(nhac_vol ?? 50) || 0)),
          mau: mau === 'het' ? 'het' : 'it' });
        const r = await gh(env, `/actions/workflows/${WF}/dispatches`, {
          method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { job_id: id, job } }),
        });
        if (!r.ok) return err('GitHub không nhận lệnh dựng (' + r.status + '): ' + (await r.text()).slice(0, 200), 502);
        return json({ ok: true, id });
      }
      m = p.match(/^\/api\/trangthai\/([a-z0-9]+)$/);
      if (m) return json(await status(env, m[1]));
      m = p.match(/^\/v\/([a-z0-9]+)(?:\/(tai|bia))?$/);
      if (m) return videoProxy(req, env, m[1], m[2] === 'tai' ? '1' : (m[2] === 'bia' ? 'bia' : ''));
      if (p === '/api/ds') return json(await dsPhim(env, new URL(req.url), 'job-', i => ({})));
      if (p === '/api/xoa' && req.method === 'POST') {
        const { id } = await req.json();
        const rel = await ghJson(env, `/releases/tags/job-${id}`);
        if (rel) {
          await gh(env, `/releases/${rel.id}`, { method: 'DELETE' });
          await gh(env, `/git/refs/tags/job-${id}`, { method: 'DELETE' });
        }
        return json({ ok: true });
      }
      return err('Không tìm thấy', 404);
    } catch (e) {
      return err('Lỗi máy chủ: ' + (e && e.message || e), 500);
    }
  },
};
