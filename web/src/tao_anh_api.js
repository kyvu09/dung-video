// Tạo ảnh bằng Gemini API chính thức. Khóa chỉ được đọc ở Worker.
export async function taoAnhGemini(env, input, fetcher = fetch) {
  const prompt = String(input?.prompt || '').trim();
  const aspect = input?.aspect || '16:9';
  if (!prompt || prompt.length > 4000) return { error: 'Nhập mô tả từ 1 đến 4.000 ký tự.', status: 400 };
  if (!['16:9', '9:16', '1:1', '4:3', '3:4'].includes(aspect)) return { error: 'Tỷ lệ ảnh không hợp lệ.', status: 400 };
  if (!env.GEMINI_API_KEY) return { error: 'Chưa cấu hình GEMINI_API_KEY trên Cloudflare Worker.', status: 503 };
  const parts = [{ type: 'text', text: prompt }];
  if (input.reference) {
    const { mimeType, data } = input.reference;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(mimeType) || typeof data !== 'string' ||
        data.length > 5600000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
      return { error: 'Ảnh mẫu phải là PNG, JPG hoặc WebP, tối đa 4 MB.', status: 400 };
    }
    parts.push({ type: 'image', mime_type: mimeType, data });
  }
  let response;
  try {
    response = await fetcher('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY, 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({ model: 'gemini-3.1-flash-image', input: parts,
        response_format: { type: 'image', mime_type: 'image/png', aspect_ratio: aspect } }),
    });
  } catch {
    return { error: 'Không kết nối được Gemini. Hãy thử lại sau.', status: 502 };
  }
  if (!response.ok) {
    if (response.status === 429) return { error: 'Gemini đã giới hạn lượt gọi. Hãy thử lại sau.', status: 429 };
    return { error: `Gemini trả lỗi ${response.status}. Kiểm tra khóa, hạn mức và quyền dùng mô hình.`, status: 502 };
  }
  const result = await response.json().catch(() => null);
  const image = (result?.steps || []).filter(s => s.type === 'model_output')
    .flatMap(s => s.content || []).find(c => c.type === 'image' && c.data && ['image/png', 'image/jpeg', 'image/webp'].includes(c.mime_type));
  if (!image) return { error: 'Gemini không trả ảnh. Hãy thử mô tả khác.', status: 502 };
  return { image: { mimeType: image.mime_type, data: image.data } };
}
