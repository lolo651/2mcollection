/* اتصال خفيف بواجهة Supabase العامة بدون مكتبات */
const cfg = window.STORE_CONFIG;
export const BASE = new URL(document.baseURI).pathname;
const headers = { apikey: cfg.supabaseKey, ...(cfg.supabaseKey.startsWith('eyJ') ? { Authorization: 'Bearer ' + cfg.supabaseKey } : {}) };

export class ApiError extends Error {}

export async function select(path) {
  const r = await fetch(`${cfg.supabaseUrl}/rest/v1/${path}`, { headers });
  if (!r.ok) throw new ApiError('load_error');
  return r.json();
}
export async function selectAll(path) {
  const size = 1000, out = [];
  for (let from = 0; ; from += size) {
    const page = await select(`${path}&limit=${size}&offset=${from}`);
    out.push(...page);
    if (page.length < size) return out;
  }
}
export async function rpc(name, body) {
  const r = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/${name}`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(j?.message || 'generic');
  return j;
}
export async function uploadReceipt(path, blob) {
  const r = await fetch(`${cfg.supabaseUrl}/storage/v1/object/receipts/${path}`, { method: 'POST', headers: { ...headers, 'Content-Type': blob.type, 'x-upsert': 'false' }, body: blob });
  if (!r.ok) throw new ApiError('receipt_not_allowed');
}
/* تصغير الصورة في المتصفح قبل الرفع */
export async function shrinkImage(file, max, type = 'image/webp', quality = 0.84) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  let blob = await new Promise((ok) => c.toBlob(ok, type, quality));
  if (!blob || blob.type !== type) blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', quality));
  if (!blob) throw new ApiError('receipt_type');
  return blob;
}
