/* يجهز مجلد dist للنشر: نسخة ثابتة من كل صفحة منتج وقسم لمحركات البحث ومعاينات واتساب وفيسبوك، مع sitemap.xml وrobots.txt.
   التشغيل: node scripts/build.mjs   (اختياري: SITE_URL=https://example.com/ ) */
import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'dist');
const box = { window: {} }; vm.runInNewContext(await readFile(join(root, 'config.js'), 'utf8'), box);
const cfg = box.window.STORE_CONFIG;
for (const [k, e] of [['siteUrl', 'SITE_URL'], ['supabaseUrl', 'SUPABASE_URL'], ['supabaseKey', 'SUPABASE_PUBLISHABLE_KEY']]) if (process.env[e]) cfg[k] = process.env[e];
if (/^sb_secret_/.test(cfg.supabaseKey) || (cfg.supabaseKey.startsWith('eyJ') && JSON.parse(Buffer.from(cfg.supabaseKey.split('.')[1], 'base64url')).role !== 'anon')) throw new Error('config.js يحتوي على مفتاح سري. استخدم مفتاح publishable فقط.');
const site = cfg.siteUrl.replace(/\/*$/, '/'), base = new URL(site).pathname;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const headers = { apikey: cfg.supabaseKey, ...(cfg.supabaseKey.startsWith('eyJ') ? { Authorization: 'Bearer ' + cfg.supabaseKey } : {}) };
async function get(path) {
  if (!cfg.supabaseUrl) return [];
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${cfg.supabaseUrl}/rest/v1/${path}&limit=1000&offset=${from}`, { headers });
    if (!r.ok) throw new Error(`${path.split('?')[0]}: ${r.status}`);
    const page = await r.json(); rows.push(...page); if (page.length < 1000) return rows;
  }
}
const [settings, cats, prods, pages, cols] = await Promise.all([
  get('settings?select=*&order=key'), get('categories?select=*&visible=eq.true&order=sort,id'),
  get('products?select=*,variants:product_variants(stock),media:product_media(kind,url,sort)&visible=eq.true&order=created_at.desc,id'),
  get('pages?select=*&visible=eq.true&order=sort,slug'), get('collections?select=*,items:collection_products(product_id,sort)&visible=eq.true&order=sort,id')
]);
const S = Object.fromEntries(settings.map((r) => [r.key, r.value])), catBy = new Map(cats.map((c) => [c.id, c]));
const products = prods.filter((p) => { const c = catBy.get(p.category_id); return c && (!c.parent_id || catBy.has(c.parent_id)); });
const L = (o, f, l) => (l === 'en' ? o?.[f + '_en'] || o?.[f + '_ar'] : o?.[f + '_ar']) || '';
const now = Date.now(), price = (p) => p.sale_price != null && (!p.sale_starts || Date.parse(p.sale_starts) <= now) && (!p.sale_ends || Date.parse(p.sale_ends) > now) ? p.sale_price : p.retail_price;
const imgs = (p) => p.media.filter((m) => m.kind === 'image').sort((a, b) => a.sort - b.sort).map((m) => m.url);
const brand = (l) => L(S.brand, 'name', l) || '2M COLLECTION';
const url = (l, p) => site + (l === 'en' ? 'en/' : '') + p + (p ? '/' : '');
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const list = (l, ps) => `<ul>${ps.map((p) => `<li><a href="${url(l, 'p/' + p.slug)}">${esc(L(p, 'name', l))}</a> ${price(p)} ${l === 'en' ? 'EGP' : 'ج.م'}</li>`).join('')}</ul>`;
const plain = (s) => s.replace(/\r\n?/g, '\n').replace(/^(##|-)\s+/gm, '').replaceAll('{phone}', S.company?.phone || '');
/* نفس تنسيق richText في store.js */
const rich = (s) => plain(s.replace(/\r\n?/g, '\n').replace(/^## +(.*)$/gm, '\n\n\u0001$1\n\n').replace(/^- +/gm, '\u0002')).split(/\n{2,}/).filter((b) => b.trim()).map((b) => {
  if (b[0] === '\u0001') return `<h2>${esc(b.slice(1))}</h2>`;
  const ls = b.split('\n').filter((x) => x.trim());
  return ls.every((x) => x[0] === '\u0002') ? `<ul>${ls.map((x) => `<li>${esc(x.slice(1))}</li>`).join('')}</ul>` : `<p>${ls.map((x) => esc(x.replace('\u0002', ''))).join('<br>')}</p>`;
}).join('');
const tpl = await readFile(join(root, 'index.html'), 'utf8');

await rm(out, { recursive: true, force: true }); await mkdir(out);
for (const d of ['assets', 'admin']) await cp(join(root, d), join(out, d), { recursive: true });
await writeFile(join(out, 'config.js'), `window.STORE_CONFIG = ${JSON.stringify(cfg, null, 2)};\n`);
/* ترويسات الحماية والتخزين المؤقت (Cloudflare Pages وNetlify يقرآن هذا الملف) */
await writeFile(join(out, '_headers'), `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
/admin/*
  X-Robots-Tag: noindex
/assets/fonts/*
  Cache-Control: public, max-age=31536000, immutable
/assets/img/*
  Cache-Control: public, max-age=604800
`);

/* قبل الإطلاق يمر كل طلب على functions/_middleware.js (كلمة مرور). بعد SITE_OPEN=yes تمر صفحات المنتجات فقط، والباقي ملفات ثابتة */
const open = process.env.SITE_OPEN === 'yes';
await writeFile(join(out, '_routes.json'), JSON.stringify({ version: 1, include: open ? ['/p/*', '/en/p/*'] : ['/*'], exclude: [] }));

const map = [];
async function page(path, make, { index = true, lastmod } = {}) {
  for (const l of ['ar', 'en']) {
    const m = make(l), desc = String(m.desc || L(S.seo, 'desc', l)).replace(/\s+/g, ' ').trim().slice(0, 160), img = (m.image && new URL(m.image, site).href) || S.seo?.image_url || site + 'assets/img/share.jpg';
    const seo = [`<title>${esc(m.title)}</title>`, `<meta name="description" content="${esc(desc)}">`, `<link rel="canonical" href="${url(l, path)}">`, ...['ar', 'en'].map((x) => `<link rel="alternate" hreflang="${x}" href="${url(x, path)}">`),
      ...Object.entries({ title: m.title, description: desc, image: img, url: url(l, path), type: m.type || 'website', site_name: brand(l), locale: l === 'en' ? 'en_US' : 'ar_EG' }).map(([k, v]) => `<meta property="og:${k}" content="${esc(v)}">`), '<meta name="twitter:card" content="summary_large_image">',
      ...(index ? [] : ['<meta name="robots" content="noindex">']), ...(S.seo?.google_verification ? [`<meta name="google-site-verification" content="${esc(S.seo.google_verification)}">`] : []), ...(m.ld || []).map(ld)].join('\n');
    const html = tpl.replace('<html lang="ar" dir="rtl">', `<html lang="${l}" dir="${l === 'en' ? 'ltr' : 'rtl'}">`).replace(/<base href="[^"]*">/, () => `<base href="${base}">`)
      .replace(/<!--seo-->[\s\S]*<!--\/seo-->/, () => seo).replace('<!--content-->', () => `<main class="wrap page">${m.body}</main>`);
    const f = join(out, l === 'en' ? 'en' : '', path, 'index.html'); await mkdir(dirname(f), { recursive: true }); await writeFile(f, html);
    if (index) map.push({ loc: url(l, path), path, lastmod });
  }
}
const crumb = (l, items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) });
await page('', (l) => {
  const c = S.company || {}, so = [S.social?.facebook, S.social?.instagram].filter(Boolean);
  return { title: L(S.seo, 'title', l) || '2M COLLECTION | إكسسوارات نسائية وموضة', ld: [{ '@context': 'https://schema.org', '@type': 'OnlineStore', name: brand(l), url: site, logo: S.brand?.logo_url || site + 'assets/img/logo.webp', ...(so.length && { sameAs: so }), ...(c.phone && { telephone: c.phone }), ...(c.email && { email: c.email }), ...(L(c, 'address', l) && { address: L(c, 'address', l) }) }],
    body: `<h1>${esc(brand(l))}</h1><p>${esc(L(S.brand, 'tagline', l))}</p><ul>${cats.map((x) => `<li><a href="${url(l, 'c/' + x.slug)}">${esc(L(x, 'name', l))}</a></li>`).join('')}</ul>${list(l, products.slice(0, 24))}` };
});
await page('shop', (l) => { const n = l === 'en' ? 'All products' : 'كل المنتجات'; return { title: `${n} | ${brand(l)}`, body: `<h1>${n}</h1>${list(l, products)}` }; });
for (const c of cats) await page('c/' + c.slug, (l) => {
  const ps = products.filter((p) => p.category_id === c.id || catBy.get(p.category_id).parent_id === c.id), n = L(c, 'name', l);
  return { title: `${n} | ${brand(l)}`, desc: `${n}. ${L(S.seo, 'desc', l)}`, image: c.image_url, ld: [crumb(l, [[brand(l), url(l, '')], [n, url(l, 'c/' + c.slug)]])], body: `<h1>${esc(n)}</h1>${list(l, ps)}` };
});
for (const p of products) await page('p/' + p.slug, (l) => {
  const n = L(p, 'name', l), d = L(p, 'desc', l), c = catBy.get(p.category_id), im = imgs(p);
  return { title: `${n} | ${brand(l)}`, desc: d || `${n}. ${L(S.seo, 'desc', l)}`, image: im[0], type: 'product',
    ld: [{ '@context': 'https://schema.org', '@type': 'Product', name: n, sku: p.sku, ...(d && { description: d }), ...(im.length && { image: im }), brand: { '@type': 'Brand', name: brand(l) }, category: L(c, 'name', l), offers: { '@type': 'Offer', url: url(l, 'p/' + p.slug), priceCurrency: 'EGP', price: price(p), availability: 'https://schema.org/' + (p.variants.some((v) => v.stock > 0) ? 'InStock' : 'OutOfStock') } }, crumb(l, [[brand(l), url(l, '')], [L(c, 'name', l), url(l, 'c/' + c.slug)], [n, url(l, 'p/' + p.slug)]])],
    body: `<h1>${esc(n)}</h1>${im[0] ? `<img src="${esc(im[0])}" alt="${esc(n)}" width="400">` : ''}<p>${price(p)} ${l === 'en' ? 'EGP' : 'ج.م'}</p><p>${esc(d)}</p>` };
}, { lastmod: p.updated_at.slice(0, 10) });
for (const c of cols) await page('collection/' + c.slug, (l) => ({ title: `${L(c, 'name', l)} | ${brand(l)}`, desc: L(c, 'text', l), image: c.image_url, body: `<h1>${esc(L(c, 'name', l))}</h1>${list(l, products.filter((p) => c.items.some((i) => i.product_id === p.id)))}` }));
for (const g of pages) await page('page/' + g.slug, (l) => ({ title: `${L(g, 'title', l)} | ${brand(l)}`, desc: plain(L(g, 'body', l)), body: `<h1>${esc(L(g, 'title', l))}</h1>${rich(L(g, 'body', l))}` }), { lastmod: g.updated_at.slice(0, 10) });
await page('contact', (l) => { const n = l === 'en' ? 'Contact us' : 'تواصل معنا'; return { title: `${n} | ${brand(l)}`, body: `<h1>${n}</h1>` }; });

