import { createClient } from '../vendor/supabase.js';
import { TEXTS, STATUSES } from './i18n.js';

const cfg = window.STORE_CONFIG, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }), money = (n) => nf.format(n || 0) + ' ج.م';
const when = (d) => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }).format(new Date(d));
const day = (o = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(Date.now() + o * 864e5));
const digits = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').trim();
const ST = (s) => TEXTS['st_' + s][0], PAY = { unpaid: 'لم يُدفع', review: 'بانتظار المراجعة', paid: 'مدفوع', rejected: 'مرفوض' }, PM = { instapay: 'InstaPay', vodafone_cash: 'Vodafone Cash' };
const badge = (k, l) => `<span class="st ${k}">${l}</span>`;
let sb, me, state = {}, dirty = false;

const ERR = { payment_not_confirmed: 'لا يمكن الانتقال لهذه الحالة قبل تأكيد وصول التحويل.', not_enough_stock: 'المخزون الحالي لا يكفي لإعادة تفعيل الطلب.', unavailable: 'أحد منتجات الطلب لم يعد موجودًا.', order_cancelled: 'الطلب ملغي.', already_processed: 'لا يمكن رفض الدفع بعد بدء تجهيز الطلب.', not_admin: 'هذا الحساب ليس له صلاحية الإدارة.', category_depth: 'الأقسام مستويان فقط: رئيسي وفرعي.', no_variants: 'يجب وجود صف واحد على الأقل في جدول المخزون.', not_found: 'العنصر غير موجود. يرجى تحديث الصفحة.', product_changed: 'تغيّرت ألوان هذا المنتج أو صوره من نافذة أخرى، فلم يُحفظ شيء حتى لا يضيع أي منها. يرجى تحديث الصفحة ثم إعادة التعديل.' };
function why(e) {
  const m = e?.message || '';
  if (ERR[m]) return ERR[m];
  if (e?.code === '23505') return /sku/.test(m + e.details) ? 'الكود SKU مستخدم من قبل.' : /slug/.test(m + e.details) ? 'الرابط مستخدم من قبل.' : /code/.test(m) ? 'هذا الكود موجود من قبل.' : 'يوجد عنصر مكرر (لون ومقاس مكرران أو كود مستخدم).';
  if (e?.code === '23503') return 'لا يمكن الحذف لأن هناك عناصر مرتبطة به. يمكن إخفاؤه بدلًا من ذلك.';
  if (e?.code === '23514') return 'قيمة غير مقبولة. يرجى مراجعة الأسعار والكميات: سعر العرض أقل من القطاعي، وسعر الجملة لا يزيد عليه، والحد الأدنى للجملة 2 أو أكثر.';
  if (e?.code === '42501') return 'لا توجد صلاحية لهذا الإجراء. يرجى تسجيل الدخول مرة أخرى.';
  if (/Invalid login/i.test(m)) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  if (/not confirmed/i.test(m)) return 'البريد غير مؤكد في Supabase. يرجى تأكيد الحساب من Authentication > Users.';
  if (/not authorized/i.test(m) && /email/i.test(m)) return 'Supabase لا يرسل رسائل لهذا البريد لأنه ليس عضوًا في حساب Supabase نفسه.';
  if (/rate limit|only request this/i.test(m)) return 'أُرسلت رسائل كثيرة. يرجى المحاولة بعد ساعة، أو استخدام آخر رسالة وصلت.';
  if (/expired|otp/i.test(m)) return 'الكود أو الرابط غير صحيح أو انتهت مدته. يرجى مراجعة الأرقام والبريد، أو طلب رسالة جديدة.';
  if (/different from the old/i.test(m)) return 'هذه هي كلمة المرور الحالية نفسها. يمكن الدخول بها أو كتابة كلمة أخرى.';
  if (/fetch/i.test(m)) return 'تعذر الاتصال. يرجى التحقق من الإنترنت.';
  return m || 'حدث خطأ غير متوقع.';
}
const ok = async (q) => { const { data, error } = await q; if (error) throw error; return data; };
async function all(make) { const out = []; for (let f = 0; ; f += 1000) { const d = await ok(make().range(f, f + 999)); out.push(...d); if (d.length < 1000) return out; } }
function toast(m, bad) { let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = m; e.className = 'on' + (bad ? ' err' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => { e.className = ''; }, bad ? 6000 : 2600); }
function ask(msg, yes = 'تأكيد', input) {
  return new Promise((res) => {
    const d = document.createElement('dialog'); d.innerHTML = `<form method="dialog"><p>${esc(msg)}</p>${input ? `<label><span>${esc(input)}</span><input name="v"></label>` : ''}<div class="a"><button class="btn" value="y">${esc(yes)}</button><button class="btn line" value="n" type="button">رجوع</button></div></form>`;
    document.body.append(d); $('[value=n]', d).onclick = () => d.close('n'); d.onclose = () => { const v = $('input', d)?.value ?? ''; d.remove(); res(d.returnValue === 'y' ? (input ? v : true) : (input ? null : false)); }; d.showModal();
  });
}

