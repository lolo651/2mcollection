import { TEXTS, STATUSES } from './i18n.js';
import { BASE, select, selectAll, rpc, uploadReceipt, shrinkImage } from './api.js';
import { HOME, CATEGORIES, seoFor } from './seo-content.js';
import { BUILT } from './built.js';

/* ---------- الحالة ---------- */
const mem = {};
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return mem[k] ?? d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* التخزين مغلق */ } }
};
let S = {}, DB = null, route = {}, lang = 'ar';
let cart = store.get('2m_cart', []), wish = store.get('2m_wish', []), coupon = store.get('2m_coupon', '');
/* المسار الحالي بدون لغة: '' أو c/bags أو p/slug */
const pathNow = () => { const p = location.pathname.slice(BASE.length).replace(/^en(\/|$)/, '').replace(/index\.html$/, '').replace(/\/+$/, ''), s = p === 'p' && new URLSearchParams(location.search).get('s'); return s ? 'p/' + encodeURIComponent(s) : p; };
let quoteSeq = 0, filters = {}, seq = 0;

/* ---------- أدوات ---------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const t = (k, v = {}) => { const o = S.texts?.[k], i = lang === 'en' ? 1 : 0; let s = (o && (i ? o.en : o.ar)) || TEXTS[k]?.[i] || k; for (const x in v) s = s.replace(`{${x}}`, v[x]); return s; };
const L = (o, f) => (lang === 'en' ? o?.[f + '_en'] || o?.[f + '_ar'] : o?.[f + '_ar']) || '';
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const money = (n) => lang === 'en' ? `${t('currency')} ${nf.format(n)}` : `${nf.format(n)} ${t('currency')}`;
const digits = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
/* لكل صفحة مجلد جاهز ينتهي بـ / . المنتج الذي أُضيف بعد آخر تشغيل لـ build-seo.mjs يفتح من p/?s=slug حتى تُجهَّز صفحته */
const pretty = (p) => { p = p.replace(/^\//, ''); const m = /^p\/([^/?#]+)\/?$/.exec(p); return m && !BUILT.has(decodeURIComponent(m[1])) ? 'p/?s=' + m[1] : /^[^?#.]*[^?#./]$/.test(p) ? p + '/' : p; };
const href = (p = '', l = lang) => BASE + (l === 'en' ? 'en/' : '') + pretty(p);
const siteUrl = (p = '') => new URL(href(p), location.origin).href;
const safeUrl = (u) => { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : ''; };
const pic = (u) => /^assets\/[\w./-]+$/.test(u || '') && !u.includes('..') ? u : safeUrl(u); // صور الموقع المرفقة أو روابط الصور المرفوعة
const link = (u) => { u = String(u || '').trim(); return !u ? '' : safeUrl(u) || (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(u) ? '' : href(u)); };
const waNum = () => { const d = digits(S.social?.whatsapp).replace(/\D/g, ''); return /^01\d{9}$/.test(d) ? '2' + d : d; };
const telHref = (n) => { const d = digits(n).replace(/[^\d+]/g, ''); return 'tel:' + (/^01\d{9}$/.test(d) ? '+2' + d : d); };
const wa = (text) => `https://wa.me/${waNum()}?text=${encodeURIComponent(text)}`;
/* {phone} في نصوص الصفحات يعرض رقم الهاتف المكتوب في بيانات الشركة */
const phoneLink = () => S.company?.phone ? `<a dir="ltr" href="${esc(telHref(S.company.phone))}">${esc(S.company.phone)}</a>` : `<a href="${href('contact')}">${t('contact')}</a>`;
const errText = (e, v) => t(TEXTS['e_' + e?.message] ? 'e_' + e.message : e?.message === 'load_error' ? 'load_error' : 'e_generic', v);
const norm = (s) => digits(s).toLowerCase().replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
const richText = (s) => String(s || '').replace(/\r\n?/g, '\n').split(/\n{2,}/).map((b) => {
  const ls = b.split('\n').filter((x) => x.trim());
  if (!ls.length) return '';
  if (ls.every((x) => /^\s*-\s+/.test(x))) return `<ul>${ls.map((x) => `<li>${esc(x.replace(/^\s*-\s+/, ''))}</li>`).join('')}</ul>`;
  if (/^##\s+/.test(ls[0])) return `<h2>${esc(ls[0].replace(/^##\s+/, ''))}</h2>` + (ls.length > 1 ? richText(ls.slice(1).join('\n')) : '');
  return `<p>${ls.map(esc).join('<br>')}</p>`;
}).join('');

const I = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
/* روابط السوشيال من إعدادات لوحة التحكم، بترتيب ظهورها */
const SOCIAL = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok']];
const tiktokIcon = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" style="display:inline-block;vertical-align:-2px;margin-inline-end:6px"><path d="M16.5 2h-3.400v13.400a2.800 2.800 0 1 1-2.800-2.800c.3 0 .6 0 .8.1V9.200a6.300 6.300 0 1 0 5.400 6.200V8.600a8 8 0 0 0 4.500 1.400V6.600a4.600 4.600 0 0 1-4.500-4.600Z"/></svg>';
const socialLabel = (k, l) => (k === 'tiktok' ? `<span style="white-space:nowrap">${tiktokIcon}${l}</span>` : l);
const icon = {
  search: I('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'), heart: I('<path d="M12 20S4 15.2 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15.2 12 20 12 20Z"/>'),
  bag: I('<path d="M5 8h14l1 12.5H4L5 8Z"/><path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5"/>'), menu: I('<path d="M3.5 7h17M3.5 12h17M3.5 17h17"/>'), x: I('<path d="m5.5 5.5 13 13M18.5 5.5l-13 13"/>'),
  play: I('<path d="M8 5.5v13l10.5-6.5L8 5.5Z"/>')
};

function toast(msg) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = msg; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  toast(t('copied'));
}

/* ---------- تحميل البيانات ---------- */
async function load() {
  const [settings, categories, products, banners, home, pages, zones, collections, best] = await Promise.all([
    select('settings?select=key,value'), select('categories?select=*&visible=eq.true&order=sort'),
    selectAll('products?select=*,variants:product_variants(id,sku,color_ar,color_en,color_hex,size,stock,sort),media:product_media(kind,url,thumb_url,color_ar,sort)&visible=eq.true&order=created_at.desc,id'),
    select('banners?select=*&visible=eq.true&order=sort'), select('home_sections?select=*&visible=eq.true&order=sort'),
    select('pages?select=*&visible=eq.true&order=sort'), select('shipping_zones?select=*&active=eq.true&order=sort'),
    select('collections?select=*,items:collection_products(product_id,sort)&visible=eq.true&order=sort'), rpc('best_sellers', { max_items: 8 })
  ]);
  S = Object.fromEntries(settings.map((r) => [r.key, r.value]));
  const cat = new Map(categories.map((c) => [c.id, c]));
  const now = Date.now(), list = [];
  for (const p of products) {
    p.cat = cat.get(p.category_id);
    if (!p.cat || (p.cat.parent_id && !cat.has(p.cat.parent_id))) continue;
    p.top = p.cat.parent_id ? cat.get(p.cat.parent_id) : p.cat;
    p.variants.sort((a, b) => a.sort - b.sort); p.media.sort((a, b) => a.sort - b.sort);
    p.images = p.media.filter((m) => m.kind === 'image');
    p.onSale = p.sale_price != null && (!p.sale_starts || Date.parse(p.sale_starts) <= now) && (!p.sale_ends || Date.parse(p.sale_ends) > now);
    p.price = p.onSale ? p.sale_price : p.retail_price;
    p.ws = p.wholesale_price != null && p.wholesale_price < p.price;
    p.stock = p.variants.reduce((n, v) => n + v.stock, 0);
    p.hay = norm([p.name_ar, p.name_en, p.sku, ...p.variants.map((v) => v.sku), p.cat.name_ar, p.cat.name_en, p.top.name_ar, p.top.name_en].join(' '));
    list.push(p);
  }
  DB = { categories, top: categories.filter((c) => !c.parent_id), products: list, bySlug: new Map(list.map((p) => [p.slug, p])), byId: new Map(list.map((p) => [p.id, p])), banners, home, pages, zones, collections, best: best.map((b) => b.product_id ?? b) };
  DB.byVariant = new Map(list.flatMap((p) => p.variants.map((v) => [v.id, { p, v }])));
  const c = S.brand?.colors || {};
  for (const k of ['ivory', 'burgundy', 'gold', 'champagne', 'espresso']) if (/^#[0-9a-f]{6}$/i.test(c[k] || '')) document.documentElement.style.setProperty('--' + k, c[k]);
}

/* ---------- مكونات ---------- */
const logo = (size) => `<img src="${esc(safeUrl(S.brand?.logo_url) || 'assets/img/logo' + (size > 160 ? '' : '-160') + '.webp')}" width="${size}" height="${size}" alt="">`;
const priceHtml = (p) => `<span class="price">${p.onSale ? `<s>${money(p.retail_price)}</s> <b class="sale">${money(p.price)}</b>` : `<b>${money(p.price)}</b>`}</span>`;
const heartBtn = (p) => `<button class="heart" data-wish="${p.id}" aria-pressed="${wish.includes(p.id)}" aria-label="${t(wish.includes(p.id) ? 'rm_wish' : 'add_wish')}">${icon.heart}</button>`;
function card(p) {
  const a = p.images[0], b = p.images[1], src = (m) => esc(m.thumb_url || m.url);
  return `<article class="card"><a href="${href('p/' + p.slug)}" class="pic${a ? '' : ' nopic'}">${a ? `<img src="${src(a)}" alt="${esc(altOf(p))}" loading="lazy" width="600" height="750">${b ? `<img class="alt" src="${src(b)}" alt="" loading="lazy" width="600" height="750">` : ''}` : `<span>${esc(L(p, 'name'))}</span>`}
    ${p.stock === 0 ? `<em class="tag out">${t('sold_out')}</em>` : p.onSale ? `<em class="tag">${t('sale')}</em>` : ''}</a>${heartBtn(p)}
    <h3><a href="${href('p/' + p.slug)}">${esc(L(p, 'name'))}</a></h3>${priceHtml(p)}${p.ws ? `<p class="ws">${t('wholesale_from', { p: money(p.wholesale_price), n: p.wholesale_min_qty })}</p>` : ''}${dots(p)}
    <button class="btn line quick" data-quick="${p.id}" ${p.stock ? '' : 'disabled'} aria-label="${esc(t(p.stock ? 'add_cart' : 'sold_out') + ': ' + L(p, 'name'))}">${t(p.stock ? 'add_cart' : 'sold_out')}</button></article>`;
}
const colorsOf = (p) => [...new Map(p.variants.filter((v) => v.color_ar).map((v) => [v.color_ar, v])).values()];
const dots = (p) => { const l = colorsOf(p); return l.length ? `<ul class="dot" aria-label="${t('color')}">${l.slice(0, 5).map((v) => `<li title="${esc(L(v, 'color'))}">${v.color_hex ? `<i data-hex="${esc(v.color_hex)}"></i><span class="vh">${esc(L(v, 'color'))}</span>` : esc(L(v, 'color'))}</li>`).join('')}${l.length > 5 ? `<li>+${l.length - 5}</li>` : ''}</ul>` : ''; };
const grid = (l) => `<div class="grid">${l.map(card).join('')}</div>`;
/* نصوص seo-content.js: روابط [نص](مسار) داخلية، والاسم المعدَّل من اللوحة له الأولوية */
const seoText = (x) => x ? richText(x).replace(/\[([^\]]+)\]\(([\w/-]+)\)/g, (_, a, u) => `<a href="${href(u)}">${a}</a>`) : '';
const catSeo = (c) => { const x = CATEGORIES[c?.slug]; return x && x.names[0] === c.name_ar && (lang === 'ar' || x.names[1] === c.name_en) ? x[lang] : null; };
const crumbs = (l) => `<nav class="crumbs" aria-label="${lang === 'en' ? 'Breadcrumb' : 'مسار الصفحة'}"><a href="${href()}">${t('home')}</a>${l.map(([n, u]) => ` / ${u ? `<a href="${href(u)}">${esc(n)}</a>` : `<span aria-current="page">${esc(n)}</span>`}`).join('')}</nav>`;
const altOf = (p) => [L(p, 'name'), L(p.cat, 'name')].join(lang === 'en' ? ', ' : '، ');
const catPath = (c) => { const up = c.parent_id && DB.categories.find((x) => x.id === c.parent_id); return [...(up ? [[L(up, 'name'), 'c/' + up.slug]] : []), [L(c, 'name'), 'c/' + c.slug]]; };
const head = (s, more) => `<div class="sechead"><h2>${esc(s)}</h2>${more ? `<a href="${more}">${t('view_all')}</a>` : ''}</div>`;
const statusName = (s) => t('st_' + s);

function shell(body) {
  const nav = DB.top.map((c) => `<li><a href="${href('c/' + c.slug)}"${route.slug === c.slug ? ' aria-current="page"' : ''}>${esc(L(c, 'name'))}</a></li>`).join('');
  const hasOffers = DB.products.some((p) => p.onSale);
  const n = cart.reduce((a, i) => a + i.qty, 0), so = S.social || {}, co = S.company || {};
  const soc = SOCIAL.filter(([k]) => safeUrl(so[k])).map(([k, l]) => `<a href="${esc(safeUrl(so[k]))}" target="_blank" rel="noopener">${socialLabel(k, l)}</a>`).join('');
  const an = S.announcement?.visible && L(S.announcement, 'text');
  const other = `<a class="lang" href="${esc(otherLang())}" data-lang lang="${lang === 'ar' ? 'en' : 'ar'}"><span class="full">${lang === 'ar' ? 'English' : 'العربية'}</span><span class="abbr" aria-hidden="true">${lang === 'ar' ? 'EN' : 'ع'}</span></a>`;
  return `<a class="skip" href="${esc(location.pathname)}#main">${t('skip')}</a>
  ${an ? `<p class="announce">${esc(an)}</p>` : ''}
  <header class="top"><div class="bar wrap">
    <button class="ic only-m" data-act="menu" aria-label="${t('menu')}" aria-expanded="false">${icon.menu}</button>
    <a class="brand" href="${href()}">${logo(64)}<span dir="ltr">${esc(L(S.brand, 'name') || '2M COLLECTION')}</span></a>
    <nav class="main" aria-label="${t('shop')}"><ul>${nav}${hasOffers ? `<li><a href="${href('offers')}">${t('offers')}</a></li>` : ''}</ul></nav>
    <div class="tools">${other}<a class="ic" href="${href('search')}" aria-label="${t('search')}">${icon.search}</a><a class="ic wide" href="${href('wishlist')}" aria-label="${t('wishlist')}">${icon.heart}</a><a class="ic" href="${href('cart')}" aria-label="${t('cart')}">${icon.bag}<span class="count" ${n ? '' : 'hidden'}>${n}</span></a></div>
  </div></header>
  <dialog id="menu" aria-label="${t('menu')}"><button class="ic" data-act="closemenu" aria-label="${t('close')}">${icon.x}</button><ul class="big">${DB.top.map((c) => { const sub = DB.categories.filter((x) => x.parent_id === c.id); return `<li><a href="${href('c/' + c.slug)}">${esc(L(c, 'name'))}</a>${sub.length ? `<ul>${sub.map((x) => `<li><a href="${href('c/' + x.slug)}">${esc(L(x, 'name'))}</a></li>`).join('')}</ul>` : ''}</li>`; }).join('')}</ul>
    <ul>${hasOffers ? `<li><a href="${href('offers')}">${t('offers')}</a></li>` : ''}<li><a href="${href('wishlist')}">${t('wishlist')}</a></li><li><a href="${href('track')}">${t('track')}</a></li><li><a href="${href('contact')}">${t('contact')}</a></li></ul></dialog>
  <main id="main" tabindex="-1">${body}</main>
  <footer><div class="wrap foot"><div class="fbrand"><span class="fname" dir="ltr">${esc(L(S.brand, 'name') || '2M COLLECTION')}</span><p>${esc(L(S.brand, 'tagline'))}</p></div>
    <div><h2>${t('shop')}</h2><ul>${nav}<li><a href="${href('shop')}">${t('all_products')}</a></li></ul></div>
    <div><h2>${t('help')}</h2><ul><li><a href="${href('track')}">${t('track')}</a></li><li><a href="${href('contact')}">${t('contact')}</a></li><li><a href="${href('wholesale')}">${t('wholesale_page')}</a></li>${DB.pages.map((p) => `<li><a href="${href('page/' + p.slug)}">${esc(L(p, 'title'))}</a></li>`).join('')}</ul></div>
    <div><h2>${t('contact')}</h2><ul>${co.phone ? `<li><a dir="ltr" href="${esc(telHref(co.phone))}">${esc(co.phone)}</a></li>` : ''}${L(co, 'address') ? `<li>${esc(L(co, 'address'))}</li>` : ''}${L(co, 'hours') ? `<li>${esc(L(co, 'hours'))}</li>` : ''}${soc ? `<li class="soc">${soc}</li>` : ''}</ul></div>
  </div><p class="copy wrap">© ${new Date().getFullYear()} ${esc(L(S.brand, 'name') || '2M COLLECTION')}</p></footer>
  ${waNum() && !['cart', 'checkout', 'order'].includes(route.name) ? `<a class="wa" href="${esc(wa(''))}" target="_blank" rel="noopener" aria-label="${t('whatsapp')}"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.8 20.2 5 16.4a8.4 8.4 0 1 1 3 2.8l-4.2 1Z"/><path d="M9 8.2c-.9 1-.4 2.6 1.4 4.6 2 1.900 3.700 2.300 4.600 1.300.5-.5.400-1-.1-1.300l-1.300-.7-.9.8c-.9-.3-1.700-1.100-2-2l.8-.9-.7-1.400c-.3-.7-1.200-1-1.800-.4Z"/></svg></a>` : ''}`;
}
function otherLang() {
  const q = new URLSearchParams(location.search); q.delete('s');
  const u = href(pathNow(), lang === 'ar' ? 'en' : 'ar'), x = q.toString();
  return u + (x ? (u.includes('?') ? '&' : '?') + x : '') + location.hash;
}

/* ---------- الصفحات ---------- */
const V = {};
/* الأول كبير، والباقي يملأ الصف مهما كان عدد الأقسام */
function tile(i, n) {
  const m = i === n - 1 && n % 2 === 0 ? ' m2' : '';
  if (i === 0) return 'first' + (n === 1 ? ' w4' : '');
  if (n <= 4) return `w${n === 2 ? '2 tall' : n === 3 || i === 1 ? 2 : 1}` + m;
  const r = (n - 5) % 4, k = n - i; // r: عدد أقسام الصف الأخير غير المكتمل
  return `w${r === 1 && k === 1 ? 4 : r === 2 && k <= 2 ? 2 : r === 3 && k === 3 ? 2 : 1}` + m;
}
V.home = () => DB.home.map((s) => {
  const ttl = L(s, 'title'), sub = L(s, 'text');
  const lead = sub ? `<p class="lead">${esc(sub)}</p>` : '';
  if (s.type === 'hero') return hero();
  if (s.type === 'categories') return `<section class="wrap sec">${head(ttl)}${lead}<div class="cats">${DB.top.map((c, i, all) => {
    const kids = DB.categories.filter((x) => x.parent_id === c.id);
    return `<div class="cat ${tile(i, all.length)}${c.image_url ? ' has' : ''}">${c.image_url ? `<img src="${esc(pic(c.image_url))}" alt="${esc(catSeo(c)?.h1 || L(c, 'name'))}" loading="lazy">` : ''}<div><h3><a href="${href('c/' + c.slug)}">${esc(L(c, 'name'))}</a></h3>${i === 0 && kids.length ? `<ul>${kids.map((k) => `<li><a href="${href('c/' + k.slug)}">${esc(L(k, 'name'))}</a></li>`).join('')}</ul>` : ''}</div></div>`; }).join('')}</div></section>`;
  if (s.type === 'new_arrivals') return DB.products.length ? `<section class="wrap sec">${head(ttl, href('shop'))}${lead}${grid(DB.products.slice(0, 8))}</section>` : '';
  if (s.type === 'best_sellers') { const l = DB.best.map((i) => DB.byId.get(i)).filter(Boolean); return l.length ? `<section class="wrap sec">${head(ttl)}${lead}${grid(l)}</section>` : ''; }
  if (s.type === 'offers') { const l = DB.products.filter((p) => p.onSale); return l.length ? `<section class="wrap sec">${head(ttl, href('offers'))}${lead}${grid(l.slice(0, 4))}</section>` : ''; }
  if (s.type === 'collections') {
    const f = DB.products.filter((p) => p.featured).slice(0, 4);
    return DB.collections.length || f.length ? `<section class="wrap sec">${head(ttl)}${lead}${DB.collections.length ? `<div class="cols">${DB.collections.map((c) => `<a class="col${c.image_url ? ' has' : ''}" href="${href('collection/' + c.slug)}">${c.image_url ? `<img src="${esc(pic(c.image_url))}" alt="${esc(L(c, 'name'))}" loading="lazy">` : ''}<span><strong>${esc(L(c, 'name'))}</strong>${esc(L(c, 'text'))}</span></a>`).join('')}</div>` : ''}${f.length ? grid(f) : ''}</section>` : '';
  }
  if (s.type === 'about') return `<section class="about${s.image_url ? ' has' : ''}"><div class="wrap">${s.image_url ? `<img src="${esc(pic(s.image_url))}" alt="${esc(ttl)}" loading="lazy">` : ''}<div><h2>${esc(ttl)}</h2>${richText(sub)}${DB.pages.some((p) => p.slug === 'about') ? `<a class="btn line" href="${href('page/about')}">${esc(L(DB.pages.find((p) => p.slug === 'about'), 'title'))}</a>` : ''}</div></div></section>`;
  if (s.type === 'info') { const sh = S.shipping || {}; return `<section class="wrap sec">${head(ttl)}${lead}<ul class="info"><li>${t('info_ship')}</li>${sh.free_enabled && +sh.free_threshold && !sh.free_zones?.length ? `<li>${t('info_free', { p: money(+sh.free_threshold) })}</li>` : ''}<li>${t('info_pay')}</li><li>${t('info_wholesale')}</li></ul></section>`; }
  if (s.type === 'social') { const so = S.social || {}, l = SOCIAL.filter(([k]) => safeUrl(so[k])); return l.length ? `<section class="wrap sec social">${head(ttl)}${lead}<p>${l.map(([k, n]) => `<a class="btn line" href="${esc(safeUrl(so[k]))}" target="_blank" rel="noopener">${socialLabel(k, n)}</a>`).join(' ')}</p></section>` : ''; }
  return '';
}).join('') + `<section class="wrap sec prose seo">${seoText(HOME[lang].body)}</section>`;
function hero() {
  const b = DB.banners; if (!b.length) return '';
  return `<section class="hero"${b.length > 1 ? ' aria-roledescription="carousel"' : ''}>${b.map((x, i) => `<div class="slide${x.image_url ? ' has' : ''}${i ? '' : ' on'}" ${i ? 'inert' : ''}>${x.image_url ? `<picture>${x.mobile_image_url ? `<source media="(max-width:700px)" srcset="${esc(pic(x.mobile_image_url))}">` : ''}<img src="${esc(pic(x.image_url))}" alt="${esc(L(x, 'text') || L(x, 'title'))}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}></picture>` : ''}
    <div class="wrap"><div class="say">${L(x, 'title') ? `<${i ? 'h2' : 'h1'}>${esc(L(x, 'title'))}</${i ? 'h2' : 'h1'}>` : ''}${L(x, 'text') ? `<p>${esc(L(x, 'text'))}</p>` : ''}${L(x, 'button') && link(x.link) ? `<a class="btn" href="${esc(link(x.link))}">${esc(L(x, 'button'))}</a>` : ''}</div></div></div>`).join('')}
    ${b.length > 1 ? `<div class="dots">${b.map((_, i) => `<button data-slide="${i}" aria-label="${i + 1}" aria-current="${!i}"></button>`).join('')}</div>` : ''}</section>`;
}

function listing(title, base, { sub = [], current, text = '', body = '', trail } = {}) {
  route.base = base;
  const colors = [...new Map(base.flatMap((p) => p.variants).filter((v) => v.color_ar).map((v) => [v.color_ar, v])).values()];
  const sizes = [...new Set(base.flatMap((p) => p.variants.map((v) => v.size)).filter(Boolean))];
  const f = filters, sel = (k, label, opts) => opts.length ? `<label>${label}<select data-f="${k}"><option value="">${t('all')}</option>${opts.map(([v, n]) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : '';
  return `<div class="wrap page">${trail ? crumbs(trail) : ''}<h1>${esc(title)}</h1>${text ? `<p class="lead">${esc(text)}</p>` : ''}
    ${sub.length ? `<nav class="chips" aria-label="${t('type')}">${sub.map((c) => `<a href="${href('c/' + c.slug)}"${c.id === current ? ' aria-current="page"' : ''}>${c.all ? t('all') : esc(L(c, 'name'))}</a>`).join('')}</nav>` : ''}
    ${base.length ? `<details class="filters"${innerWidth > 800 ? ' open' : ''}><summary>${t('filter')}</summary><form data-form="filters">
      ${route.name !== 'c' ? sel('cat', t('category'), DB.top.map((c) => [c.id, L(c, 'name')])) : ''}${!sub.length ? sel('type', t('type'), [...new Map(base.filter((p) => p.cat.parent_id).map((p) => [p.cat.id, [p.cat.id, L(p.cat, 'name')]])).values()]) : ''}
      ${sel('color', t('color'), colors.map((v) => [v.color_ar, L(v, 'color')]))}${sel('size', t('size'), sizes.map((s) => [s, s]))}
      <fieldset><legend>${t('price')}</legend><input data-f="min" inputmode="numeric" aria-label="${t('from')}" placeholder="${t('from')}" value="${esc(f.min || '')}"><input data-f="max" inputmode="numeric" aria-label="${t('to')}" placeholder="${t('to')}" value="${esc(f.max || '')}"></fieldset>
      <label>${t('sort')}<select data-f="sort">${['new', 'low', 'high'].map((k) => `<option value="${k}" ${f.sort === k ? 'selected' : ''}>${t('sort_' + k)}</option>`).join('')}</select></label>
      <label class="chk"><input type="checkbox" data-f="stock" ${f.stock ? 'checked' : ''}>${t('in_stock_only')}</label><button type="button" class="txt" data-act="clear">${t('clear')}</button></form></details><div id="results">${results()}</div>` : `<p class="empty">${t('empty_shop')}</p>`}${body ? `<section class="sec prose seo">${seoText(body)}</section>` : ''}</div>`;
}
function results() {
  const f = filters, min = parseFloat(digits(f.min)), max = parseFloat(digits(f.max));
  const l = route.base.filter((p) => (!f.cat || p.top.id === f.cat) && (!f.type || p.cat.id === f.type) && (!(min >= 0) || p.price >= min) && (!(max >= 0) || p.price <= max)
    && (!f.stock || p.stock > 0) && ((!f.color && !f.size) || p.variants.some((v) => (!f.color || v.color_ar === f.color) && (!f.size || v.size === f.size))));
  if (f.sort === 'low') l.sort((a, b) => a.price - b.price); if (f.sort === 'high') l.sort((a, b) => b.price - a.price);
  const n = route.shown || 24;
  return `<p class="n" role="status">${l.length} ${t('results')}</p>${l.length ? grid(l.slice(0, n)) : `<p class="empty">${t('no_results')}</p>`}${l.length > n ? `<p class="mid"><button class="btn line" data-act="more">${t('view_all')}</button></p>` : ''}`;
}
V.shop = () => listing(t('all_products'), DB.products, { text: seoFor('shop', lang)?.lead });
V.offers = () => listing(t('offers'), DB.products.filter((p) => p.onSale));
V.c = () => {
  const c = DB.categories.find((x) => x.slug === route.slug); if (!c) return V.nf();
  const top = c.parent_id ? DB.categories.find((x) => x.id === c.parent_id) : c; if (!top) return V.nf();
  const kids = DB.categories.filter((x) => x.parent_id === top.id);
  const x = catSeo(c);
  return listing(x?.h1 || L(c, 'name'), DB.products.filter((p) => p.cat.id === c.id || p.top.id === c.id), { text: x?.lead, body: x?.body, trail: catPath(c).map(([n, u], i, l) => [n, i < l.length - 1 && u]), sub: kids.length ? [{ ...top, all: true }, ...kids] : [], current: c.id });
};
V.collection = () => { const c = DB.collections.find((x) => x.slug === route.slug); return c ? listing(L(c, 'name'), c.items.sort((a, b) => a.sort - b.sort).map((i) => DB.byId.get(i.product_id)).filter(Boolean), { text: L(c, 'text') }) : V.nf(); };
V.wholesale = () => { const x = seoFor('wholesale', lang), l = DB.products.filter((p) => p.ws); return `<div class="wrap page">${crumbs([[x.h1]])}<h1>${esc(x.h1)}</h1><p class="lead">${esc(x.lead)}</p>${l.length ? grid(l.slice(0, 48)) : ''}<section class="sec prose seo">${seoText(x.body)}</section></div>`; };
V.search = () => `<div class="wrap page"><h1>${t('search')}</h1><form data-form="search" class="searchbox" role="search"><input type="search" name="q" value="${esc(route.q || '')}" placeholder="${t('search_ph')}" aria-label="${t('search')}" autocomplete="off"></form><div id="results">${searchResults()}</div></div>`;
function searchResults() {
  const w = norm(route.q || '').trim().split(/\s+/).filter(Boolean); if (!w.length) return '';
  const l = DB.products.filter((p) => w.every((x) => p.hay.includes(x)));
  return `<p class="n" role="status">${l.length} ${t('results')}</p>${l.length ? grid(l.slice(0, 48)) : `<p class="empty">${t('no_results')}</p>`}`;
}
V.wishlist = () => { const l = wish.map((i) => DB.byId.get(i)).filter(Boolean); return `<div class="wrap page"><h1>${t('wishlist')}</h1>${l.length ? grid(l) : `<p class="empty">${t('empty_wish')}</p><p class="mid"><a class="btn" href="${href('shop')}">${t('start_shopping')}</a></p>`}</div>`; };

V.p = () => {
  const p = DB.bySlug.get(route.slug); if (!p) return V.nf();
  const colors = [...new Map(p.variants.filter((v) => v.color_ar).map((v) => [v.color_ar, v])).values()], sizes = [...new Set(p.variants.map((v) => v.size).filter(Boolean))];
  const first = p.variants.find((v) => v.stock > 0) || p.variants[0];
  route.sel ||= { color: colors.length === 1 ? colors[0].color_ar : colors.length ? first?.color_ar : '', size: sizes.length === 1 ? sizes[0] : '', qty: 1, m: 0 };
  const rel = DB.products.filter((x) => x.id !== p.id && x.cat.id === p.cat.id).slice(0, 4);
  return `<div class="wrap page">${crumbs([...catPath(p.cat), [L(p, 'name')]])}
  <div class="product"><div class="gallery" id="gallery">${gallery(p)}</div><div class="buy"><h1>${esc(L(p, 'name'))}</h1><p class="sku">${t('code')}: <bdi>${esc(p.sku)}</bdi></p><div id="buy">${buyBox(p, colors, sizes)}</div>
    ${L(p, 'desc') ? `<section class="desc"><h2>${t('description')}</h2>${richText(L(p, 'desc'))}</section>` : ''}
    <section class="share"><h2>${t('share')}</h2><a href="https://wa.me/?text=${encodeURIComponent(L(p, 'name') + '\n' + siteUrl('p/' + p.slug))}" target="_blank" rel="noopener">WhatsApp</a><a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(siteUrl('p/' + p.slug))}" target="_blank" rel="noopener">Facebook</a><button data-copy="${esc(siteUrl('p/' + p.slug))}">${t('copy_link')}</button>${navigator.share ? `<button data-act="share">${t('share')}</button>` : ''}</section></div></div>
  ${rel.length ? `<section class="sec">${head(t('related'), href('c/' + p.cat.slug))}${grid(rel)}</section>` : ''}</div>`;
};
function mediaFor(p) { const c = route.sel.color, own = p.media.filter((m) => m.color_ar && m.color_ar === c), gen = p.media.filter((m) => !m.color_ar); return own.length ? [...own, ...gen] : p.media; }
function gallery(p) {
  const ms = mediaFor(p); if (!ms.length) return `<div class="stage nopic"><span>${esc(L(p, 'name'))}</span></div>`;
  const i = Math.min(route.sel.m, ms.length - 1), m = ms[i];
  return `<div class="stage">${m.kind === 'video' ? `<video src="${esc(m.url)}" controls playsinline preload="metadata"></video>` : `<button data-act="zoom" aria-label="${t('zoom')}"><img src="${esc(m.url)}" alt="${esc(altOf(p))}" width="1200" height="1500" fetchpriority="high"></button>`}</div>
  ${ms.length > 1 ? `<div class="thumbs">${ms.map((x, j) => `<button data-m="${j}" aria-current="${i === j}" aria-label="${j + 1}">${x.kind === 'video' ? icon.play : `<img src="${esc(x.thumb_url || x.url)}" alt="" loading="lazy">`}</button>`).join('')}</div>` : ''}`;
}
const curVariant = (p) => p.variants.find((v) => v.color_ar === (route.sel.color || '') && v.size === (route.sel.size || ''));
function buyBox(p, colors, sizes) {
  colors ||= [...new Map(p.variants.filter((v) => v.color_ar).map((v) => [v.color_ar, v])).values()]; sizes ||= [...new Set(p.variants.map((v) => v.size).filter(Boolean))];
  const s = route.sel, v = curVariant(p), scopeV = S.wholesale?.scope === 'variant';
  const inCart = cart.filter((i) => scopeV ? i.id === v?.id : DB.byVariant.get(i.id)?.p === p).reduce((n, i) => n + i.qty, 0);
  const q = s.qty + inCart, on = p.ws && q >= p.wholesale_min_qty, unit = on ? p.wholesale_price : p.price;
  const has = (c, z) => p.variants.some((x) => (c == null || x.color_ar === c) && (z == null || x.size === z) && x.stock > 0);
  return `<div class="pricebox">${on ? `<span class="price"><s>${money(p.price)}</s> <b class="sale">${money(unit)}</b></span>` : priceHtml(p)}<span class="muted">${t('each')}</span></div>
  ${p.ws ? `<p class="wsline${on ? ' on' : ''}" role="status">${on ? t('wholesale_on') : t('wholesale_from', { p: money(p.wholesale_price), n: p.wholesale_min_qty })}</p>` : ''}
  ${colors.length ? `<fieldset class="opts"><legend>${t('color')}: ${esc(L(colors.find((c) => c.color_ar === s.color), 'color'))}</legend>${colors.map((c) => `<button data-color="${esc(c.color_ar)}" aria-pressed="${s.color === c.color_ar}" class="${c.color_hex ? 'sw' : 'sz'}${has(c.color_ar) ? '' : ' off'}" ${c.color_hex ? `aria-label="${esc(L(c, 'color'))}"` : ''}>${c.color_hex ? `<i data-hex="${esc(c.color_hex)}"></i>` : esc(L(c, 'color'))}</button>`).join('')}</fieldset>` : ''}
  ${sizes.length ? `<fieldset class="opts"><legend>${t('size')}</legend>${sizes.map((z) => `<button data-size="${esc(z)}" aria-pressed="${s.size === z}" class="sz${has(colors.length ? s.color : null, z) ? '' : ' off'}">${esc(z)}</button>`).join('')}</fieldset>` : ''}
  ${v && v.stock > 0 && v.stock <= 3 ? `<p class="low">${t('low_stock', { n: v.stock })}</p>` : ''}
  ${p.stock === 0 || (v && v.stock === 0) ? `<p class="outline">${t('sold_out')}</p>` : `<div class="addrow">${stepper(s.qty, 'data-pq', v ? v.stock : 999)}<button class="btn grow" data-act="add">${t('add_cart')}<span>${money(unit * s.qty)}</span></button></div>`}
  <div class="second"><button class="txt" data-wish="${p.id}" data-label aria-pressed="${wish.includes(p.id)}">${icon.heart}<span>${t(wish.includes(p.id) ? 'rm_wish' : 'add_wish')}</span></button>${waNum() ? `<a class="txt" target="_blank" rel="noopener" href="${esc(wa(`${L(p, 'name')} (${p.sku})\n${siteUrl('p/' + p.slug)}`))}">${t('ask_whatsapp')}</a>` : ''}</div>`;
}
const stepper = (n, attr, max) => `<div class="step"><button ${attr}="-1" aria-label="-" ${n <= 1 ? 'disabled' : ''}>−</button><input ${attr}="set" inputmode="numeric" value="${n}" aria-label="${t('qty')}"><button ${attr}="1" aria-label="+" ${n >= max ? 'disabled' : ''}>+</button></div>`;
const paint = () => $$('[data-hex]').forEach((e) => { e.style.background = e.dataset.hex; });

/* السلة: الأسعار تأتي من الخادم دائمًا */
V.cart = () => cart.length ? `<div class="wrap page"><h1>${t('cart')}</h1><div class="split"><div id="lines" class="busy"></div><aside class="sum" id="sum"></aside></div></div>` : emptyCart();
const emptyCart = () => `<div class="wrap page"><h1>${t('cart')}</h1><p class="empty">${t('empty_cart')}</p><p class="mid"><a class="btn" href="${href('shop')}">${t('start_shopping')}</a></p></div>`;
const sumRows = (q) => `<dl><div><dt>${t('subtotal')}</dt><dd>${money(q.subtotal)}</dd></div>${q.discount > 0 ? `<div><dt>${t('discount')} (${esc(q.coupon_code)})</dt><dd>− ${money(q.discount)}</dd></div>` : ''}<div><dt>${t('shipping')}</dt><dd>${q.zone_error ? t('unavailable_zone') : q.shipping == null ? t('shipping_later') : q.free_shipping ? t('free') : money(q.shipping)}</dd></div><div class="tot"><dt>${t('total')}</dt><dd>${money(q.total)}</dd></div></dl>`;
const couponForm = (q) => `<form data-form="coupon" class="coupon"><label for="cp">${t('coupon')}</label><div><input id="cp" name="code" value="${esc(coupon)}" autocomplete="off" dir="ltr"><button class="btn line">${t('apply')}</button></div>${coupon && q.coupon_error ? `<p class="err" role="alert">${t('e_' + q.coupon_error, { p: money(q.coupon_min || 0) })}</p>` : ''}</form>`;
async function refreshQuote() {
  if (!['cart', 'checkout'].includes(route.name)) return;
  if (!cart.length) { if (route.name === 'cart') $('#main').innerHTML = emptyCart(); else go(href('cart')); return; }
  const my = ++quoteSeq; $('#sum')?.classList.add('busy'); $('#lines')?.classList.add('busy');
  let q;
  try { q = await rpc('quote_order', { items: cart.map((i) => ({ variant_id: i.id, qty: i.qty })), governorate: $('#gov')?.value || null, coupon: coupon || null }); }
  catch (e) { if (my === quoteSeq && $('#sum')) $('#sum').innerHTML = `<p class="err" role="alert">${t('load_error')}</p><button class="btn line" data-act="requote">${t('retry')}</button>`; return; }
  if (my !== quoteSeq || !$('#sum')) return;
  route.quote = q;
  const issue = new Map(q.issues.map((i) => [i.variant_id, i]));
  $('#sum').classList.remove('busy');
  if (route.name === 'cart') {
    const el = $('#lines'), focus = document.activeElement?.closest?.('.item')?.dataset.id, fa = document.activeElement?.dataset?.q;
    el.classList.remove('busy');
    el.innerHTML = cart.map((i) => {
      const l = q.lines.find((x) => x.variant_id === i.id), is = issue.get(i.id);
      if (!l) return `<div class="item" data-id="${i.id}"><span class="pic nopic"></span><div><p>${esc(i.name || '')}</p><p class="err">${t('e_unavailable')}</p><button class="txt" data-rm>${t('remove')}</button></div></div>`;
      const need = l.wholesale_min_qty && l.wholesale_price < l.unit_price ? l.wholesale_min_qty - l.group_qty : 0;
      return `<div class="item" data-id="${i.id}"><a class="pic${l.image_url ? '' : ' nopic'}" href="${href('p/' + l.slug)}" tabindex="-1">${l.image_url ? `<img src="${esc(l.image_url)}" alt="">` : ''}</a><div><h2><a href="${href('p/' + l.slug)}">${esc(L(l, 'name'))}</a></h2><p class="muted">${[L(l, 'color'), l.size].filter(Boolean).map(esc).join('، ')}</p><p>${money(l.unit_price)} ${t('each')}</p>
        ${l.is_wholesale ? `<p class="wsline on">${t('wholesale_on')}</p>` : need > 0 ? `<p class="wsline">${t('wholesale_more', { n: need })}</p>` : ''}${is ? `<p class="err" role="alert">${t('e_' + is.code, { n: is.stock })}</p>` : ''}
        <div class="ctl">${stepper(i.qty, 'data-q', l.stock)}<button class="txt" data-rm>${t('remove')}</button></div></div><b>${money(l.line_total)}</b></div>`;
    }).join('');
    if (focus && fa) $(`.item[data-id="${focus}"] [data-q="${fa}"]`)?.focus();
    $('#sum').innerHTML = sumRows(q) + couponForm(q) + `<a class="btn full" href="${href('checkout')}" ${q.issues.length ? 'aria-disabled="true" data-block' : ''}>${t('checkout')}</a>`;
  } else {
    $('#sum').innerHTML = `<ul class="mini">${q.lines.map((l) => `<li><span>${esc(L(l, 'name'))} × ${l.qty}${l.is_wholesale ? ` (${t('wholesale')})` : ''}</span><b>${money(l.line_total)}</b></li>`).join('')}</ul>` + sumRows(q) + couponForm(q) + (q.issues.length ? `<p class="err" role="alert">${t('e_stock_changed')} <a href="${href('cart')}">${t('cart')}</a></p>` : '');
  }
}
const agree = () => { const l = ['terms', 'shipping', 'returns', 'privacy'].map((s) => DB.pages.find((p) => p.slug === s)).filter(Boolean); return l.length ? `<p class="muted agree">${t('agree')} ${l.map((p) => `<a href="${href('page/' + p.slug)}" target="_blank">${esc(L(p, 'title'))}</a>`).join(lang === 'en' ? ', ' : '، ')}.</p>` : ''; };
const payOn = () => ['instapay', 'vodafone_cash'].filter((k) => S.payment?.[k]?.enabled && S.payment[k].account);
V.checkout = () => {
  if (!cart.length) return emptyCart();
  const f = route.form || JSON.parse(sess('2m_form') || '{}'), pm = payOn();
  const fld = (n, l, extra = '', ph = '') => `<div class="fld"><label for="f-${n}">${l}</label><input id="f-${n}" name="${n}" value="${esc(f[n] || '')}" ${extra} aria-describedby="e-${n}">${ph ? `<small>${ph}</small>` : ''}<p class="err" id="e-${n}" role="alert"></p></div>`;
  return `<div class="wrap page"><h1>${t('checkout')}</h1><div class="split"><form data-form="checkout" id="checkout" novalidate><h2>${t('your_details')}</h2>${fld('name', t('name'), 'autocomplete="name" maxlength="100"')}${fld('phone', t('phone'), 'type="tel" dir="ltr" autocomplete="tel" inputmode="tel" maxlength="20"')}
    <div class="two"><div class="fld"><label for="gov">${t('governorate')}</label><select id="gov" name="governorate" aria-describedby="e-gov"><option value="">${t('choose')}</option>${DB.zones.map((z) => `<option value="${z.code}" ${z.fee == null ? 'disabled' : ''} ${f.governorate === z.code ? 'selected' : ''}>${esc(L(z, 'name'))}${z.fee == null ? ` (${t('unavailable_zone')})` : ''}</option>`).join('')}</select><p class="err" id="e-gov" role="alert"></p></div>${fld('city', t('city'), 'autocomplete="address-level2" maxlength="100"')}</div>
    ${fld('address', t('address'), 'autocomplete="street-address" maxlength="400"', t('address_hint'))}<div class="fld"><label for="f-notes">${t('notes')}</label><textarea id="f-notes" name="notes" rows="2" maxlength="1000">${esc(f.notes || '')}</textarea></div>
    <h2>${t('payment')}</h2>${pm.length ? `<div class="pays">${pm.map((k, i) => `<label><input type="radio" name="payment_method" value="${k}" ${(f.payment_method || pm[0]) === k || (!pm.includes(f.payment_method) && !i) ? 'checked' : ''}><span>${t(k)}</span></label>`).join('')}</div><p class="muted">${t('pay_hint')}</p><p class="err" id="e-form" role="alert"></p>${agree()}<button class="btn full" id="place">${t('place_order')}</button>` : `<p class="err">${t('no_payment')}</p>`}</form><aside class="sum busy" id="sum"></aside></div></div>`;
};
function sess(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { return null; } }

async function placeOrder(form) {
  const d = Object.fromEntries(new FormData(form)); d.phone = digits(d.phone);
  $$('.err', form).forEach((e) => { e.textContent = ''; }); $$('[aria-invalid]', form).forEach((e) => e.removeAttribute('aria-invalid'));
  const ph = d.phone.replace(/\D/g, '').replace(/^(0020|20)(?=1)/, '0'), bad = {};
  if (d.name.trim().length < 3) bad.name = 'e_bad_name'; if (!/^01[0125]\d{8}$/.test(ph)) bad.phone = 'e_bad_phone'; if (!d.governorate) bad.gov = 'e_gov';
  if (d.city.trim().length < 2) bad.city = 'e_bad_city'; if (d.address.trim().length < 8) bad.address = 'e_bad_address';
  for (const k in bad) { $('#e-' + k).textContent = t(bad[k]); ($('#f-' + k) || $('#gov')).setAttribute('aria-invalid', 'true'); }
  if (Object.keys(bad).length) return $('[aria-invalid]', form).focus();
  const btn = $('#place'); if (btn.disabled) return;
  const q = route.quote; if (!q || q.shipping == null) { await refreshQuote(); if (route.quote?.shipping == null) return; }
  btn.disabled = true; btn.textContent = t('placing'); $('#e-form').textContent = '';
  if (!sess('2m_key')) sess('2m_key', uuid());
  try {
    const o = await rpc('place_order', { payload: { ...d, phone: ph, items: cart.map((i) => ({ variant_id: i.id, qty: i.qty })), coupon: coupon || null, expected_total: String(route.quote.total), idempotency_key: sess('2m_key') || (route.key ||= uuid()), lang } });
    sess('2m_key', null); sess('2m_form', null); sess('2m_last', JSON.stringify({ token: o.token, ...d, phone: ph }));
    cart = []; coupon = ''; store.set('2m_cart', cart); store.set('2m_coupon', '');
    track('Purchase', { value: o.total, currency: 'EGP' });
    go(href('order') + '#' + o.token);
  } catch (e) {
    btn.disabled = false; btn.textContent = t('place_order');
    const c = e.message;
    if (/^coupon/.test(c)) coupon = '';
    if (['stock_changed', 'price_changed', 'zone_unavailable'].includes(c) || /^coupon/.test(c)) await refreshQuote();
    $('#e-form').textContent = errText(e, { p: '' }); 
  }
}

V.order = () => `<div class="wrap page narrow" id="order"><p class="empty">…</p></div>`;
async function loadOrder() {
  const tok = location.hash.slice(1);
  if (!/^[0-9a-f-]{36}$/.test(tok)) { $('#order').innerHTML = `<p class="empty">${t('e_not_found')}</p>`; return; }
  try { const o = await rpc('get_order', { token: tok }); if ($('#order')) $('#order').innerHTML = o ? orderHtml(o) : `<p class="empty">${t('e_not_found')}</p>`; route.order = o; }
  catch { $('#order').innerHTML = `<p class="err">${t('load_error')}</p>`; }
}
function orderHtml(o) {
  const pay = S.payment?.[o.payment_method] || {}, open = o.payment_status !== 'paid' && ['new', 'awaiting_payment_review'].includes(o.status);
  const steps = STATUSES.filter((s) => s !== 'cancelled'), at = steps.indexOf(o.status);
  const row = (l, v, c) => v ? `<div class="cp"><span>${l}</span><b dir="auto">${esc(v)}</b><button class="btn line" data-copy="${esc(c ?? v)}">${t('copy')}</button></div>` : '';
  return `<h1>${o.status === 'new' && o.payment_status === 'unpaid' ? t('order_done') : t('order_status')}</h1><div class="onum"><span>${t('order_no')}</span><b dir="ltr">${esc(o.number)}</b><button class="btn line" data-copy="${esc(o.number)}">${t('copy')}</button></div>
  ${o.status === 'cancelled' ? `<p class="flag">${statusName('cancelled')}</p>` : `<ol class="steps">${steps.map((s, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}" ${i === at ? 'aria-current="step"' : ''}>${statusName(s)}</li>`).join('')}</ol>`}
  ${open ? `<section class="box"><h2>${t('pay_title')}</h2>${row(t('pay_amount'), money(o.total), String(o.total))}${row(t('pay_to') + ' ' + t(o.payment_method), pay.account)}${row(t('account_name'), pay.name)}${o.payment_method === 'instapay' && safeUrl(pay.link) ? `<p><a class="btn line" href="${esc(safeUrl(pay.link))}" target="_blank" rel="noopener">${t('open_link')}</a></p>` : ''}${L(S.payment, 'note') ? `<p>${esc(L(S.payment, 'note'))}</p>` : ''}
    ${o.payment_status === 'review' ? `<p class="flag ok">${t('receipt_ok')}</p>` : ''}${o.payment_status === 'rejected' ? `<p class="flag">${t('receipt_rejected')}</p>` : ''}
    ${o.receipts < 5 ? `<form data-form="receipt"><label for="rc">${t('receipt')}</label><input id="rc" type="file" name="file" accept="image/jpeg,image/png,image/webp"><small>${t('receipt_hint')}</small><p class="err" role="alert"></p><button class="btn">${t('upload')}</button></form>` : ''}</section>` : o.payment_status === 'paid' ? `<p class="flag ok">${t('paid')}</p>` : ''}
  ${waNum() ? `<p><a class="btn full" target="_blank" rel="noopener" href="${esc(wa(orderMsg(o)))}">${t('send_whatsapp')}</a></p>` : ''}
  <section class="box"><h2>${t('order_items')}</h2><ul class="mini">${o.items.map((l) => `<li><span>${esc(L(l, 'name'))}${[L(l, 'color'), l.size].filter(Boolean).length ? ` (${[L(l, 'color'), l.size].filter(Boolean).map(esc).join('، ')})` : ''} × ${l.qty}${l.is_wholesale ? `، ${t('wholesale')}` : ''}</span><b>${money(l.line_total)}</b></li>`).join('')}</ul>${sumRows(o)}</section><p class="muted">${t('save_link')} <button class="txt" data-copy="${esc(siteUrl('order') + '#' + o.token)}">${t('copy_link')}</button></p>`;
}
function orderMsg(o) {
  let d = {}; try { d = JSON.parse(sess('2m_last') || '{}'); } catch { /* لا شيء */ } if (d.token !== o.token) d = {};
  return [`${t('order_no')}: ${o.number}`, '', ...o.items.map((l) => `- ${L(l, 'name')} [${l.sku}]${[L(l, 'color'), l.size].filter(Boolean).map((x) => ' ' + x).join('،')} × ${l.qty} = ${money(l.line_total)}${l.is_wholesale ? ` (${t('wholesale')})` : ''}`), '',
    `${t('subtotal')}: ${money(o.subtotal)}`, ...(o.discount > 0 ? [`${t('discount')}: ${money(o.discount)}`] : []), `${t('shipping')}: ${money(o.shipping)}`, `${t('total')}: ${money(o.total)}`, `${t('payment')}: ${t(o.payment_method)}`, '',
    ...(d.name ? [`${t('name')}: ${d.name}`, `${t('phone')}: ${d.phone}`] : []), `${t('governorate')}: ${lang === 'en' ? o.governorate.en : o.governorate.ar}`, ...(d.name ? [`${t('city')}: ${d.city}`, `${t('address')}: ${d.address}`, ...(d.notes ? [`${t('notes')}: ${d.notes}`] : [])] : [])].join('\n');
}
async function sendReceipt(form) {
  const f = form.file.files[0], err = $('.err', form), b = $('button', form); err.textContent = '';
  if (!f || !/^image\/(jpeg|png|webp)$/.test(f.type)) { err.textContent = t('e_receipt_type'); return; }
  b.disabled = true; b.textContent = t('uploading');
  try {
    let blob; try { blob = await shrinkImage(f, 1800); } catch { throw new Error('receipt_type'); }
    const tok = route.order.token, path = `${tok}/${uuid()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
    await uploadReceipt(path, blob); route.order = await rpc('submit_receipt', { token: tok, path }); $('#order').innerHTML = orderHtml(route.order);
  } catch (e) { err.textContent = errText(e); b.disabled = false; b.textContent = t('upload'); }
}
V.track = () => `<div class="wrap page narrow"><h1>${t('track')}</h1><p class="lead">${t('track_hint')}</p><form data-form="track" class="stack"><div class="fld"><label for="tn">${t('order_no')}</label><input id="tn" name="number" dir="ltr" placeholder="2M-" autocomplete="off" required></div><div class="fld"><label for="tp">${t('phone')}</label><input id="tp" name="phone" type="tel" dir="ltr" required></div><p class="err" role="alert"></p><button class="btn full">${t('track_btn')}</button></form></div>`;
V.page = () => {
  const p = DB.pages.find((x) => x.slug === route.slug); if (!p) return V.nf();
  const fees = p.slug === 'shipping' && DB.zones.some((z) => z.fee != null) ? `<h2>${t('fees_title')}</h2><table><thead><tr><th>${t('governorate')}</th><th>${t('shipping')}</th><th>${t('days')}</th></tr></thead><tbody>${DB.zones.filter((z) => z.fee != null).map((z) => `<tr><td>${esc(L(z, 'name'))}</td><td>${money(z.fee)}</td><td>${esc(z.days)}</td></tr>`).join('')}</tbody></table>` : '';
  return `<div class="wrap page narrow prose"><h1>${esc(L(p, 'title'))}</h1>${richText(L(p, 'body')).replaceAll('{phone}', phoneLink())}${fees}</div>`;
};
V.contact = () => {
  const c = S.company || {}, so = S.social || {}, r = [];
  if (waNum()) r.push([t('whatsapp'), `<a href="${esc(wa(''))}" target="_blank" rel="noopener" dir="ltr">${esc(so.whatsapp)}</a>`]);
  if (c.phone) r.push([t('phone'), `<a dir="ltr" href="${esc(telHref(c.phone))}">${esc(c.phone)}</a>`]);
  if (c.email) r.push([t('email'), `<a dir="ltr" href="mailto:${esc(c.email)}">${esc(c.email)}</a>`]);
  if (L(c, 'address')) r.push([t('address').replace(' التفصيلي', '').replace('Detailed address', 'Address'), esc(L(c, 'address'))]);
  if (safeUrl(c.maps_url)) r.push([t('map'), `<a href="${esc(safeUrl(c.maps_url))}" target="_blank" rel="noopener">Google Maps</a>`]);
  if (L(c, 'hours')) r.push([t('hours'), esc(L(c, 'hours'))]);
  for (const [k, l] of SOCIAL) if (safeUrl(so[k])) r.push([socialLabel(k, l), `<a href="${esc(safeUrl(so[k]))}" target="_blank" rel="noopener" dir="ltr">${esc(so[k].replace(/^https?:\/\/(www\.)?/, ''))}</a>`]);
  return `<div class="wrap page narrow"><h1>${t('contact')}</h1><p class="lead">${esc(seoFor('contact', lang).lead)}</p>${r.length ? `<dl class="contact">${r.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>` : `<p class="empty">${t('contact_empty')}</p>`}</div>`;
};
V.nf = () => { route.nf = true; return `<div class="wrap page"><h1>${t('not_found')}</h1><p class="mid"><a class="btn" href="${href()}">${t('home')}</a></p></div>`; };

/* ---------- SEO وقياس ---------- */
function seo() {
  const find = (n, l) => route.name === n && l.find((x) => x.slug === route.slug);
  const p = route.name === 'p' && DB.bySlug.get(route.slug), c = find('c', DB.categories), pg = find('page', DB.pages), col = find('collection', DB.collections);
  const brand = L(S.brand, 'name') || '2M COLLECTION', path = pathNow(), abs = (x, l) => new URL(href(x, l), location.origin).href;
  const named = { shop: 'all_products', offers: 'offers', track: 'track', contact: 'contact', wholesale: 'wholesale_page', cart: 'cart', wishlist: 'wishlist', search: 'search', checkout: 'checkout', order: 'order_status' }[route.name];
  const o = p || c || pg || col, x = route.name === 'home' ? HOME[lang] : c ? catSeo(c) : seoFor(path, lang);
  /* ما يُكتب في «إعدادات SEO» باللوحة له الأولوية على نص الصفحة الرئيسية هنا */
  const mine = (f) => route.name === 'home' && L(S.seo, f) && L(S.seo, f) !== HOME.defaults[`${f}_${lang}`] ? L(S.seo, f) : x?.[f];
  const ttl = route.nf ? `${t('not_found')} | ${brand}` : mine('title') || (p ? `${L(p, 'name')} | ${L(p.cat, 'name')} | ${brand}` : o ? `${L(o, 'name') || L(o, 'title')} | ${brand}` : named ? `${t(named)} | ${brand}` : L(S.seo, 'title') || brand);
  const auto = p && (lang === 'en' ? `${L(p, 'name')} from ${L(p.cat, 'name')} at ${brand} for ${money(p.price)}. Order online with shipping across Egypt.` : `${L(p, 'name')} من قسم ${L(p.cat, 'name')} في ${brand} بسعر ${money(p.price)}. اطلب أونلاين مع الشحن لمحافظات مصر.`);
  const desc = (mine('desc') || (p && (L(p, 'desc') || auto)) || (col && L(col, 'text')) || L(S.seo, 'desc')).replace(/^(##|-)\s+/gm, '').replace(/\s+/g, ' ').trim().slice(0, 165);
  const share = new URL('assets/img/share.jpg', document.baseURI).href, img = (p && p.images[0]?.url) || safeUrl(S.seo?.image_url) || share, url = abs(path, lang);
  document.title = ttl;
  $$('[data-seo],meta[name=description],link[rel=canonical],link[hreflang],meta[property^="og:"],meta[name^="twitter:"],meta[name=robots],script[type="application/ld+json"]').forEach((e) => e.remove());
  const add = (tag, a, txt) => { const e = document.createElement(tag); for (const k in a) e.setAttribute(k, a[k]); if (txt) e.textContent = txt; e.dataset.seo = ''; document.head.append(e); };
  const ld = (d) => add('script', { type: 'application/ld+json' }, JSON.stringify({ '@context': 'https://schema.org', ...d }).replace(/</g, '\\u003c'));
  add('meta', { name: 'description', content: desc });
  if (route.nf || ['cart', 'checkout', 'order', 'track', 'wishlist', 'search'].includes(route.name) || (route.name === 'offers' && !DB.products.some((i) => i.onSale))) { add('meta', { name: 'robots', content: 'noindex' }); return; }
  add('link', { rel: 'canonical', href: url });
  for (const [h, l] of [['ar', 'ar'], ['en', 'en'], ['x-default', 'ar']]) add('link', { rel: 'alternate', hreflang: h, href: abs(path, l) });
  for (const [k, v] of Object.entries({ title: ttl, description: desc, url, type: p ? 'product' : 'website', site_name: brand, locale: lang === 'en' ? 'en_US' : 'ar_EG', 'locale:alternate': lang === 'en' ? 'ar_EG' : 'en_US', image: img, 'image:alt': p ? altOf(p) : brand, ...(img === share && { 'image:width': 1200, 'image:height': 630 }) })) add('meta', { property: 'og:' + k, content: v });
  for (const [k, v] of Object.entries({ card: 'summary_large_image', title: ttl, description: desc, image: img })) add('meta', { name: 'twitter:' + k, content: v });
  const home = abs('', 'ar'), org = home + '#store', trail = p ? [...catPath(p.cat), [L(p, 'name'), path]] : c ? catPath(c) : path ? [[x?.h1 || L(o, 'title') || L(o, 'name') || t(named), path]] : [];
  if (route.name === 'home') {
    const co = S.company || {}, tel = digits(co.phone).replace(/\D/g, ''), so = SOCIAL.map(([k]) => safeUrl(S.social?.[k])).filter(Boolean);
    ld({ '@type': 'OnlineStore', '@id': org, name: brand, url: home, description: desc, logo: safeUrl(S.brand?.logo_url) || new URL('assets/img/logo.webp', document.baseURI).href, image: share, slogan: L(S.brand, 'tagline'), areaServed: { '@type': 'Country', name: 'Egypt' }, currenciesAccepted: 'EGP',
      ...(tel && { telephone: /^01\d{9}$/.test(tel) ? '+2' + tel : tel, contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', telephone: /^01\d{9}$/.test(tel) ? '+2' + tel : tel, areaServed: 'EG', availableLanguage: ['ar', 'en'] } }), ...(co.email && { email: co.email }),
      ...(L(co, 'address') && { address: { '@type': 'PostalAddress', streetAddress: L(co, 'address'), addressCountry: 'EG' } }), ...(so.length && { sameAs: so }) });
    ld({ '@type': 'WebSite', '@id': home + '#site', name: brand, alternateName: '2M Collection', url: home, inLanguage: ['ar', 'en'], publisher: { '@id': org } });
  }
  if (trail.length) ld({ '@type': 'BreadcrumbList', itemListElement: [[t('home'), ''], ...trail].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: abs(u, lang) })) });
  if (c || route.name === 'shop' || route.name === 'wholesale') ld({ '@type': 'CollectionPage', name: x?.h1 || L(c, 'name') || t(named), description: desc, url, inLanguage: lang, isPartOf: { '@id': home + '#site' } });
  if (p) ld({ '@type': 'Product', name: L(p, 'name'), sku: p.sku, description: desc, ...(p.images.length && { image: p.images.map((m) => m.url) }), category: L(p.cat, 'name'), brand: { '@type': 'Brand', name: brand }, offers: { '@type': 'Offer', url, priceCurrency: 'EGP', price: p.price, availability: 'https://schema.org/' + (p.stock ? 'InStock' : 'OutOfStock'), seller: { '@type': 'Organization', '@id': org, name: brand } } });
}
let pixelOn = false;
const pixelId = () => /^\d{8,20}$/.test(S.seo?.pixel_id || '') ? S.seo.pixel_id : '';
function track(ev, data) { if (pixelOn) window.fbq('track', ev, data); }
function pixel() {
  if (!pixelId() || pixelOn || route.name === 'order') return;
  const c = store.get('2m_consent', null);
  if (c === null) { if (!$('#consent')) { const d = document.createElement('div'); d.id = 'consent'; d.setAttribute('role', 'region'); d.innerHTML = `<p>${t('consent')}</p><button class="btn" data-consent="1">${t('accept')}</button><button class="btn line" data-consent="0">${t('decline')}</button>`; document.body.append(d); } return; }
  if (!c) return;
  const f = window.fbq = function () { f.callMethod ? f.callMethod(...arguments) : f.queue.push(arguments); }; window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
  f.disablePushState = true;
  const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.append(s); f('set', 'autoConfig', false, pixelId()); f('init', pixelId()); pixelOn = true;
}

/* ---------- التنقل ---------- */
function parse() {
  lang = /^en(\/|$)/.test(location.pathname.slice(BASE.length)) ? 'en' : 'ar';
  let p; try { p = decodeURIComponent(pathNow()); } catch { p = 'nf'; }
  const [a, b] = p.split('/');
  route = !a ? { name: 'home' } : ['c', 'p', 'collection', 'page'].includes(a) && b ? { name: a, slug: b } : V[a] && !['p', 'c', 'page', 'collection', 'home', 'nf'].includes(a) ? { name: a } : { name: 'nf' };
  route.q = new URLSearchParams(location.search).get('q') || '';
}
function render(keep) {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
  const menu = $('#menu')?.open;
  $('#app').innerHTML = shell((V[route.name] || V.nf)()); if (menu) $('#menu').showModal(); paint(); seo(); pixel();
  if (['cart', 'checkout'].includes(route.name)) refreshQuote();
  if (route.name === 'order') loadOrder();
  if (route.name === 'p' && !keep) { const p = DB.bySlug.get(route.slug); if (p) track('ViewContent', { content_ids: [p.sku], content_type: 'product', value: p.price, currency: 'EGP' }); }
  if (route.name === 'checkout' && !keep) track('InitiateCheckout');
  slides();
}
function go(u, replace) { history[replace ? 'replaceState' : 'pushState']({}, '', u); nav(); }
function nav(pop) { filters = {}; parse(); render(); if (!pop) { scrollTo(0, 0); $('#main')?.focus({ preventScroll: true }); } }
function slides() {
  clearInterval(slides.i); const n = $$('.slide').length; if (n < 2) return; let k = 0;
  slides.to = (i) => { k = i; $$('.slide').forEach((s, j) => { s.classList.toggle('on', j === i); s.inert = j !== i; }); $$('[data-slide]').forEach((b, j) => b.setAttribute('aria-current', j === i)); };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) slides.i = setInterval(() => { if (!$('.hero:hover, .hero:focus-within')) slides.to((k + 1) % n); }, 6500);
}

/* ---------- الأحداث ---------- */
const saveCart = () => { store.set('2m_cart', cart); sess('2m_key', null); const n = cart.reduce((a, i) => a + i.qty, 0), c = $('.count'); c.textContent = n; c.hidden = !n; };
const setQty = (id, n) => { const i = cart.find((x) => x.id === id), v = DB.byVariant.get(id)?.v; if (!i) return; i.qty = Math.max(1, Math.min(n || 1, v ? Math.max(1, v.stock) : 1)); saveCart(); refreshQuote(); };
const rebuy = () => { const p = DB.bySlug.get(route.slug); $('#buy').innerHTML = buyBox(p); paint(); };

addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (a?.hasAttribute('data-block')) { e.preventDefault(); return; }
  if (a?.hasAttribute('data-lang')) store.set('2m_lang', lang === 'ar' ? 'en' : 'ar');
  if (a && a.origin === location.origin && a.pathname.startsWith(BASE) && !a.pathname.startsWith(BASE + 'admin') && DB && !a.target && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
    if (a.classList.contains('skip')) { e.preventDefault(); $('#main').focus(); return; }
    e.preventDefault(); $('#menu')?.close?.(); go(a.href); return;
  }
  const b = e.target.closest('button'); if (!b || (!DB && !['menu', 'closemenu', 'reload'].includes(b.dataset.act))) return; const d = b.dataset, p = route.name === 'p' ? DB.bySlug.get(route.slug) : null;
  if (d.wish) { wish = wish.includes(d.wish) ? wish.filter((x) => x !== d.wish) : [d.wish, ...wish]; store.set('2m_wish', wish); const on = wish.includes(d.wish); $$(`[data-wish="${d.wish}"]`).forEach((x) => { x.setAttribute('aria-pressed', on); const l = t(on ? 'rm_wish' : 'add_wish'); if ('label' in x.dataset) $('span', x).textContent = l; else x.setAttribute('aria-label', l); }); if (route.name === 'wishlist') render(true); return; }
  if (d.quick) return quick(DB.byId.get(d.quick));
  if (d.copy != null) return copy(d.copy);
  if (d.slide) return slides.to(+d.slide);
  if (d.consent) { store.set('2m_consent', d.consent === '1'); $('#consent').remove(); pixel(); track('PageView'); return; }
  if (d.color != null) { route.sel.color = d.color; route.sel.m = 0; route.sel.qty = 1; rebuy(); $('#gallery').innerHTML = gallery(p); $(`[data-color="${CSS.escape(d.color)}"]`)?.focus(); return; }
  if (d.size != null) { route.sel.size = d.size; route.sel.qty = 1; rebuy(); $(`[data-size="${CSS.escape(d.size)}"]`)?.focus(); return; }
  if (d.m) { route.sel.m = +d.m; $('#gallery').innerHTML = gallery(p); $(`[data-m="${d.m}"]`)?.focus(); return; }
  if (d.pq === '1' || d.pq === '-1') { const v = curVariant(p); route.sel.qty = Math.max(1, Math.min(route.sel.qty + +d.pq, v ? v.stock : 999)); rebuy(); $(`[data-pq="${d.pq}"]`)?.focus(); return; }
  const ln = b.closest('.item')?.dataset.id;
  if (ln && 'rm' in d) { cart = cart.filter((i) => i.id !== ln); saveCart(); refreshQuote(); return; }
  if (ln && (d.q === '1' || d.q === '-1')) return setQty(ln, cart.find((i) => i.id === ln).qty + +d.q);
  switch (d.act) {
    case 'menu': $('#menu').showModal(); break;
    case 'closemenu': $('#menu').close(); break;
    case 'clear': filters = {}; route.shown = 0; render(true); break;
    case 'more': route.shown = 1e6; $('#results').innerHTML = results(); paint(); break;
    case 'requote': refreshQuote(); break;
    case 'reload': boot(); break;
    case 'share': navigator.share({ title: L(p, 'name'), url: siteUrl('p/' + p.slug) }).catch(() => {}); break;
    case 'zoom': zoom(mediaFor(p)[route.sel.m] || mediaFor(p)[0]); break;
    case 'add': {
      const v = curVariant(p); if (!v) { toast(t('choose_variant')); $('.opts button[aria-pressed=false]')?.focus(); return; }
      if (addToCart(p, v, route.sel.qty)) { route.sel.qty = 1; rebuy(); }
    }
  }
});
function addToCart(p, v, qty) {
  const have = cart.find((i) => i.id === v.id), n = Math.min(v.stock, (have?.qty || 0) + qty);
  if (have && n === have.qty) { toast(t('e_not_enough_stock', { n: v.stock })); return false; }
  if (have) have.qty = n; else cart.push({ id: v.id, qty: n, name: p.name_ar });
  saveCart(); toast(t('added')); track('AddToCart', { content_ids: [p.sku], content_type: 'product', value: p.price, currency: 'EGP' }); return true;
}
/* الإضافة من بطاقة المنتج: مباشرة إن كان له صنف واحد، وإلا يختار العميل اللون والمقاس */
function quick(p) {
  if (!p) return; if (p.variants.length === 1) { addToCart(p, p.variants[0], 1); return; }
  const d = document.createElement('dialog'); d.className = 'quick-d'; d.setAttribute('aria-label', L(p, 'name'));
  d.innerHTML = `<button class="ic" data-x aria-label="${t('close')}">${icon.x}</button><h2>${esc(L(p, 'name'))}</h2>${priceHtml(p)}<p class="muted">${t('pick')}</p><div class="vs">${p.variants.map((v) => `<button data-v="${v.id}" ${v.stock ? '' : 'disabled'}>${v.color_hex ? `<i data-hex="${esc(v.color_hex)}"></i>` : ''}<span>${esc([L(v, 'color'), v.size].filter(Boolean).join(' / ') || v.sku)}</span>${v.stock ? '' : `<small>${t('sold_out')}</small>`}</button>`).join('')}</div>`;
  document.body.append(d); paint(); d.addEventListener('close', () => d.remove()); d.showModal();
  d.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b?.hasAttribute('data-x')) return d.close(); const v = b && p.variants.find((x) => x.id === b.dataset.v); if (v && addToCart(p, v, 1)) d.close(); });
}
function zoom(m) {
  const d = document.createElement('dialog'); d.className = 'zoom'; d.innerHTML = `<button class="ic" aria-label="${t('close')}">${icon.x}</button><div><img src="${esc(m.url)}" alt=""></div>`;
  document.body.append(d); d.showModal(); const im = $('img', d), box = $('div', d); d.addEventListener('close', () => d.remove());
  $('button', d).onclick = () => d.close();
  im.onclick = (e) => { const r = im.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (d.classList.toggle('in')) { box.scrollLeft = im.offsetLeft + im.offsetWidth * x - box.clientWidth / 2; box.scrollTop = im.offsetHeight * y - box.clientHeight / 2; } };
}
addEventListener('change', (e) => {
  const x = e.target, d = x.dataset;
  if (d.f) { filters[d.f] = x.type === 'checkbox' ? x.checked : x.value; route.shown = 0; $('#results').innerHTML = results(); paint(); }
  if (d.pq === 'set') { const v = curVariant(DB.bySlug.get(route.slug)); route.sel.qty = Math.max(1, Math.min(parseInt(digits(x.value)) || 1, v ? v.stock : 999)); rebuy(); }
  if (d.q === 'set') setQty(x.closest('.item').dataset.id, parseInt(digits(x.value)));
  if (x.id === 'gov') refreshQuote();
  if (x.form?.id === 'checkout') sess('2m_form', JSON.stringify(Object.fromEntries(new FormData(x.form))));
});
addEventListener('input', (e) => { if (e.target.matches('[aria-invalid]')) { e.target.removeAttribute('aria-invalid'); const m = document.getElementById(e.target.getAttribute('aria-describedby')); if (m) m.textContent = ''; } if (e.target.name === 'q' && route.name === 'search') { route.q = e.target.value; $('#results').innerHTML = searchResults(); paint(); history.replaceState({}, '', href('search') + (route.q ? '?q=' + encodeURIComponent(route.q) : '')); } });
addEventListener('submit', async (e) => {
  const f = e.target, n = f.dataset.form; if (!n) return; e.preventDefault();
  if (n === 'coupon') { coupon = digits(f.code.value).trim().toUpperCase(); store.set('2m_coupon', coupon); sess('2m_key', null); refreshQuote(); }
  if (n === 'checkout') placeOrder(f);
  if (n === 'receipt') sendReceipt(f);
  if (n === 'track') {
    const er = $('.err', f), b = $('button', f); er.textContent = ''; b.disabled = true;
    try { const o = await rpc('track_order', { order_number: digits(f.number.value), phone: digits(f.phone.value) }); if (o.error) er.textContent = t('e_' + o.error); else go(href('order') + '#' + o.token); } catch (x) { er.textContent = errText(x); }
    b.disabled = false;
  }
});
addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 320), { passive: true });
addEventListener('popstate', () => { if (DB) nav(true); });

async function boot() {
  history.scrollRestoration = 'auto';
  /* الروابط القديمة ?go=en/p/slug (المرسلة من قبل ورابط «عرض في الموقع» في لوحة التحكم) تتحول إلى عنوان الصفحة الجديد */
  const old = /^\?(?:.*&)?go=([^&]*)(?:&(.*))?$/.exec(location.search);
  if (old) { let g = old[1]; try { g = decodeURIComponent(g); } catch { /* يبقى كما هو */ } g = g.replace(/^\/+/, ''); const u = href(g.replace(/^en(\/|$)/, ''), /^en(\/|$)/.test(g) ? 'en' : 'ar'); history.replaceState({}, '', u + (old[2] ? (u.includes('?') ? '&' : '?') + old[2] : '') + location.hash); }
  parse();
  const want = store.get('2m_lang', null);
  if (want === 'en' && lang === 'ar') { history.replaceState({}, '', BASE + 'en/' + location.pathname.slice(BASE.length).replace(/index\.html$/, '') + location.search + location.hash); parse(); }
  const was = $('#app').innerHTML, mark = safeUrl(store.get('2m_logo', '')) || 'assets/img/logo-160.webp';
  const ready = was.trim() && !was.includes('<!--content-->');
  if (!ready) $('#app').innerHTML = `<div class="boot"><img src="${esc(mark)}" width="96" height="96" alt=""></div>`;
  try { await load(); } catch (e) { console.error(e); if (ready) { toast(t('load_error')); return; } $('#app').innerHTML = `<div class="boot"><img src="${esc(mark)}" width="96" height="96" alt=""><p>${t('load_error')}</p><button class="btn" data-act="reload">${t('retry')}</button></div>`; return; }
  const own = safeUrl(S.brand?.logo_url); store.set('2m_logo', own || '');
  if (own) $$('link[rel~="icon"],link[rel="apple-touch-icon"]').forEach((l) => { l.href = own; });
  render(); track('PageView');
}
boot();
