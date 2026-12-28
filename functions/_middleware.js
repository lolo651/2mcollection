/* النسخة التجريبية مغلقة بكلمة مرور حتى الإطلاق. تُفتح للجميع فقط عند ضبط SITE_OPEN=yes ثم إعادة النشر.
   إذا لم تُضبط TRIAL_PASSWORD تبقى مغلقة تمامًا. يعمل على Cloudflare Pages فقط. */
export const onRequest = async ({ request, env, next }) => {
  if (env.SITE_OPEN === 'yes') return next();
  const headers = { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' };
  if (!env.TRIAL_PASSWORD) return new Response('الموقع غير متاح حاليًا.', { status: 503, headers });
  let given = '';
  try { given = new TextDecoder().decode(Uint8Array.from(atob((request.headers.get('Authorization') || '').replace(/^Basic /i, '')), (c) => c.charCodeAt(0))); } catch { /* ترويسة غير صالحة */ }
  if (given.slice(given.indexOf(':') + 1) !== env.TRIAL_PASSWORD) return new Response('نسخة تجريبية مغلقة.', { status: 401, headers: { ...headers, 'WWW-Authenticate': 'Basic realm="2M COLLECTION trial", charset="UTF-8"' } });
  const page = await next(), res = new Response(page.body, page);
  res.headers.set('X-Robots-Tag', 'noindex, nofollow'); res.headers.set('Cache-Control', 'private, no-cache');
  return res;
};