/* ---------- حقول ---------- */
const F = (l, n, v, o = {}) => `<label class="${o.span ? 'span' : ''}"><span>${l}</span>${o.area ? `<textarea name="${n}" rows="${o.rows || 4}" ${o.ltr ? 'dir="ltr"' : ''}>${esc(v)}</textarea>` : `<input name="${n}" value="${esc(v)}" type="${o.type || 'text'}" ${o.ltr ? 'dir="ltr"' : ''} ${o.req ? 'required' : ''} ${o.num ? 'inputmode="decimal"' : ''} ${o.at || ''}>`}${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
const C = (l, n, v) => `<label class="chk"><input type="checkbox" name="${n}" ${v ? 'checked' : ''}><span>${l}</span></label>`;
const SEL = (l, n, v, opts) => `<label><span>${l}</span><select name="${n}">${opts.map(([k, t]) => `<option value="${esc(k)}" ${String(v ?? '') === String(k) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const IMG = (l, n, v) => `<div class="up" data-up><img src="${esc(v ? (v.startsWith('assets/') ? '../' + v : v) : '../assets/img/logo-160.webp')}" ${v ? '' : 'hidden'} alt=""><div><span class="lbl">${l}</span><input type="hidden" name="${n}" value="${esc(v)}"><input type="file" accept="image/*" data-pick aria-label="${esc(l)}"> <button type="button" class="btn line sm" data-clearimg ${v ? '' : 'hidden'}>إزالة</button></div></div>`;
const vals = (f) => { const o = {}; for (const e of f.elements) if (e.name) o[e.name] = e.type === 'checkbox' ? e.checked : e.value.trim(); return o; };
const num = (v) => { v = digits(v); if (v === '') return null; const n = Number(v); if (!Number.isFinite(n) || n < 0) throw new Error('يرجى كتابة رقم صحيح: ' + v); return n; };
const int = (v) => { const n = num(v); if (n !== null && !Number.isInteger(n)) throw new Error('يرجى كتابة عدد صحيح: ' + v); return n; };
const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const rid = () => crypto.randomUUID().slice(0, 6);
const head = (t, a = '') => `<div class="hd"><h1>${t}</h1><div class="a">${a}</div></div>`;
const saveBar = (x = '') => `<div class="save"><button class="btn">حفظ</button>${x}</div>`;

/* ---------- رفع الملفات ---------- */
async function toWebp(file, max) {
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('تعذر قراءة الصورة. يرجى استخدام JPG أو PNG أو WebP.'); });
  const k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close();
  let r = await new Promise((y) => c.toBlob(y, 'image/webp', 0.84)); if (r?.type !== 'image/webp') r = await new Promise((y) => c.toBlob(y, 'image/jpeg', 0.86)); return r;
}
async function put(blob, dir) {
  const ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' }[blob.type]; if (!ext) throw new Error('نوع الملف غير مدعوم.');
  const path = `${dir}/${crypto.randomUUID()}.${ext}`; await ok(sb.storage.from('media').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' }));
  return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
}
async function dropFiles(urls) { const m = '/object/public/media/', p = urls.filter((u) => u?.startsWith(cfg.supabaseUrl) && u.includes(m)).map((u) => u.split(m)[1]); if (p.length) await sb.storage.from('media').remove(p); }

/* ---------- CSV ---------- */
function csv(name, rows) {
  const c = (v) => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'" + v; if (/^0\d+$/.test(v)) v = '\t' + v; return /[",\n\r\t]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(c).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = `${name}-${day()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- الصفحات ---------- */
const NAV = [['home', 'الرئيسية'], ['orders', 'الطلبات'], ['products', 'المنتجات'], ['categories', 'الأقسام'], ['collections', 'التشكيلات'], ['coupons', 'أكواد الخصم'], ['customers', 'العملاء'], ['reports', 'التقارير'], null, ['homepage', 'الصفحة الرئيسية للموقع'], ['pages', 'الصفحات والسياسات'], ['shipping', 'الشحن'], ['settings', 'الإعدادات']];
const P = {};
const cats = async () => state.cats ||= await ok(sb.from('categories').select('*').order('sort'));
const catTree = (cs) => cs.filter((c) => !c.parent_id).flatMap((c) => [c, ...cs.filter((x) => x.parent_id === c.id)]);
const zones = async () => ok(sb.from('shipping_zones').select('*').order('sort'));
const setting = async (k) => (await ok(sb.from('settings').select('value').eq('key', k).maybeSingle()))?.value || {};
const saveSetting = (k, value) => ok(sb.from('settings').upsert({ key: k, value }));

P.home = async () => {
  const [s, pay, zs, n] = await Promise.all([ok(sb.rpc('admin_stats', { from_date: day(-29), to_date: day() })), setting('payment'), zones(), ok(sb.from('products').select('id').limit(1))]);
  const todo = [];
  if (!['instapay', 'vodafone_cash'].some((k) => pay[k]?.enabled && pay[k]?.account)) todo.push(['settings/payment', 'إضافة بيانات InstaPay أو Vodafone Cash، ولن تُقبل الطلبات قبلها']);
  const miss = zs.filter((z) => z.active && z.fee == null).length; if (miss) todo.push(['shipping', `تحديد سعر الشحن لعدد ${miss} محافظة`]);
  if (!n.length) todo.push(['products/new', 'إضافة أول منتج']);
  return head('الرئيسية', '<a class="btn" href="#products/new">إضافة منتج</a>') + (todo.length ? `<section class="card"><h2>مطلوب قبل استقبال الطلبات</h2><ul>${todo.map(([h, t]) => `<li><a href="#${h}">${t}</a></li>`).join('')}</ul></section>` : '')
    + `<p class="muted" style="margin-bottom:10px">آخر 30 يومًا</p><div class="tiles"><div class="tile"><span>مبيعات مؤكدة الدفع</span><b>${money(s.revenue)}</b></div><div class="tile"><span>الطلبات (بدون الملغي)</span><b>${s.orders}</b></div><a class="tile" href="#orders/review"><span>إيصالات تنتظر المراجعة</span><b>${s.pending_payment}</b></a><div class="tile"><span>أصناف مخزونها 3 أو أقل</span><b>${s.low_stock.length}</b></div></div>
    <div class="g2"><section class="card"><h2>حالات الطلبات</h2><dl class="kv">${STATUSES.map((x) => `<div><dt>${ST(x)}</dt><dd>${s.by_status[x] || 0}</dd></div>`).join('')}</dl></section><section class="card"><h2>مخزون منخفض</h2>${lowTable(s.low_stock.slice(0, 10))}</section></div>`;
};
const lowTable = (l) => l.length ? `<div class="scroll"><table><thead><tr><th>المنتج</th><th>اللون والمقاس</th><th>المتبقي</th></tr></thead><tbody>${l.map((x) => `<tr><td><a href="#products/${x.product_id}">${esc(x.name_ar)}</a></td><td>${esc([x.color_ar, x.size].filter(Boolean).join('، ')) || '—'}</td><td>${x.stock}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">لا توجد أصناف منخفضة المخزون.</p>';

/* الطلبات */
P.orders = async (id) => {
  if (id && id !== 'review') return orderPage(id);
  const f = state.of ||= { q: '', status: '', pay: '', page: 0 }; if (id === 'review') { f.pay = 'review'; f.status = ''; f.q = ''; f.page = 0; history.replaceState({}, '', '#orders'); }
  let q = sb.from('orders').select('id,number,customer_name,phone,total,status,payment_status,created_at,zone:shipping_zones(name_ar)', { count: 'exact' }).order('created_at', { ascending: false }).range(f.page * 30, f.page * 30 + 29);
  if (f.status) q = q.eq('status', f.status); if (f.pay) q = q.eq('payment_status', f.pay);
  const s = digits(f.q).replace(/[,()"\\%*]/g, ' ').trim(); if (s) q = q.or(`number.ilike.%${s}%,phone.ilike.%${s}%,customer_name.ilike.%${s}%`);
  const { data, count, error } = await q; if (error) throw error;
  return head('الطلبات', '<button class="btn line" data-act="csvorders">تصدير CSV</button>') + `<form class="tools" data-live="of">${F('بحث بالرقم أو الهاتف أو الاسم', 'q', f.q)}${SEL('الحالة', 'status', f.status, [['', 'الكل'], ...STATUSES.map((x) => [x, ST(x)])])}${SEL('الدفع', 'pay', f.pay, [['', 'الكل'], ...Object.entries(PAY)])}</form>
  ${data.length ? `<div class="card"><table class="stack"><thead><tr><th>الطلب</th><th>العميل</th><th>المحافظة</th><th>الإجمالي</th><th>الدفع</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>${data.map((o) => `<tr><td data-l="الطلب"><a href="#orders/${o.id}" dir="ltr">${esc(o.number)}</a></td><td data-l="العميل">${esc(o.customer_name)}<br><bdi dir="ltr" class="muted">${esc(o.phone)}</bdi></td><td data-l="المحافظة">${esc(o.zone?.name_ar)}</td><td data-l="الإجمالي">${money(o.total)}</td><td data-l="الدفع">${badge(o.payment_status, PAY[o.payment_status])}</td><td data-l="الحالة">${badge(o.status, ST(o.status))}</td><td data-l="التاريخ">${when(o.created_at)}</td></tr>`).join('')}</tbody></table></div>${pager(f, count, 30)}` : '<p class="empty">لا توجد طلبات مطابقة.</p>'}`;
};
const pager = (f, count, n) => count > n ? `<div class="tools"><button class="btn line" data-page="-1" ${f.page ? '' : 'disabled'}>السابق</button><p>صفحة ${f.page + 1} من ${Math.ceil(count / n)}</p><button class="btn line" data-page="1" ${(f.page + 1) * n < count ? '' : 'disabled'}>التالي</button></div>` : '';
async function orderPage(id) {
  const o = await ok(sb.from('orders').select('*,zone:shipping_zones(name_ar),items:order_items(*),events:order_events(*),receipts:payment_receipts(*)').eq('id', id).single());
  const urls = await Promise.all(o.receipts.map(async (r) => (await sb.storage.from('receipts').createSignedUrl(r.path, 600)).data?.signedUrl)); state.order = o;
  const wa = '2' + o.phone;
  return head(`طلب <bdi dir="ltr">${esc(o.number)}</bdi>`, '<a class="btn line" href="#orders">كل الطلبات</a>') + `<div class="g2"><div><section class="card"><h2>الدفع ${badge(o.payment_status, PAY[o.payment_status])}</h2><dl class="kv"><div><dt>الطريقة</dt><dd>${PM[o.payment_method]}</dd></div><div><dt>المبلغ المطلوب</dt><dd><b>${money(o.total)}</b></dd></div></dl>
    ${urls.length ? `<p class="lbl" style="margin-top:14px">إيصالات العميل</p><div class="receipts">${urls.map((u) => u ? `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="إيصال التحويل"></a>` : '<p class="bad">تعذر فتح الإيصال</p>').join('')}</div>` : '<p class="muted" style="margin-top:12px">لم يرفع العميل إيصالًا بعد.</p>'}
    ${o.payment_status !== 'paid' && o.status !== 'cancelled' ? '<p class="hint" style="margin:14px 0">الإيصال وحده لا يكفي. يرجى التأكد من وصول المبلغ إلى الحساب قبل التأكيد.</p><button class="btn" data-act="payok">وصل التحويل، تأكيد الدفع</button> ' : ''}${o.status !== 'cancelled' && (o.payment_status === 'review' || (o.payment_status === 'paid' && o.status === 'confirmed')) ? '<button class="btn bad" data-act="payno">رفض الدفع</button>' : ''}</section>
    <section class="card"><h2>حالة الطلب ${badge(o.status, ST(o.status))}</h2><form data-form="status" class="g2">${SEL('الحالة الجديدة', 'status', o.status, STATUSES.filter((s) => s === o.status || !['awaiting_payment_review'].includes(s)).map((x) => [x, ST(x)]))}${F('ملاحظة داخلية (اختياري)', 'note', '')}<div class="span"><button class="btn">تحديث الحالة</button></div></form>
      <ul style="margin-top:16px">${o.events.sort((a, b) => a.id - b.id).map((e) => `<li>${ST(e.status)} <span class="muted">${when(e.created_at)}${e.note ? `، ${esc(e.note)}` : ''}</span></li>`).join('')}</ul></section></div>
    <div><section class="card"><h2>العميل</h2><dl class="kv"><div><dt>الاسم</dt><dd>${esc(o.customer_name)}</dd></div><div><dt>الهاتف</dt><dd><a dir="ltr" href="tel:${esc(o.phone)}">${esc(o.phone)}</a> <a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">واتساب</a></dd></div><div><dt>المحافظة</dt><dd>${esc(o.zone?.name_ar)}</dd></div><div><dt>المدينة والمنطقة</dt><dd>${esc(o.city)}</dd></div><div><dt>العنوان</dt><dd>${esc(o.address)}</dd></div>${o.notes ? `<div><dt>ملاحظات</dt><dd class="pre">${esc(o.notes)}</dd></div>` : ''}<div><dt>التاريخ</dt><dd>${when(o.created_at)}</dd></div></dl></section>
    <section class="card"><h2>المنتجات</h2><table><tbody>${o.items.map((i) => `<tr><td>${esc(i.name_ar)}<br><span class="muted">${esc([i.color_ar, i.size].filter(Boolean).join('، '))} <bdi>${esc(i.sku)}</bdi></span></td><td>${i.qty} × ${money(i.unit_price)}${i.is_wholesale ? '<br><span class="st">جملة</span>' : ''}</td><td>${money(i.line_total)}</td></tr>`).join('')}</tbody></table><dl class="kv"><div><dt>المنتجات</dt><dd>${money(o.subtotal)}</dd></div>${+o.discount ? `<div><dt>الخصم ${esc(o.coupon_code)}</dt><dd>− ${money(o.discount)}</dd></div>` : ''}<div><dt>الشحن</dt><dd>${money(o.shipping)}</dd></div><div><dt>الإجمالي</dt><dd><b>${money(o.total)}</b></dd></div></dl></section>
    <section class="card"><form data-form="onote">${F('ملاحظات الإدارة على الطلب', 'admin_note', o.admin_note, { area: 1, rows: 2 })}<p style="margin-top:10px"><button class="btn line">حفظ الملاحظة</button></p></form></section></div></div>`;
}

/* المنتجات */
P.products = async (id) => {
  if (id) return productPage(id);
  const cs = catTree(await cats()), f = state.pf ||= { q: '', cat: '', page: 0 };
  let q = sb.from('products').select('id,sku,name_ar,retail_price,wholesale_price,wholesale_min_qty,visible,slug,category_id,v:product_variants(stock),m:product_media(url,thumb_url,kind,sort)', { count: 'exact' }).order('created_at', { ascending: false }).range(f.page * 30, f.page * 30 + 29);
  if (f.cat) q = q.in('category_id', [f.cat, ...cs.filter((c) => c.parent_id === f.cat).map((c) => c.id)]);
  const s = f.q.replace(/[,()"\\%*]/g, ' ').trim(); if (s) q = q.or(`name_ar.ilike.%${s}%,name_en.ilike.%${s}%,sku.ilike.%${s}%`);
  const { data, count, error } = await q; if (error) throw error; const nm = new Map(cs.map((c) => [c.id, c.name_ar]));
  return head('المنتجات', '<a class="btn" href="#products/new">إضافة منتج</a>') + `<form class="tools" data-live="pf">${F('بحث بالاسم أو الكود', 'q', f.q)}${SEL('القسم', 'cat', f.cat, [['', 'الكل'], ...cs.map((c) => [c.id, (c.parent_id ? '— ' : '') + c.name_ar])])}</form>
  ${data.length ? `<div class="card"><table class="stack"><thead><tr><th></th><th>المنتج</th><th>القسم</th><th>قطاعي</th><th>جملة</th><th>المخزون</th><th></th></tr></thead><tbody>${data.map((p) => { const im = p.m.filter((x) => x.kind === 'image').sort((a, b) => a.sort - b.sort)[0], st = p.v.reduce((n, v) => n + v.stock, 0); return `<tr><td>${im ? `<img class="th" src="${esc(im.thumb_url || im.url)}" alt="">` : '<span class="th" style="display:block"></span>'}</td><td><a href="#products/${p.id}">${esc(p.name_ar)}</a><br><bdi class="muted">${esc(p.sku)}</bdi> ${p.visible ? '' : badge('', 'مخفي')}</td><td data-l="القسم">${esc(nm.get(p.category_id))}</td><td data-l="قطاعي">${money(p.retail_price)}</td><td data-l="جملة">${p.wholesale_price ? `${money(p.wholesale_price)} من ${p.wholesale_min_qty}` : '—'}</td><td data-l="المخزون">${st || '<b class="bad">نفد</b>'}</td><td><button class="btn line sm" data-act="togglep" data-id="${p.id}" data-v="${p.visible}">${p.visible ? 'إخفاء' : 'إظهار'}</button></td></tr>`; }).join('')}</tbody></table></div>${pager(f, count, 30)}` : '<p class="empty">لا توجد منتجات. يمكن البدء من زر «إضافة منتج».</p>'}`;
};
const local = (d) => { if (!d) return ''; const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
async function productPage(id) {
  const cs = catTree(await cats()), nw = id === 'new';
  const p = nw ? { visible: true, retail_price: '', variants: [], media: [] } : await ok(sb.from('products').select('*,variants:product_variants(*),media:product_media(*)').eq('id', id).single());
  p.variants.sort((a, b) => a.sort - b.sort); p.media.sort((a, b) => a.sort - b.sort); if (!p.variants.length) p.variants.push(blankV());
  state.p = p; state.was = p.media.flatMap((m) => [m.url, m.thumb_url]); state.gone = { v: [], m: [] };
  return head(nw ? 'إضافة منتج' : esc(p.name_ar), `${nw ? '' : `<a class="btn line" target="_blank" href="../p/${esc(p.slug)}">عرض في الموقع</a><button class="btn bad" data-act="delp">حذف</button>`}<a class="btn line" href="#products">كل المنتجات</a>`) + `<form data-form="product" novalidate>
  <section class="card"><h2>البيانات</h2><div class="g2">${F('الاسم بالعربية *', 'name_ar', p.name_ar)}${F('الاسم بالإنجليزية', 'name_en', p.name_en, { ltr: 1 })}${F('الوصف بالعربية', 'desc_ar', p.desc_ar, { area: 1 })}${F('الوصف بالإنجليزية', 'desc_en', p.desc_en, { area: 1, ltr: 1 })}${SEL('القسم *', 'category_id', p.category_id, [['', 'اختيار القسم'], ...cs.map((c) => [c.id, (c.parent_id ? '— ' : '') + c.name_ar])])}${F('كود المنتج SKU *', 'sku', p.sku, { ltr: 1 })}${F('رابط المنتج', 'slug', p.slug, { ltr: 1, hint: 'حروف إنجليزية وأرقام وشرطة. يُنشأ تلقائيًا إن تُرك فارغًا.' })}<div>${C('ظاهر في الموقع', 'visible', p.visible)}${C('منتج مميز (يظهر في التشكيلات المميزة)', 'featured', p.featured)}${C('الأكثر مبيعًا (يظهر أولًا في قسم الأكثر مبيعًا، وبعده الأعلى في المبيعات الفعلية)', 'best_seller', p.best_seller)}</div></div></section>
  <section class="card"><h2>الأسعار</h2><div class="g3">${F('سعر القطاعي *', 'retail_price', p.retail_price, { num: 1 })}${F('سعر الجملة للقطعة', 'wholesale_price', p.wholesale_price, { num: 1 })}${F('الحد الأدنى لكمية الجملة', 'wholesale_min_qty', p.wholesale_min_qty, { num: 1 })}${F('سعر العرض (اختياري)', 'sale_price', p.sale_price, { num: 1 })}${F('بداية العرض', 'sale_starts', local(p.sale_starts), { type: 'datetime-local' })}${F('نهاية العرض', 'sale_ends', local(p.sale_ends), { type: 'datetime-local' })}</div></section>
  <section class="card"><h2>الصور والفيديو</h2><p class="hint">أول صورة هي الغلاف. الأفضل صور طولية بنسبة 4:5. الفيديو حتى 50 ميجابايت.</p><p style="margin:12px 0"><input type="file" multiple accept="image/*,video/mp4,video/webm,video/quicktime" data-media aria-label="إضافة صور أو فيديو"> <span id="mst" role="status"></span></p><div class="media" id="media">${mediaHtml()}</div></section>
  <section class="card"><h2>الألوان والمقاسات والمخزون</h2><p class="hint">إن لم يكن للمنتج ألوان أو مقاسات، يكفي صف واحد بالمخزون.</p><div class="scroll" id="vars">${varsHtml()}</div><p style="margin-top:12px"><button type="button" class="btn line" data-act="addv">إضافة صف</button></p></section>${saveBar('<span class="muted" id="pst"></span>')}</form>`;
}
const blankV = () => ({ color_ar: '', color_en: '', color_hex: '', size: '', stock: 0, active: true, sku: '' });
const mediaHtml = () => state.p.media.map((m, i) => `<div>${m.kind === 'video' ? `<video src="${esc(m.url)}" muted preload="metadata"></video>` : `<img src="${esc(m.thumb_url || m.url)}" alt="">`}<select data-mc="${i}" aria-label="لون الصورة"><option value="">كل الألوان</option>${[...new Set(state.p.variants.map((v) => v.color_ar).filter(Boolean))].map((c) => `<option ${c === m.color_ar ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><div class="mv"><button type="button" data-mm="${i},-1" aria-label="تقديم" ${i ? '' : 'disabled'}>→</button><button type="button" data-mm="${i},1" aria-label="تأخير" ${i < state.p.media.length - 1 ? '' : 'disabled'}>←</button><button type="button" data-mx="${i}" aria-label="حذف">×</button></div></div>`).join('') || '<p class="muted">لا توجد صور بعد.</p>';
const varsHtml = () => `<table class="stack"><thead><tr><th>اللون</th><th>اللون بالإنجليزية</th><th>درجة اللون</th><th>المقاس</th><th>المخزون</th><th>كود الصنف</th><th>متاح</th><th></th></tr></thead><tbody>${state.p.variants.map((v, i) => { const f = (k, l, x = '') => `<td data-l="${l}"><input data-v="${i},${k}" value="${esc(v[k])}" aria-label="${l}" ${x}></td>`; return `<tr>${f('color_ar', 'اللون')}${f('color_en', 'اللون بالإنجليزية', 'dir="ltr"')}<td data-l="درجة اللون"><input type="color" data-v="${i},color_hex" value="${v.color_hex || '#c5a05d'}" aria-label="درجة اللون"></td>${f('size', 'المقاس')}${f('stock', 'المخزون', 'inputmode="numeric"')}${f('sku', 'كود الصنف', 'dir="ltr" placeholder="تلقائي"')}<td data-l="متاح"><input type="checkbox" data-v="${i},active" ${v.active ? 'checked' : ''} aria-label="متاح"></td><td><button type="button" class="btn line sm" data-vx="${i}" ${state.p.variants.length < 2 ? 'disabled' : ''}>حذف</button></td></tr>`; }).join('')}</tbody></table>`;
async function saveProduct(f) {
  const d = vals(f), p = state.p, iso = (v) => v ? new Date(v).toISOString() : null;
  if (!d.name_ar) throw new Error('اسم المنتج بالعربية مطلوب.'); if (!d.category_id) throw new Error('يرجى اختيار القسم.'); if (!d.sku) throw new Error('كود المنتج SKU مطلوب.');
  const retail = num(d.retail_price), ws = num(d.wholesale_price), mn = int(d.wholesale_min_qty), sale = num(d.sale_price);
  if (!retail) throw new Error('سعر القطاعي مطلوب.'); if ((ws == null) !== (mn == null)) throw new Error('سعر الجملة والحد الأدنى للكمية يُكتبان معًا.');
  if (ws != null && ws > retail) throw new Error('سعر الجملة أعلى من سعر القطاعي.'); if (mn != null && mn < 2) throw new Error('الحد الأدنى للجملة 2 أو أكثر.'); if (sale != null && sale >= retail) throw new Error('سعر العرض يجب أن يكون أقل من القطاعي.');
  const seen = new Set(), used = new Set(p.variants.map((v) => v.sku.trim()).filter(Boolean)), sku = digits(d.sku);
  const variants = p.variants.map((v) => {
    const k = v.color_ar.trim() + '|' + v.size.trim(); if (seen.has(k)) throw new Error('يوجد صفان بنفس اللون والمقاس.'); seen.add(k);
    let s = v.sku.trim(); if (!s) { let n = 1; do { s = p.variants.length === 1 ? sku + (n > 1 ? '-' + n : '') : `${sku}-${n}`; n++; } while (used.has(s)); used.add(s); }
    return { id: v.id || null, sku: s, color_ar: v.color_ar.trim(), color_en: v.color_en.trim(), color_hex: v.color_ar.trim() ? v.color_hex || '#c5a05d' : '', size: v.size.trim(), stock: int(v.stock) || 0, stock_was: v.id ? v.was ?? int(v.stock) : 0, active: v.active };
  });
  if (p.variants.some((v) => String(v.stock).trim() ? !/^\d+$/.test(digits(v.stock).trim()) : v.id)) throw new Error('المخزون يُكتب رقمًا صحيحًا في كل صف، و0 عند نفاد الكمية.');
  const colors = new Set(variants.map((v) => v.color_ar));
  const id = await ok(sb.rpc('admin_save_product', { p: { ...d, sku, id: p.id || null, slug: slugify(d.slug) || slugify(d.name_en) && `${slugify(d.name_en)}-${rid()}` || `${slugify(sku) || 'p'}-${rid()}`, retail_price: retail, wholesale_price: ws, wholesale_min_qty: mn, sale_price: sale, sale_starts: iso(d.sale_starts), sale_ends: iso(d.sale_ends), variants, removed_variants: state.gone.v, removed_media: state.gone.m, media: p.media.map((m) => ({ ...m, color_ar: colors.has(m.color_ar) ? m.color_ar : '' })) } }));
  const now = new Set(p.media.flatMap((m) => [m.url, m.thumb_url])); await dropFiles(state.was.filter((u) => u && !now.has(u))).catch(() => {});
  dirty = false; toast('تم حفظ المنتج'); if (p.id) render(); else location.hash = 'products/' + id;
}

/* قوائم بسيطة قابلة للتعديل */
const rowForm = (t, o, title, body, del = true) => `<details class="row" ${o.id ? '' : 'open'}><summary>${title}</summary><div><form data-form="row" data-t="${t}" data-id="${esc(o.id || '')}"><div class="g2">${body}</div><p style="margin-top:14px"><button class="btn">حفظ</button> ${o.id && del ? '<button type="button" class="btn bad" data-act="delrow">حذف</button>' : ''}</p></form></div></details>`;
const adding = (t) => state.add === t;
const nameSlug = (o) => F('الاسم بالعربية *', 'name_ar', o.name_ar) + F('الاسم بالإنجليزية', 'name_en', o.name_en, { ltr: 1 }) + F('الرابط', 'slug', o.slug, { ltr: 1, hint: 'حروف إنجليزية وشرطة' }) + F('الترتيب', 'sort', o.sort ?? 0, { num: 1 });
const ROW = {
  categories: (d) => { if (!d.name_ar) throw new Error('الاسم مطلوب.'); return { ...d, name_en: d.name_en || d.name_ar, parent_id: d.parent_id || null, slug: slugify(d.slug) || slugify(d.name_en) || 'c-' + rid(), sort: int(d.sort) || 0 }; },
  collections: (d) => { if (!d.name_ar) throw new Error('الاسم مطلوب.'); return { ...d, slug: slugify(d.slug) || slugify(d.name_en) || 'col-' + rid(), sort: int(d.sort) || 0 }; },
  coupons: (d) => { const code = digits(d.code).toUpperCase(); if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new Error('الكود حروف إنجليزية وأرقام، 3 على الأقل.'); const value = num(d.value) || 0; if (d.kind !== 'free_shipping' && !value) throw new Error('قيمة الخصم مطلوبة.'); if (d.kind === 'percent' && value > 100) throw new Error('النسبة لا تزيد على 100.'); return { ...d, code, value, min_subtotal: num(d.min_subtotal) || 0, max_discount: num(d.max_discount) || null, usage_limit: int(d.usage_limit) || null, starts_at: d.starts_at ? new Date(d.starts_at).toISOString() : null, ends_at: d.ends_at ? new Date(d.ends_at).toISOString() : null }; },
  banners: (d) => ({ ...d, sort: int(d.sort) || 0 }),
  pages: (d) => d
};
P.categories = async () => {
  state.cats = null; const cs = catTree(await cats()), tops = cs.filter((c) => !c.parent_id);
  const f = (c) => nameSlug(c) + SEL('تابع لقسم', 'parent_id', c.parent_id, [['', 'قسم رئيسي'], ...tops.filter((t) => t.id !== c.id).map((t) => [t.id, t.name_ar])]) + C('ظاهر في الموقع', 'visible', c.visible ?? true) + `<div class="span">${IMG('صورة القسم في الصفحة الرئيسية (1200 بكسل أو أكثر، والمنتج في منتصف الصورة. الأفضل صورة مربعة، وعريضة 16:9 للقسم الأخير)', 'image_url', c.image_url)}</div>`;
  return head('الأقسام', '<button class="btn" data-add="categories">إضافة قسم</button>') + `<section class="card">${adding('categories') ? rowForm('categories', {}, 'قسم جديد', f({ sort: cs.length + 1 })) : ''}${cs.map((c) => rowForm('categories', c, `${c.parent_id ? '<span class="muted">—</span> ' : ''}${esc(c.name_ar)}${c.visible ? '' : ' ' + badge('', 'مخفي')}`, f(c))).join('')}</section>`;
};
P.collections = async () => {
  const [l, ps] = await Promise.all([ok(sb.from('collections').select('*,items:collection_products(product_id)').order('sort')), all(() => sb.from('products').select('id,name_ar,sku').order('name_ar').order('id'))]);
  const f = (c) => { const s = new Set((c.items || []).map((i) => i.product_id)); return nameSlug(c) + F('وصف قصير بالعربية', 'text_ar', c.text_ar) + F('وصف قصير بالإنجليزية', 'text_en', c.text_en, { ltr: 1 }) + C('ظاهرة في الموقع', 'visible', c.visible ?? true) + `<div class="span">${IMG('صورة التشكيلة', 'image_url', c.image_url)}</div><fieldset class="span"><span class="lbl">منتجات التشكيلة</span><div style="max-height:260px;overflow:auto;border:1px solid var(--line);padding:8px 12px">${ps.map((p) => `<label class="chk"><input type="checkbox" data-pick-p="${p.id}" ${s.has(p.id) ? 'checked' : ''}><span>${esc(p.name_ar)} <bdi class="muted">${esc(p.sku)}</bdi></span></label>`).join('') || 'لا توجد منتجات بعد.'}</div></fieldset>`; };
  return head('التشكيلات', '<button class="btn" data-add="collections">إضافة تشكيلة</button>') + `<section class="card">${adding('collections') ? rowForm('collections', {}, 'تشكيلة جديدة', f({ sort: l.length + 1 })) : ''}${l.map((c) => rowForm('collections', c, esc(c.name_ar) + (c.visible ? '' : ' ' + badge('', 'مخفية')), f(c))).join('') || (adding('collections') ? '' : '<p class="empty">لا توجد تشكيلات بعد.</p>')}</section>`;
};
P.coupons = async () => {
  const l = await ok(sb.from('coupons').select('*').order('created_at', { ascending: false }));
  const f = (c) => F('الكود *', 'code', c.code, { ltr: 1 }) + SEL('النوع', 'kind', c.kind || 'percent', [['percent', 'نسبة مئوية'], ['fixed', 'مبلغ ثابت'], ['free_shipping', 'شحن مجاني']]) + F('القيمة', 'value', c.value, { num: 1 }) + F('الحد الأدنى للمنتجات', 'min_subtotal', c.min_subtotal ?? 0, { num: 1 }) + F('أقصى خصم (اختياري)', 'max_discount', c.max_discount, { num: 1 }) + F('عدد مرات الاستخدام (اختياري)', 'usage_limit', c.usage_limit, { num: 1 }) + F('يبدأ', 'starts_at', local(c.starts_at), { type: 'datetime-local' }) + F('ينتهي', 'ends_at', local(c.ends_at), { type: 'datetime-local' }) + C('لا يشمل المنتجات بسعر الجملة', 'exclude_wholesale', c.exclude_wholesale ?? true) + C('مفعّل', 'active', c.active ?? true);
  return head('أكواد الخصم', '<button class="btn" data-add="coupons">إضافة كود</button>') + `<section class="card">${adding('coupons') ? rowForm('coupons', {}, 'كود جديد', f({})) : ''}${l.map((c) => rowForm('coupons', c, `<bdi>${esc(c.code)}</bdi> <span class="muted">استُخدم ${c.used_count}</span>${c.active ? '' : ' ' + badge('', 'متوقف')}`, f(c))).join('') || (adding('coupons') ? '' : '<p class="empty">لا توجد أكواد بعد.</p>')}</section>`;
};
P.customers = async () => {
  const f = state.cf ||= { q: '', page: 0 }; let q = sb.from('customers').select('*,zone_orders:orders(total,status,payment_status)', { count: 'exact' }).order('last_order_at', { ascending: false }).range(f.page * 30, f.page * 30 + 29);
  const s = digits(f.q).replace(/[,()"\\%*]/g, ' ').trim(); if (s) q = q.or(`name.ilike.%${s}%,phone.ilike.%${s}%`); const { data, count, error } = await q; if (error) throw error; const zs = new Map((await zones()).map((z) => [z.code, z.name_ar]));
  return head('العملاء', '<button class="btn line" data-act="csvcustomers">تصدير CSV</button>') + `<form class="tools" data-live="cf">${F('بحث بالاسم أو الهاتف', 'q', f.q)}</form>${data.length ? `<div class="card"><table class="stack"><thead><tr><th>العميل</th><th>الهاتف</th><th>العنوان</th><th>الطلبات</th><th>مدفوع</th><th>آخر طلب</th></tr></thead><tbody>${data.map((c) => { const os = c.zone_orders.filter((o) => o.status !== 'cancelled'); return `<tr><td data-l="العميل">${esc(c.name)}</td><td data-l="الهاتف"><a dir="ltr" href="tel:${esc(c.phone)}">${esc(c.phone)}</a></td><td data-l="العنوان">${esc([zs.get(c.governorate), c.city].filter(Boolean).join('، '))}</td><td data-l="الطلبات">${os.length}</td><td data-l="مدفوع">${money(os.filter((o) => o.payment_status === 'paid').reduce((n, o) => n + +o.total, 0))}</td><td data-l="آخر طلب">${c.last_order_at ? when(c.last_order_at) : ''}</td></tr>`; }).join('')}</tbody></table></div>${pager(f, count, 30)}` : '<p class="empty">لا يوجد عملاء بعد.</p>'}`;
};
P.reports = async () => {
  const f = state.rf ||= { from: day(-29), to: day() }; if (f.from > f.to) [f.from, f.to] = [f.to, f.from]; const s = state.rep = await ok(sb.rpc('admin_stats', { from_date: f.from, to_date: f.to }));
  return head('التقارير') + `<form class="tools" data-live="rf">${F('من', 'from', f.from, { type: 'date' })}${F('إلى', 'to', f.to, { type: 'date' })}</form><div class="tiles"><div class="tile"><span>إجمالي المدفوع شامل الشحن</span><b>${money(s.revenue)}</b></div><div class="tile"><span>مبيعات المنتجات بعد الخصم</span><b>${money(s.product_revenue)}</b></div><div class="tile"><span>عدد الطلبات</span><b>${s.orders}</b></div></div>
  <section class="card"><div class="hd"><h2>المنتجات الأكثر مبيعًا</h2><button class="btn line" data-act="csvtop">تصدير CSV</button></div>${s.top_products.length ? `<div class="scroll"><table><thead><tr><th>المنتج</th><th>الكمية</th><th>منها جملة</th><th>المبيعات</th></tr></thead><tbody>${s.top_products.map((p) => `<tr><td>${esc(p.name_ar)}</td><td>${p.qty}</td><td>${p.wholesale_qty || 0}</td><td>${money(p.revenue)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">لا توجد مبيعات مدفوعة في هذه الفترة.</p>'}</section>
  <section class="card"><div class="hd"><h2>المبيعات اليومية</h2><button class="btn line" data-act="csvdaily">تصدير CSV</button></div><div class="scroll"><table><thead><tr><th>اليوم</th><th>الطلبات</th><th>المدفوع</th></tr></thead><tbody>${s.daily.filter((d) => d.orders).reverse().map((d) => `<tr><td>${d.day}</td><td>${d.orders}</td><td>${money(d.revenue)}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">لا توجد طلبات في هذه الفترة.</td></tr>'}</tbody></table></div></section>
  <section class="card"><div class="hd"><h2>المخزون</h2><button class="btn line" data-act="csvstock">تصدير كل المخزون CSV</button></div>${lowTable(s.low_stock)}</section>`;
};

/* محتوى الموقع */
P.homepage = async () => {
  const [secs, bs, an] = await Promise.all([ok(sb.from('home_sections').select('*').order('sort')), ok(sb.from('banners').select('*').order('sort')), setting('announcement')]);
  const NM = { hero: 'البنر الرئيسي', categories: 'الأقسام', new_arrivals: 'وصل حديثًا', best_sellers: 'الأكثر مبيعًا (المحدد من صفحة المنتج، ثم المبيعات الفعلية)', collections: 'التشكيلات المميزة', offers: 'العروض والتخفيضات', about: 'نبذة عن الشركة', info: 'الشحن والدفع', social: 'التواصل الاجتماعي' };
  const bf = (b) => ['title:العنوان', 'text:النص', 'button:نص الزر'].map((x) => { const [k, l] = x.split(':'); return F(l + ' بالعربية', k + '_ar', b[k + '_ar']) + F(l + ' بالإنجليزية', k + '_en', b[k + '_en'], { ltr: 1 }); }).join('') + F('رابط الزر', 'link', b.link, { ltr: 1, hint: 'مثل /c/accessories أو رابط كامل' }) + F('الترتيب', 'sort', b.sort ?? 0, { num: 1 }) + `<div>${IMG('صورة البنر للكمبيوتر (مربعة أو طولية، 1500 بكسل أو أكثر)', 'image_url', b.image_url)}</div><div>${IMG('صورة الموبايل (طولية 4:5، اختيارية)', 'mobile_image_url', b.mobile_image_url)}</div>` + C('ظاهر', 'visible', b.visible ?? true);
  return head('الصفحة الرئيسية للموقع') + `<section class="card"><h2>شريط الإعلان أعلى الموقع</h2><form data-form="set" data-k="announcement"><div class="g2">${F('النص بالعربية', 'text_ar', an.text_ar)}${F('النص بالإنجليزية', 'text_en', an.text_en, { ltr: 1 })}</div>${C('إظهار الشريط', 'visible', an.visible)}<button class="btn">حفظ</button></form></section>
  <section class="card"><div class="hd"><h2>البنرات</h2><button class="btn line" data-add="banners">إضافة بنر</button></div>${adding('banners') ? rowForm('banners', {}, 'بنر جديد', bf({ sort: bs.length + 1 })) : ''}${bs.map((b) => rowForm('banners', b, esc(b.title_ar || 'بنر') + (b.visible ? '' : ' ' + badge('', 'مخفي')), bf(b))).join('')}</section>
  <section class="card"><h2>أقسام الصفحة وترتيبها</h2>${secs.map((s, i) => `<details class="row"><summary><span class="mv"><button type="button" class="btn line sm" data-sec="${i},-1" aria-label="أعلى" ${i ? '' : 'disabled'}>↑</button><button type="button" class="btn line sm" data-sec="${i},1" aria-label="أسفل" ${i < secs.length - 1 ? '' : 'disabled'}>↓</button></span>${NM[s.type]} ${s.visible ? '' : badge('', 'مخفي')}</summary><div><form data-form="sec" data-t="${s.type}"><div class="g2">${s.type === 'hero' ? '' : F('العنوان بالعربية', 'title_ar', s.title_ar) + F('العنوان بالإنجليزية', 'title_en', s.title_en, { ltr: 1 }) + F('النص بالعربية', 'text_ar', s.text_ar, { area: 1, rows: 3 }) + F('النص بالإنجليزية', 'text_en', s.text_en, { area: 1, rows: 3, ltr: 1 })}</div>${s.type === 'about' ? IMG('صورة القسم', 'image_url', s.image_url) : ''}${C('ظاهر في الصفحة', 'visible', s.visible)}<button class="btn">حفظ</button></form></div></details>`).join('')}</section>`;
};
P.pages = async () => {
  const l = await ok(sb.from('pages').select('*').order('sort'));
  return head('الصفحات والسياسات') + `<p class="muted" style="margin-bottom:14px">الصفحة لا تظهر في الموقع إلا بعد كتابة محتواها وتفعيل «ظاهرة». للتنسيق: سطر فارغ بين الفقرات، و## قبل العنوان الفرعي، و- قبل عناصر القائمة. الرمز <bdi>{phone}</bdi> يعرض رقم الهاتف من «بيانات الشركة»، ويتغير معه.</p><section class="card">${l.map((p) => rowForm('pages', { ...p, id: p.slug }, esc(p.title_ar) + ' ' + (p.visible ? '' : badge('', 'غير منشورة')), F('العنوان بالعربية', 'title_ar', p.title_ar) + F('العنوان بالإنجليزية', 'title_en', p.title_en, { ltr: 1 }) + F('المحتوى بالعربية', 'body_ar', p.body_ar, { area: 1, rows: 12 }) + F('المحتوى بالإنجليزية', 'body_en', p.body_en, { area: 1, rows: 12, ltr: 1 }) + C('ظاهرة في الموقع', 'visible', p.visible), false)).join('')}</section>`;
};
P.shipping = async () => {
  const [zs, s] = await Promise.all([zones(), setting('shipping')]); state.zones = zs;
  return head('الشحن') + `<section class="card"><h2>الشحن المجاني</h2><form data-form="freeship">${C('تفعيل الشحن المجاني', 'free_enabled', s.free_enabled)}<div class="g2">${F('عند وصول قيمة المنتجات بعد الخصم إلى', 'free_threshold', s.free_threshold, { num: 1 })}</div><fieldset style="margin:14px 0"><span class="lbl">محافظات العرض (بدون اختيار = كل المحافظات)</span><div class="g3" style="gap:0 16px">${zs.map((z) => `<label class="chk"><input type="checkbox" data-z="${z.code}" ${(s.free_zones || []).includes(z.code) ? 'checked' : ''}><span>${esc(z.name_ar)}</span></label>`).join('')}</div></fieldset><button class="btn">حفظ</button></form></section>
  <section class="card"><h2>سعر الشحن لكل محافظة</h2><p class="hint">المحافظة بدون سعر لا تقبل طلبات. السعر 0 يعني شحنًا مجانيًا.</p><div class="tools" style="margin-top:12px"><label><span>تعبئة كل الخانات الفارغة بسعر</span><input id="fillv" inputmode="decimal"></label><button type="button" class="btn line" data-act="fill">تعبئة</button></div><form data-form="zones"><table class="stack"><thead><tr><th>المحافظة</th><th>السعر</th><th>مدة التوصيل</th><th>مفعّلة</th></tr></thead><tbody>${zs.map((z) => `<tr data-code="${z.code}"><td>${esc(z.name_ar)}</td><td data-l="السعر"><input name="fee" inputmode="decimal" value="${z.fee ?? ''}" aria-label="سعر ${esc(z.name_ar)}"></td><td data-l="مدة التوصيل"><input name="days" value="${esc(z.days)}" aria-label="مدة ${esc(z.name_ar)}"></td><td data-l="مفعّلة"><input type="checkbox" name="active" ${z.active ? 'checked' : ''} aria-label="تفعيل ${esc(z.name_ar)}"></td></tr>`).join('')}</tbody></table>${saveBar()}</form></section>`;
};
const TABS = { brand: 'الهوية والألوان', company: 'بيانات الشركة', social: 'التواصل الاجتماعي', payment: 'بيانات الدفع', wholesale: 'الجملة', seo: 'جوجل وMeta', texts: 'نصوص الموقع', account: 'الحساب' };
P.settings = async (tab = 'brand') => {
  const t = TABS[tab] ? tab : 'brand', s = t === 'account' ? {} : await setting(t); state.set = s; let b = '';
  if (t === 'brand') b = `<div class="g2">${F('اسم المتجر بالعربية', 'name_ar', s.name_ar)}${F('اسم المتجر بالإنجليزية', 'name_en', s.name_en, { ltr: 1 })}${F('الشعار بالعربية', 'tagline_ar', s.tagline_ar)}${F('الشعار بالإنجليزية', 'tagline_en', s.tagline_en, { ltr: 1 })}</div><div style="margin:18px 0">${IMG('اللوجو (بدون اختيار يظهر اللوجو الحالي)', 'logo_url', s.logo_url)}</div><div class="g3">${[['ivory', 'العاجي (الخلفية)'], ['burgundy', 'النبيتي (الأزرار)'], ['gold', 'الذهبي (اللمسات)'], ['champagne', 'الشامبين'], ['espresso', 'الإسبريسو (النص)']].map(([k, l]) => F(l, 'c_' + k, s.colors?.[k], { type: 'color' })).join('')}</div>`;
  if (t === 'company') b = `<div class="g2">${F('العنوان بالعربية', 'address_ar', s.address_ar)}${F('العنوان بالإنجليزية', 'address_en', s.address_en, { ltr: 1 })}${F('مواعيد العمل بالعربية', 'hours_ar', s.hours_ar)}${F('مواعيد العمل بالإنجليزية', 'hours_en', s.hours_en, { ltr: 1 })}${F('الهاتف', 'phone', s.phone, { ltr: 1 })}${F('البريد الإلكتروني', 'email', s.email, { ltr: 1, type: 'email' })}${F('رابط Google Maps', 'maps_url', s.maps_url, { ltr: 1, span: 1 })}</div>`;
  if (t === 'social') b = `<div class="g2">${F('Facebook', 'facebook', s.facebook, { ltr: 1, hint: 'الرابط كاملًا ويبدأ بـ https://' })}${F('Instagram', 'instagram', s.instagram, { ltr: 1, hint: 'الرابط كاملًا ويبدأ بـ https://' })}${F('رقم واتساب', 'whatsapp', s.whatsapp, { ltr: 1, hint: 'مثل 01xxxxxxxxx' })}</div>`;
  if (t === 'payment') b = `<p class="hint" style="margin-bottom:12px">تظهر هذه البيانات للعميل بعد تسجيل الطلب.</p><h2>InstaPay</h2>${C('مفعّل', 'i_enabled', s.instapay?.enabled)}<div class="g3">${F('عنوان InstaPay أو رقم الهاتف', 'i_account', s.instapay?.account, { ltr: 1 })}${F('الاسم', 'i_name', s.instapay?.name)}${F('رابط الدفع (اختياري)', 'i_link', s.instapay?.link, { ltr: 1 })}</div><h2 style="margin-top:24px">Vodafone Cash</h2>${C('مفعّل', 'v_enabled', s.vodafone_cash?.enabled)}<div class="g3">${F('رقم المحفظة', 'v_account', s.vodafone_cash?.account, { ltr: 1 })}${F('الاسم', 'v_name', s.vodafone_cash?.name)}</div><div class="g2" style="margin-top:18px">${F('ملاحظة للعميل بالعربية', 'note_ar', s.note_ar)}${F('ملاحظة للعميل بالإنجليزية', 'note_en', s.note_en, { ltr: 1 })}</div>`;
  if (t === 'wholesale') b = SEL('طريقة حساب كمية الجملة', 'scope', s.scope, [['product', 'كل ألوان ومقاسات المنتج الواحد تُجمع معًا'], ['variant', 'كل لون ومقاس يُحسب وحده']]) + '<p class="hint">في الحالتين لا تُجمع كميات المنتجات المختلفة.</p>';
  if (t === 'seo') b = `<div class="g2">${F('عنوان الموقع بالعربية', 'title_ar', s.title_ar)}${F('عنوان الموقع بالإنجليزية', 'title_en', s.title_en, { ltr: 1 })}${F('الوصف بالعربية', 'desc_ar', s.desc_ar, { area: 1, rows: 3 })}${F('الوصف بالإنجليزية', 'desc_en', s.desc_en, { area: 1, rows: 3, ltr: 1 })}${F('رمز Google Search Console', 'google_verification', s.google_verification, { ltr: 1, hint: 'قيمة content من وسم التحقق' })}${F('رقم Meta Pixel', 'pixel_id', s.pixel_id, { ltr: 1, hint: 'لا يعمل إلا بعد موافقة الزائر' })}</div><div style="margin-top:16px">${IMG('صورة المشاركة على السوشيال ميديا', 'image_url', s.image_url)}</div><p class="hint" style="margin-top:10px">تظهر تغييرات هذا القسم في نتائج البحث ومعاينة الروابط بعد التحديث التلقائي التالي لملفات SEO.</p>`;
  if (t === 'texts') b = `<p class="hint" style="margin-bottom:12px">يمكن ترك الخانة كما هي. الأقواس مثل {n} و{p} يضع الموقع مكانها الرقم أو السعر.</p><div class="g2">${Object.entries(TEXTS).map(([k, [a, e]]) => F(esc(a), k + '|ar', s[k]?.ar || a) + F(esc(e), k + '|en', s[k]?.en || e, { ltr: 1 })).join('')}</div>`;
  if (t === 'account') b = `<p>${esc(me.email)}</p><div class="g2" style="margin-top:14px">${F('كلمة المرور الجديدة', 'pw', '', { type: 'password', at: 'autocomplete="new-password" minlength="10"', hint: '10 أحرف على الأقل' })}${F('تأكيد كلمة المرور', 'pw2', '', { type: 'password', at: 'autocomplete="new-password"' })}</div>`;
  return head('الإعدادات') + `<nav class="tools" aria-label="الإعدادات">${Object.entries(TABS).map(([k, l]) => `<a class="btn ${k === t ? '' : 'line'}" style="flex:none" href="#settings/${k}">${l}</a>`).join('')}</nav><form class="card" data-form="settings" data-k="${t}">${b}${saveBar()}</form>`;
};

/* ---------- حفظ النماذج ---------- */
const url = (v, l) => { if (v && !/^https?:\/\//i.test(v)) throw new Error(`${l}: الرابط يبدأ بـ https://`); return v; };
/* يقبل كود رسالة Supabase مع البريد، أو رابط الرسالة كما هو (دون فتحه)، أو عنوان الصفحة التي فتحها الرابط */
async function useRecovery(text, email) {
  const code = digits(text).replace(/[\s\u200e\u200f-]/g, '');
  if (/^\d+$/.test(code)) {
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('يرجى كتابة البريد الإلكتروني في الخانة الأولى.');
    if (code.length < 6) throw new Error('الكود ناقص. يرجى كتابة كل الأرقام الموجودة في الرسالة.');
    return ok(sb.auth.verifyOtp({ email, token: code, type: 'recovery' }));
  }
  let u; try { u = new URL(text.trim()); if (/(^|\.)google\./.test(u.hostname) && u.searchParams.get('q')) u = new URL(u.searchParams.get('q')); } catch { throw new Error('يرجى كتابة الكود بالأرقام، أو لصق الرابط كاملًا كما هو في الرسالة.'); }
  const h = new URLSearchParams(u.hash.slice(1)), token = u.searchParams.get('token_hash') || u.searchParams.get('token');
  if (h.get('error_description')) throw new Error('otp expired');
  if (h.get('access_token') && h.get('type') === 'recovery') return ok(sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') }));
  if (!token || u.searchParams.get('type') !== 'recovery') throw new Error('هذا ليس رابط تغيير كلمة المرور.');
  return ok(sb.auth.verifyOtp({ token_hash: token, type: 'recovery' }));
}
async function setPassword(f) {
  const a = f.pw.value, b = f.pw2.value;
  if (a !== a.trim()) throw new Error('يرجى حذف المسافة من أول كلمة المرور أو آخرها.'); if (a.length < 10) throw new Error('كلمة المرور 10 أحرف على الأقل.'); if (a !== b) throw new Error('كلمتا المرور غير متطابقتين.');
  await ok(sb.auth.updateUser({ password: a }));
}
const FORMS = {
  async forgot(f) { const { email } = vals(f); await ok(sb.auth.resetPasswordForEmail(email, location.protocol.startsWith('http') ? { redirectTo: location.origin + location.pathname } : {})); toast('إذا كان الحساب موجودًا فستصل الرسالة خلال دقائق.'); },
  async recover(f) { await useRecovery(f.link.value, $('[data-form=forgot] [name=email]').value.trim()); f.reset(); newPassword(); },
  async newpw(f) { await setPassword(f); toast('تم تغيير كلمة المرور'); await start(); },
  async login(f) { const d = vals(f); await ok(sb.auth.signInWithPassword({ email: d.email, password: f.password.value })); await start(); },
  product: saveProduct,
  async status(f) {
    const d = vals(f), o = state.order; if (d.status === o.status) return toast('الحالة لم تتغير', true);
    if (d.status === 'cancelled' && !await ask('إلغاء الطلب يعيد كمياته إلى المخزون. هل يتم الإلغاء؟', 'إلغاء الطلب')) return;
    await ok(sb.rpc('admin_set_order_status', { order_id: o.id, new_status: d.status, note: d.note })); toast('تم تحديث الحالة'); render();
  },
  async onote(f) { await ok(sb.from('orders').update({ admin_note: vals(f).admin_note }).eq('id', state.order.id)); toast('تم الحفظ'); },
  async row(f) {
    const t = f.dataset.t, id = f.dataset.id, d = ROW[t](vals(f)), key = t === 'pages' ? 'slug' : 'id';
    if (t === 'pages' && d.visible && !d.body_ar) throw new Error('يرجى كتابة المحتوى بالعربية قبل إظهار الصفحة.');
    const r = await ok(id ? sb.from(t).update(d).eq(key, id).select().single() : sb.from(t).insert(d).select().single());
    if (t === 'collections') { await ok(sb.from('collection_products').delete().eq('collection_id', r.id)); const l = $$('[data-pick-p]:checked', f).map((x, i) => ({ collection_id: r.id, product_id: x.dataset.pickP, sort: i })); if (l.length) await ok(sb.from('collection_products').insert(l)); }
    state.add = null; toast('تم الحفظ'); render();
  },
  async sec(f) { await ok(sb.from('home_sections').update(vals(f)).eq('type', f.dataset.t).select().single()); toast('تم الحفظ'); render(); },
  async set(f) { await saveSetting(f.dataset.k, vals(f)); toast('تم الحفظ'); },
  async freeship(f) { const d = vals(f), th = num(d.free_threshold); if (d.free_enabled && th == null) throw new Error('يرجى كتابة قيمة الطلب المطلوبة للشحن المجاني (0 = كل الطلبات).'); await saveSetting('shipping', { free_enabled: d.free_enabled, free_threshold: th, free_zones: $$('[data-z]:checked', f).map((x) => x.dataset.z) }); toast('تم الحفظ'); },
  async zones(f) { const l = $$('tr[data-code]', f).map((r) => ({ ...state.zones.find((z) => z.code === r.dataset.code), fee: num($('[name=fee]', r).value), days: $('[name=days]', r).value.trim(), active: $('[name=active]', r).checked })); await ok(sb.from('shipping_zones').upsert(l)); toast('تم حفظ أسعار الشحن'); },
  async settings(f) {
    const k = f.dataset.k, d = vals(f); let v = d;
    if (k === 'account') { await setPassword(f); f.reset(); return toast('تم تغيير كلمة المرور'); }
    if (k === 'brand') { const colors = {}; for (const x in d) if (x.startsWith('c_')) colors[x.slice(2)] = d[x]; v = { name_ar: d.name_ar, name_en: d.name_en, tagline_ar: d.tagline_ar, tagline_en: d.tagline_en, logo_url: d.logo_url, colors }; }
    if (k === 'social') { url(d.facebook, 'Facebook'); url(d.instagram, 'Instagram'); d.whatsapp = digits(d.whatsapp); }
    if (k === 'company') url(d.maps_url, 'Google Maps');
    if (k === 'payment') { url(d.i_link, 'رابط الدفع'); if ((d.i_enabled && !d.i_account) || (d.v_enabled && !d.v_account)) throw new Error('يرجى كتابة رقم أو عنوان الحساب قبل التفعيل.'); v = { instapay: { enabled: d.i_enabled, account: digits(d.i_account), name: d.i_name, link: d.i_link }, vodafone_cash: { enabled: d.v_enabled, account: digits(d.v_account), name: d.v_name }, note_ar: d.note_ar, note_en: d.note_en }; }
    if (k === 'texts') { v = {}; for (const x in d) { const [n, l] = x.split('|'), def = TEXTS[n][l === 'ar' ? 0 : 1]; if (d[x] && d[x] !== def) (v[n] ||= {})[l] = d[x]; } }
    await saveSetting(k, v); toast('تم الحفظ');
  }
};
const ACT = {
  async payok() { const n = await ask(`تأكيد وصول ${money(state.order.total)} عن طريق ${PM[state.order.payment_method]}؟`, 'نعم، وصل المبلغ', 'رقم العملية أو ملاحظة (اختياري)'); if (n === null) return; await ok(sb.rpc('admin_review_payment', { order_id: state.order.id, approve: true, note: n })); toast('تم تأكيد الدفع'); render(); },
  async payno() { const n = await ask('سيظهر للعميل أن التحويل لم يتأكد ويمكنه إرسال إيصال آخر.', 'رفض الدفع', 'السبب (ملاحظة داخلية)'); if (n === null) return; await ok(sb.rpc('admin_review_payment', { order_id: state.order.id, approve: false, note: n })); toast('تم رفض الدفع'); render(); },
  async delp() { if (!await ask('سيُحذف المنتج وصوره نهائيًا. الطلبات القديمة تبقى كما هي. الإخفاء متاح من خانة «ظاهر في الموقع».', 'حذف نهائي')) return; await ok(sb.from('products').delete().eq('id', state.p.id)); await dropFiles(state.was); dirty = false; toast('تم حذف المنتج'); location.hash = 'products'; },
  async togglep(b) { await ok(sb.from('products').update({ visible: b.dataset.v !== 'true' }).eq('id', b.dataset.id)); render(); },
  async delrow(b) { const f = b.closest('form'); if (!await ask('هل يتم الحذف نهائيًا؟', 'حذف')) return; await ok(sb.from(f.dataset.t).delete().eq('id', f.dataset.id)); toast('تم الحذف'); render(); },
  addv() { state.p.variants.push(blankV()); $('#vars').innerHTML = varsHtml(); dirty = true; },
  fill() { const v = digits($('#fillv').value); if (!v) return; $$('[name=fee]').forEach((i) => { if (!i.value) i.value = v; }); dirty = true; },
  async csvorders() { const l = await all(() => sb.from('orders').select('*,zone:shipping_zones(name_ar),items:order_items(name_ar,sku,color_ar,size,qty,unit_price,is_wholesale)').order('created_at', { ascending: false }).order('id')); csv('orders', [['رقم الطلب', 'التاريخ', 'الحالة', 'الدفع', 'الطريقة', 'الاسم', 'الهاتف', 'المحافظة', 'المدينة', 'العنوان', 'المنتجات', 'قيمة المنتجات', 'الخصم', 'الكود', 'الشحن', 'الإجمالي', 'ملاحظات العميل'], ...l.map((o) => [o.number, when(o.created_at), ST(o.status), PAY[o.payment_status], PM[o.payment_method], o.customer_name, o.phone, o.zone?.name_ar, o.city, o.address, o.items.map((i) => `${i.name_ar} ${[i.color_ar, i.size].filter(Boolean).join(' ')} [${i.sku}] × ${i.qty} @ ${i.unit_price}${i.is_wholesale ? ' جملة' : ''}`).join(' | '), o.subtotal, o.discount, o.coupon_code, o.shipping, o.total, o.notes])]); },
  async csvcustomers() { const zs = new Map((await zones()).map((z) => [z.code, z.name_ar])), l = await all(() => sb.from('customers').select('*').order('created_at').order('id')); csv('customers', [['الاسم', 'الهاتف', 'المحافظة', 'المدينة', 'العنوان', 'آخر طلب'], ...l.map((c) => [c.name, c.phone, zs.get(c.governorate), c.city, c.address, c.last_order_at ? when(c.last_order_at) : ''])]); },
  async csvstock() { const l = await all(() => sb.from('product_variants').select('sku,color_ar,size,stock,active,p:products(name_ar,sku,retail_price,wholesale_price,wholesale_min_qty,visible)').order('id')); csv('stock', [['المنتج', 'كود المنتج', 'كود الصنف', 'اللون', 'المقاس', 'المخزون', 'قطاعي', 'جملة', 'الحد الأدنى للجملة', 'ظاهر'], ...l.map((v) => [v.p.name_ar, v.p.sku, v.sku, v.color_ar, v.size, v.stock, v.p.retail_price, v.p.wholesale_price, v.p.wholesale_min_qty, v.active && v.p.visible ? 'نعم' : 'لا'])]); },
  csvtop() { csv('top-products', [['المنتج', 'الكمية', 'منها جملة', 'المبيعات'], ...state.rep.top_products.map((p) => [p.name_ar, p.qty, p.wholesale_qty || 0, p.revenue])]); },
  csvdaily() { csv('daily-sales', [['اليوم', 'الطلبات', 'المدفوع'], ...state.rep.daily.map((d) => [d.day, d.orders, d.revenue])]); },
  menu() { $('.side').classList.toggle('on'); },
  forgot() { forgot($('.login [name=email]')?.value.trim()); },
  tologin() { login(); },
  async logout() { await sb.auth.signOut(); location.hash = ''; login(); }
};

/* ---------- الأحداث ---------- */
async function guard(el, fn) { if (el) el.disabled = true; try { await fn(); } catch (e) { console.error(e); toast(why(e), true); } finally { if (el) el.disabled = false; } }
addEventListener('submit', (e) => { const f = e.target; if (f.method === 'dialog') return; e.preventDefault(); const n = f.dataset.form; if (n) guard(e.submitter, async () => { await FORMS[n](f); if (n !== 'login') dirty = false; }); });
addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.act) return guard(d.act === 'menu' ? null : b, () => ACT[d.act](b));
  if (d.add) { state.add = state.add === d.add ? null : d.add; return render(); }
  if (d.page) { const f = { orders: state.of, products: state.pf, customers: state.cf }[location.hash.slice(1).split('/')[0]]; f.page += +d.page; return render(); }
  if ('clearimg' in d) { const u = b.closest('[data-up]'); $('[type=hidden]', u).value = ''; $('img', u).hidden = true; b.hidden = true; dirty = true; return; }
  if (d.mm) { const [i, s] = d.mm.split(',').map(Number), m = state.p.media;[m[i], m[i + s]] = [m[i + s], m[i]]; dirty = true; $('#media').innerHTML = mediaHtml(); return; }
  if (d.mx || d.vx) return guard(null, async () => {
    const l = d.mx ? state.p.media : state.p.variants, x = l[+(d.mx || d.vx)];
    if (x.id && !await ask(d.mx ? 'ستُحذف هذه الصورة من المنتج عند الضغط على حفظ.' : 'سيُحذف هذا الصف ومخزونه عند الضغط على حفظ. لإيقاف بيعه فقط تكفي إزالة علامة «متاح».', 'حذف')) return;
    if (x.id) state.gone[d.mx ? 'm' : 'v'].push(x.id);
    l.splice(l.indexOf(x), 1); dirty = true; if (d.mx) $('#media').innerHTML = mediaHtml(); else $('#vars').innerHTML = varsHtml();
  });
  if (d.sec) { e.preventDefault(); guard(b, async () => { const l = await ok(sb.from('home_sections').select('*').order('sort')), [i, s] = d.sec.split(',').map(Number);[l[i], l[i + s]] = [l[i + s], l[i]]; await ok(sb.from('home_sections').upsert(l.map((x, j) => ({ ...x, sort: j + 1 })))); render(); }); }
});
addEventListener('input', (e) => {
  const x = e.target, d = x.dataset, live = x.closest('[data-live]');
  if (live) { clearTimeout(live.t); live.t = setTimeout(async () => { Object.assign(state[live.dataset.live], vals(live), { page: 0 }); const n = x.name, p = x.selectionStart; await render(); const y = $(`[data-live] [name=${n}]`); y?.focus(); try { y.setSelectionRange(p, p); } catch { /* حقل بلا مؤشر */ } }, 350); return; }
  if (x.closest('.login') || x.id === 'fillv') return; dirty = true;
  if (d.v) { const [i, k] = d.v.split(','), v = state.p.variants[i]; if (k === 'stock' && v.id && v.was === undefined) v.was = v.stock; v[k] = x.type === 'checkbox' ? x.checked : x.value; }
  if (d.mc) state.p.media[d.mc].color_ar = x.value;
});
addEventListener('change', (e) => {
  const x = e.target;
  if (x.dataset.v?.endsWith('color_ar')) $('#media').innerHTML = mediaHtml();
  if ('pick' in x.dataset && x.files[0]) guard(x, async () => { toast('جارٍ رفع الصورة'); const u = await put(await toWebp(x.files[0], 2200), 'site'), w = x.closest('[data-up]'); $('[type=hidden]', w).value = u; const im = $('img', w); im.src = u; im.hidden = false; $('[data-clearimg]', w).hidden = false; x.value = ''; dirty = true; toast('تم رفع الصورة. يرجى الضغط على حفظ.'); });
  if ('media' in x.dataset) guard(x, async () => {
    const fs = [...x.files], st = $('#mst');
    for (const [i, f] of fs.entries()) {
      st.textContent = `جارٍ رفع ${i + 1} من ${fs.length}`;
      try {
        if (f.type.startsWith('video/')) { if (f.size > 50 * 1048576) throw new Error(`الفيديو ${f.name} أكبر من 50 ميجابايت.`); state.p.media.push({ kind: 'video', url: await put(f, 'products'), thumb_url: '', color_ar: '' }); }
        else { const [a, b] = await Promise.all([toWebp(f, 1600), toWebp(f, 700)]); const [u, t] = await Promise.all([put(a, 'products'), put(b, 'products')]); state.p.media.push({ kind: 'image', url: u, thumb_url: t, color_ar: '' }); }
      } catch (er) { toast(why(er), true); }
      $('#media').innerHTML = mediaHtml(); dirty = true;
    }
    st.textContent = 'اكتمل الرفع. يرجى حفظ المنتج.'; x.value = '';
  });
});
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
let lastHash = '';
addEventListener('hashchange', async () => { if (!me || location.hash === lastHash) return; if (dirty && !await ask('توجد تعديلات لم تُحفظ. هل يتم الخروج بدون حفظ؟', 'خروج بدون حفظ')) { history.replaceState({}, '', lastHash || '#home'); return; } dirty = false; state.add = null; render(true); });

/* ---------- الهيكل والدخول ---------- */
let rs = 0;
async function render(fresh) {
  const my = ++rs, [pg, arg] = (location.hash.slice(1) || 'home').split('/'), k = P[pg] ? pg : 'home'; lastHash = location.hash;
  const m = $('main'), y = scrollY; $('.side').classList.remove('on');
  if (fresh) m.innerHTML = '<p class="empty">جارٍ التحميل</p>';
  $$('.side a').forEach((a) => a.hash === '#' + k ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  try { const h = await P[k](arg); if (my !== rs) return; const open = $$('details[open] form[data-id]', m).map((f) => f.dataset.id).filter(Boolean); m.innerHTML = h; if (!fresh) open.forEach((i) => { const d = $(`form[data-id="${CSS.escape(i)}"]`)?.closest('details'); if (d) d.open = true; }); scrollTo(0, fresh ? 0 : y); }
  catch (e) { console.error(e); if (my === rs) m.innerHTML = `<p class="empty">${esc(why(e))}</p>`; }
  const { count } = await sb.from('orders').select('id', { count: 'exact', head: true }).eq('payment_status', 'review').neq('status', 'cancelled'); const b = $('#rv'); if (b) { b.textContent = count || ''; b.hidden = !count; }
}
function login(msg = '') { me = null; $('#app').innerHTML = `<div class="login"><form data-form="login"><img src="../assets/img/logo-160.webp" width="112" height="112" alt=""><h1>لوحة التحكم</h1>${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}${F('البريد الإلكتروني', 'email', '', { type: 'email', ltr: 1, req: 1, at: 'autocomplete="username"' })}${F('كلمة المرور', 'password', '', { type: 'password', ltr: 1, req: 1, at: 'autocomplete="current-password"' })}<button class="btn">دخول</button><button type="button" class="btn line" data-act="forgot">نسيت كلمة المرور</button></form></div>`; }
const LOGO = '<img src="../assets/img/logo-160.webp" width="112" height="112" alt="">';
function forgot(email = '') {
  $('#app').innerHTML = `<div class="login"><div class="stack2">${LOGO}<h1>تغيير كلمة المرور</h1><form data-form="forgot">${F('البريد الإلكتروني', 'email', email, { type: 'email', ltr: 1, req: 1, at: 'autocomplete="username"' })}<button class="btn">إرسال رسالة إلى البريد</button></form>
    <form data-form="recover"><p class="hint">الرسالة وصلت من قبل؟ يُكتب البريد بالأعلى والكود هنا مباشرة، بدون إرسال رسالة جديدة.</p>${F('الكود من آخر رسالة (أو الرابط)', 'link', '', { ltr: 1, req: 1, at: 'autocomplete="one-time-code"' })}<button class="btn">متابعة</button></form><button type="button" class="btn line" data-act="tologin">رجوع للدخول</button></div></div>`;
}
function newPassword() { $('#app').innerHTML = `<div class="login"><form data-form="newpw">${LOGO}<h1>كلمة مرور جديدة</h1>${F('كلمة المرور الجديدة', 'pw', '', { type: 'password', ltr: 1, req: 1, at: 'autocomplete="new-password"', hint: '10 أحرف على الأقل' })}${F('تأكيد كلمة المرور', 'pw2', '', { type: 'password', ltr: 1, req: 1, at: 'autocomplete="new-password"' })}<button class="btn">حفظ ودخول</button></form></div>`; }
async function start() {
  const { data } = await sb.auth.getUser(); if (!data?.user) return login();
  if (!(await sb.from('admin_users').select('user_id').maybeSingle()).data) { await sb.auth.signOut(); return login('هذا الحساب ليس له صلاحية الإدارة.'); }
  me = data.user; const br = await setting('brand').catch(() => ({}));
  $('#app').innerHTML = `<div class="mbar"><span>لوحة التحكم</span><button data-act="menu">القائمة</button></div><div class="lay"><nav class="side" aria-label="القائمة"><div class="b"><img src="${esc(br.logo_url || '../assets/img/logo-160.webp')}" width="48" height="48" alt="">${esc(br.name_ar || '2M COLLECTION')}</div>${NAV.map((n) => n ? `<a href="#${n[0]}">${n[1]}${n[0] === 'orders' ? '<i id="rv" hidden></i>' : ''}</a>` : '<hr>').join('')}<hr><a href="../" target="_blank">فتح الموقع</a><button data-act="logout">تسجيل الخروج</button></nav><main></main></div>`;
  render(true);
}
if (!cfg.supabaseUrl) $('#app').innerHTML = '<div class="login"><p>لم يتم ربط قاعدة البيانات بعد (ملف config.js).</p></div>';
else { const recovering = /[#&]type=recovery\b/.test(location.hash); sb = createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { storageKey: '2m-admin' } }); sb.auth.getSession().then(({ data }) => recovering && data.session ? newPassword() : start()); }
