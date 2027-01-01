/* يكتب نسخة HTML جاهزة من كل صفحة لمحركات البحث ومعاينات الروابط، مع sitemap.xml وrobots.txt و404.html.
   الصفحة الجاهزة هي نفسها ما يرسمه store.js، ثم يحدّثها store.js من قاعدة البيانات عند فتحها.
   التشغيل: node scripts/build-seo.mjs   (يحتاج Playwright). يقرأ من Supabase بالمفتاح العام فقط ولا يكتب فيها شيئًا.
   يُعاد تشغيله بعد: إضافة منتجات لها وصف وصورة، أو تعديل الأقسام أو السياسات، أو تعديل seo-content.js. */
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { UPDATED } from '../assets/js/seo-content.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const box = { window: {} }; vm.runInNewContext(await readFile(join(root, 'config.js'), 'utf8'), box);
const cfg = box.window.STORE_CONFIG, site = cfg.siteUrl.replace(/\/*$/, '/'), base = new URL(site).pathname, origin = new URL(site).origin;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const api = async (path, init = {}) => { const r = await fetch(cfg.supabaseUrl + path, { ...init, headers: { apikey: cfg.supabaseKey, 'Content-Type': 'application/json' } }); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.text(); };
const get = async (q) => JSON.parse(await api('/rest/v1/' + q));

const [settings, cats, pages, cols, prods] = await Promise.all([
  get('settings?select=key,value&key=eq.seo'), get('categories?select=id,parent_id,slug&visible=eq.true&order=sort'), get('pages?select=slug,updated_at&visible=eq.true&order=sort'),
  get('collections?select=slug&visible=eq.true&order=sort'), get('products?select=slug,category_id,desc_ar,updated_at,media:product_media(kind)&visible=eq.true&order=created_at.desc,id')
]);
const shown = new Map(cats.map((c) => [c.id, c])), inShop = (p) => { const c = shown.get(p.category_id); return c && (!c.parent_id || shown.has(c.parent_id)); };
/* المنتج بدون وصف أو صورة يظهر في المتجر عاديًا، لكن لا يُضاف إلى sitemap قبل اكتماله */
const ready = prods.filter((p) => inShop(p) && p.desc_ar.trim() && p.media.some((m) => m.kind === 'image'));
await writeFile(join(root, 'assets/js/built.js'), `/* ملف يكتبه scripts/build-seo.mjs: المنتجات التي لها صفحة جاهزة في p/slug/ */\nexport const BUILT = new Set(${JSON.stringify(ready.map((p) => p.slug))});\n`);

const verify = settings[0]?.value?.google_verification;
const tpl = (await readFile(join(root, 'scripts/page-template.txt'), 'utf8')).replace('<base href="/2mcollection/">', `<base href="${base}">`);
const types = { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = createServer(async (q, s) => {
  const p = decodeURIComponent(new URL(q.url, origin).pathname).slice(base.length);
  if (types[extname(p)]) { try { s.setHeader('content-type', types[extname(p)]); s.end(await readFile(join(root, p))); } catch { s.statusCode = 404; s.end(); } return; }
  s.setHeader('content-type', 'text/html'); s.end(tpl);
}).listen(0); await new Promise((ok) => server.once('listening', ok));
const local = `http://localhost:${server.address().port}`;

const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ar-EG' });
const cache = new Map(); let withProducts = false;
await ctx.route((u) => u.origin === new URL(cfg.supabaseUrl).origin, async (r) => {
  const q = r.request(), u = new URL(q.url()), key = u.pathname + u.search;
  if (u.pathname.startsWith('/storage/')) return r.abort();
  if (!withProducts && /\/(products|best_sellers)$/.test(u.pathname)) return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' });
  if (!cache.has(key)) cache.set(key, api(key, q.method() === 'POST' ? { method: 'POST', body: q.postData() } : {}));
  return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: await cache.get(key) });
});

for (const d of ['c', 'p', 'page', 'collection', 'shop', 'contact', 'wholesale', 'offers', 'cart', 'checkout', 'order', 'track', 'wishlist', 'search', 'en']) await rm(join(root, d), { recursive: true, force: true });
const url = (l, p) => site + (l === 'en' ? 'en/' : '') + p + (p ? '/' : ''), map = [];
const font = (n) => `<link rel="preload" href="assets/fonts/${n}.woff2" as="font" type="font/woff2" crossorigin>`;
const fonts = { ar: ['alexandria-arabic-300-normal', 'ibm-plex-sans-arabic-arabic-400-normal'], en: ['marcellus-latin-400-normal', 'ibm-plex-sans-arabic-latin-400-normal'] };
const html = (l, head, app) => tpl.replace('<html lang="ar" dir="rtl">', `<html lang="${l}" dir="${l === 'en' ? 'ltr' : 'rtl'}">`)
  .replace('<!--seo-->', () => head).replace('<!--preload-->', fonts[l].map(font).join('\n')).replace('<!--content-->', () => app || '<!--content-->');
