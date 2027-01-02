import test from 'node:test';
import assert from 'node:assert/strict';
import { taoAnhGemini } from '../src/tao_anh_api.js';

test('kiểm tra mô tả, tỷ lệ và cấu hình', async () => {
  assert.equal((await taoAnhGemini({}, { prompt: '' })).status, 400);
  assert.equal((await taoAnhGemini({}, { prompt: 'Cảnh phố', aspect: 'bad' })).status, 400);
  assert.equal((await taoAnhGemini({}, { prompt: 'Cảnh phố' })).status, 503);
});

test('gửi mô tả và ảnh mẫu, đọc ảnh từ model_output', async () => {
  const fetcher = async (url, options) => {
    assert.match(url, /generativelanguage\.googleapis\.com\/v1beta\/interactions$/);
    assert.equal(options.headers['x-goog-api-key'], 'test-key');
    const body = JSON.parse(options.body);
    assert.equal(body.response_format.aspect_ratio, '9:16');
    assert.deepEqual(body.input, [
      { type: 'text', text: 'Cảnh phố' },
      { type: 'image', mime_type: 'image/png', data: 'YWJj' },
    ]);
    return Response.json({ steps: [{ type: 'model_output', content: [
      { type: 'image', mime_type: 'image/png', data: 'ZGVm' },
    ] }] });
  };
  const result = await taoAnhGemini({ GEMINI_API_KEY: 'test-key' }, {
    prompt: ' Cảnh phố ', aspect: '9:16', reference: { mimeType: 'image/png', data: 'YWJj' },
  }, fetcher);
  assert.deepEqual(result.image, { mimeType: 'image/png', data: 'ZGVm' });
});

test('từ chối ảnh mẫu sai và xử lý lỗi dịch vụ', async () => {
  const env = { GEMINI_API_KEY: 'test-key' };
  assert.equal((await taoAnhGemini(env, { prompt: 'Cảnh', reference: { mimeType: 'text/plain', data: 'YWJj' } })).status, 400);
  assert.equal((await taoAnhGemini(env, { prompt: 'Cảnh' }, async () => new Response('', { status: 429 }))).status, 429);
  assert.equal((await taoAnhGemini(env, { prompt: 'Cảnh' }, async () => { throw Error(); })).status, 502);
  assert.equal((await taoAnhGemini(env, { prompt: 'Cảnh' }, async () => Response.json({ steps: [] }))).status, 502);
});