for (const [k, ar, en] of [['offers', 'العروض', 'Offers'], ['search', 'بحث', 'Search'], ['cart', 'السلة', 'Cart'], ['checkout', 'إتمام الطلب', 'Checkout'], ['order', 'حالة الطلب', 'Order status'], ['track', 'متابعة الطلب', 'Track order'], ['wishlist', 'المفضلة', 'Wishlist']])
  await page(k, (l) => ({ title: `${l === 'en' ? en : ar} | ${brand(l)}`, body: '' }), { index: k === 'offers' });

/* الصفحات التي لم تُجهَّز بعد (منتج جديد مثلًا) تفتح من 404.html مباشرة */
await writeFile(join(out, '404.html'), tpl.replace(/<base href="[^"]*">/, () => `<base href="${base}">`));
await writeFile(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${map.map((m) => `<url><loc>${esc(m.loc)}</loc>${m.lastmod ? `<lastmod>${m.lastmod}</lastmod>` : ''}${['ar', 'en'].map((x) => `<xhtml:link rel="alternate" hreflang="${x}" href="${esc(url(x, m.path))}"/>`).join('')}</url>`).join('\n')}\n</urlset>\n`);
await writeFile(join(out, 'robots.txt'), `User-agent: *\nDisallow: ${base}admin/\n\nSitemap: ${site}sitemap.xml\n`);
console.log(`dist: ${products.length} منتج، ${map.length} رابط في sitemap، ${open ? 'الموقع مفتوح للزوار' : 'نسخة تجريبية مغلقة'}`);