const save = async (l, p, h) => { const f = join(root, l === 'en' ? 'en' : '', p, 'index.html'); await mkdir(dirname(f), { recursive: true }); await writeFile(f, h); };

/* body: هل تُحفظ محتويات الصفحة، map: هل تُضاف إلى sitemap */
async function make(path, { body = true, index = true, lastmod = UPDATED } = {}) {
  withProducts = path.startsWith('p/');
  for (const l of ['ar', 'en']) {
    const pg = await ctx.newPage(), errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(local + base + (l === 'en' ? 'en/' : '') + path + (path ? '/' : '')); await pg.waitForSelector('#app h1, #order', { timeout: 20000 });
    const r = await pg.evaluate(() => {
      for (const e of document.querySelectorAll('#app .empty')) e.remove();
      return { title: document.title, lang: document.documentElement.lang, app: document.querySelector('#app').innerHTML, head: [...document.head.querySelectorAll('[data-seo]')].map((e) => e.outerHTML.replace(' data-seo=""', '')) };
    });
    await pg.close();
    if (errs.length || r.lang !== l) throw new Error(`${l}/${path}: ${errs.join(' | ') || r.lang}`);
    if (index && r.head.some((h) => h.includes('noindex'))) throw new Error(`noindex: ${l}/${path}`);
    const fix = (s) => s.replaceAll(local, origin), head = [`<title>${esc(r.title)}</title>`, ...r.head, ...(path === '' && verify ? [`<meta name="google-site-verification" content="${esc(verify)}">`] : [])].map(fix).join('\n');
    await save(l, path, html(l, head, body && fix(r.app)));
    if (index) map.push({ l, path, lastmod });
  }
}
await make('');
for (const p of ['shop', 'wholesale', 'contact']) await make(p);
for (const c of cats.filter((c) => !c.parent_id || shown.has(c.parent_id))) await make('c/' + c.slug);
for (const c of cols) await make('collection/' + c.slug);
for (const p of pages) await make('page/' + p.slug, { lastmod: p.updated_at.slice(0, 10) });
for (const p of ready) await make('p/' + p.slug, { lastmod: p.updated_at.slice(0, 10) });
for (const p of ['cart', 'checkout', 'order', 'track', 'wishlist', 'search']) await make(p, { body: false, index: false });
await browser.close(); server.close();

/* صفحات يحدد store.js عنوانها الأساسي (canonical) بعد القراءة من قاعدة البيانات: منتج جديد p/?s=slug والعروض */
for (const l of ['ar', 'en']) {
  const t = (a, b) => `<title>${l === 'en' ? b : a} | 2M COLLECTION</title>\n<meta property="og:image" content="${site}assets/img/share.jpg">`;
  await save(l, 'p', html(l, t('المنتجات', 'Products'))); await save(l, 'offers', html(l, t('العروض', 'Offers')));
}
await writeFile(join(root, '404.html'), html('ar', '<title>الصفحة غير موجودة | 2M COLLECTION</title>\n<meta name="robots" content="noindex">'));
/* بنية sitemaps.org الأساسية فقط. روابط اللغات (hreflang) موجودة في كل صفحة، ووجودها هنا يجعل المتصفح يعرض الملف كنص متصل */
const locs = map.map((m) => url(m.l, m.path));
if (new Set(locs).size !== locs.length || map.some((m) => !/^\d{4}-\d{2}-\d{2}$/.test(m.lastmod))) throw new Error('sitemap: رابط مكرر أو تاريخ غير صحيح');
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${map.map((m, i) => `  <url>\n    <loc>${esc(locs[i])}</loc>\n    <lastmod>${m.lastmod}</lastmod>\n  </url>`).join('\n')}\n</urlset>\n`;
/* نسخة مطابقة باسم آخر لأن Search Console يرفض قراءة sitemap.xml على github.io رغم سلامته */
for (const f of ['sitemap.xml', 'sitemap-2m.xml']) await writeFile(join(root, f), sitemap);
/* تقرأ محركات البحث robots.txt من جذر النطاق فقط، فلا أثر لهذا الملف ما دام الموقع داخل /2mcollection/، ويعمل عند الانتقال إلى نطاق خاص */
await writeFile(join(root, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
console.log(`${map.length} رابط في sitemap.xml، منها ${ready.length} منتج. منتجات ظاهرة بدون وصف أو صورة: ${prods.filter(inShop).length - ready.length}`);
if (!existsSync(join(root, 'index.html'))) throw new Error('index.html');
