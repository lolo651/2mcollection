/* منتج أُضيف بعد آخر نشر: تفتح صفحته مباشرة بعنوان ووصف وصورة صحيحة لجوجل ومعاينات واتساب وفيسبوك.
   المنتجات المنشورة من قبل تأتي من صفحاتها الجاهزة دون أي استعلام. يعمل على Cloudflare Pages فقط. */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const productPage = (lang) => async ({ request, env, params }) => {
  const res = await env.ASSETS.fetch(request);
  if (res.status !== 404 || !['GET', 'HEAD'].includes(request.method)) return res;
  const slug = [].concat(params.slug || [])[0];
  if (!slug) return res;
  try {
    const { origin } = new URL(request.url);
    const cfg = JSON.parse((await (await env.ASSETS.fetch(origin + '/config.js')).text()).replace(/^[^{]*|;\s*$/g, ''));
    const r = await fetch(`${cfg.supabaseUrl}/rest/v1/products?select=name_ar,name_en,desc_ar,desc_en,media:product_media(kind,url,sort)&visible=eq.true&slug=eq.${encodeURIComponent(slug)}`, { headers: { apikey: cfg.supabaseKey } });
    const p = r.ok && (await r.json())[0];
    if (!p) return res;
    const name = (lang === 'en' && p.name_en) || p.name_ar, desc = ((lang === 'en' && p.desc_en) || p.desc_ar || name).replace(/\s+/g, ' ').slice(0, 160);
    const img = p.media.filter((m) => m.kind === 'image').sort((a, b) => a.sort - b.sort)[0]?.url;
    const url = `${cfg.siteUrl.replace(/\/*$/, '/')}${lang === 'en' ? 'en/' : ''}p/${encodeURIComponent(slug)}/`;
    const head = `<title>${esc(name)} | 2M COLLECTION</title>\n<meta name="description" content="${esc(desc)}">\n<link rel="canonical" href="${esc(url)}">\n<meta property="og:title" content="${esc(name)}">\n<meta property="og:description" content="${esc(desc)}">\n<meta property="og:url" content="${esc(url)}">\n<meta property="og:type" content="product">${img ? `\n<meta property="og:image" content="${esc(img)}">` : ''}`;
    let html = (await res.text()).replace(/<!--seo-->[\s\S]*<!--\/seo-->/, () => head);
    if (lang === 'en') html = html.replace('<html lang="ar" dir="rtl">', '<html lang="en" dir="ltr">');
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' } });
  } catch { return env.ASSETS.fetch(request); }
};
