/* اختبارات الأسعار والطلبات والحماية. تعمل على قاعدة اختبار محلية فقط (supabase start)، ولا تُشغَّل على قاعدة المتجر الحقيقية. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const U = 'http://127.0.0.1:54321', PK = process.env.PK, SK = process.env.SK;
const call = async (key, method, path, body, token, extra = {}) => { const r = await fetch(U + path, { method, headers: { apikey: key, ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body && !(body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}), Prefer: 'return=representation', ...extra }, body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j }; };
const login = async (email) => (await call(PK, 'POST', '/auth/v1/token?grant_type=password', { email, password: 'Test-pass-12345' })).j.access_token;
const admin = await login('admin@test.local'), other = await login('other@test.local');
const A = (m, p, b) => call(PK, m, '/rest/v1/' + p, b, admin), anon = (m, p, b, h) => call(PK, m, '/rest/v1/' + p, b, null, h);
let ip = 0; const newIp = () => ({ 'x-forwarded-for': `10.9.${ip >> 8}.${ip++ & 255}` });
const cat = (await A('GET', 'categories?slug=eq.rings')).j[0].id, run = Date.now().toString(36).toUpperCase();
async function product(n, o = {}, variants = [{ size: '', color_ar: '', stock: 50 }]) {
  const sku = `T${run}-${n}`; const r = await A('POST', 'rpc/admin_save_product', { p: { id: null, slug: sku.toLowerCase(), sku, name_ar: 'منتج اختبار ' + n, name_en: '', desc_ar: '', desc_en: '', category_id: cat, retail_price: 100, sale_price: null, wholesale_price: 70, wholesale_min_qty: 6, featured: false, visible: true, ...o, variants: variants.map((v, i) => ({ id: null, sku: `${sku}-${i}`, color_en: '', color_hex: '', stock_was: 0, active: true, ...v })), media: [] } });
  assert.equal(r.s, 200, JSON.stringify(r.j)); const v = (await A('GET', `product_variants?product_id=eq.${r.j}&order=sort`)).j; return { id: r.j, v: v.map((x) => x.id) };
}
await A('PATCH', 'shipping_zones?code=eq.giza', { fee: null }); await A('PATCH', 'shipping_zones?code=eq.cairo', { fee: 55 }); await A('PATCH', 'shipping_zones?code=eq.aswan', { fee: 90.5 });
await A('PATCH', 'settings?key=eq.payment', { value: { instapay: { enabled: true, account: 'test@instapay', name: '' }, vodafone_cash: { enabled: false, account: '' } } });
const quote = async (items, governorate, coupon) => (await anon('POST', 'rpc/quote_order', { items: items.map(([variant_id, qty]) => ({ variant_id, qty })), governorate, coupon })).j;
let ph = 10000000 + Math.floor(Math.random() * 8e7); const phone = () => '010' + ph++;
const order = (items, total, o = {}, h = newIp()) => anon('POST', 'rpc/place_order', { payload: { name: 'عميل اختبار', phone: phone(), governorate: 'cairo', city: 'مدينة نصر', address: 'شارع الاختبار رقم 1', payment_method: 'instapay', idempotency_key: randomUUID(), expected_total: String(total), items: items.map(([variant_id, qty]) => ({ variant_id, qty })), ...o } }, h);
const stock = async (id) => (await A('GET', 'product_variants?id=eq.' + id)).j[0].stock;

test('سعر الجملة عند الحد الأدنى لنفس القطعة فقط', async () => {
  const a = await product('A', {}, [{ size: '6', color_ar: '', stock: 50 }, { size: '7', color_ar: '', stock: 50 }]), b = await product('B');
  assert.equal((await quote([[a.v[0], 5]])).subtotal, 500); assert.equal((await quote([[a.v[0], 6]])).subtotal, 420);
  assert.equal((await quote([[a.v[0], 5], [b.v[0], 5]])).subtotal, 1000, 'لا تُجمع المنتجات المختلفة');
  assert.equal((await quote([[a.v[0], 3], [a.v[1], 3]])).subtotal, 420, 'مقاسات نفس المنتج تُجمع');
  await A('PATCH', 'settings?key=eq.wholesale', { value: { scope: 'variant' } }); assert.equal((await quote([[a.v[0], 3], [a.v[1], 3]])).subtotal, 600); await A('PATCH', 'settings?key=eq.wholesale', { value: { scope: 'product' } });
  assert.equal((await quote([[a.v[0], 3], [a.v[0], 3]])).subtotal, 420, 'تكرار السطر يُجمع');
});
test('العرض والخصم والشحن', async () => {
  const s = await product('S', { sale_price: 60 }); let q = await quote([[s.v[0], 6]]); assert.equal(q.subtotal, 360, 'العرض أرخص من الجملة'); assert.equal(q.lines[0].is_wholesale, false);
  const old = await product('SX', { sale_price: 60, sale_ends: '2020-01-01T00:00:00Z' }); assert.equal((await quote([[old.v[0], 1]])).subtotal, 100);
  const code = 'C' + run; await A('POST', 'coupons', { code, kind: 'percent', value: 10, min_subtotal: 200 }); const p = await product('P');
  assert.equal((await quote([[p.v[0], 1]], 'cairo', code)).coupon_error, 'coupon_min'); q = await quote([[p.v[0], 3]], 'cairo', code.toLowerCase()); assert.deepEqual([q.discount, q.shipping, q.total], [30, 55, 325]);
  assert.equal((await quote([[p.v[0], 6]], 'cairo', code)).coupon_error, 'coupon_no_wholesale');
  assert.equal((await quote([[p.v[0], 1]], 'giza')).zone_error, 'zone_unavailable', 'محافظة بلا سعر'); assert.equal((await quote([[p.v[0], 1]], 'aswan')).total, 190.5);
  await A('PATCH', 'settings?key=eq.shipping', { value: { free_enabled: true, free_threshold: 300, free_zones: ['cairo'] } });
  assert.equal((await quote([[p.v[0], 3]], 'cairo')).total, 300); assert.equal((await quote([[p.v[0], 2]], 'cairo')).shipping, 55); assert.equal((await quote([[p.v[0], 3]], 'aswan')).shipping, 90.5);
  await A('PATCH', 'settings?key=eq.shipping', { value: { free_enabled: false, free_zones: [] } });
});
test('رفض التلاعب بالسعر والبيانات الناقصة', async () => {
  const p = await product('X'); const no = async (r, m) => { r = await r; assert.notEqual(r.s, 200); assert.equal(r.j.message, m); };
  await no(order([[p.v[0], 1]], 1), 'price_changed'); await no(order([[p.v[0], 1]], 155, { phone: '123' }), 'bad_phone'); await no(order([[p.v[0], 1]], 155, { payment_method: 'cod' }), 'bad_payment'); await no(order([[p.v[0], 1]], 155, { payment_method: 'vodafone_cash' }), 'bad_payment');
  await no(order([[p.v[0], 1]], 155, { governorate: 'giza' }), 'zone_unavailable'); await no(order([[p.v[0], -1]], 155), 'bad_items'); await no(order([[p.v[0], 51]], 1), 'stock_changed'); await no(order([['x', 1]], 1), 'bad_items'); await no(order([], 1), 'bad_items');
  await no(order([[p.v[0], 1]], 155, { address: '' }), 'bad_address'); assert.equal(await stock(p.v[0]), 50);
  const r = await order([[p.v[0], 1]], 155, { total: 1, subtotal: 1, status: 'delivered', payment_status: 'paid' }); assert.equal(r.j.total, 155); assert.equal(r.j.status, 'new'); assert.equal(r.j.payment_status, 'unpaid');
});
test('منع الطلب المكرر والبيع فوق المخزون', async () => {
  const p = await product('D', { wholesale_price: null, wholesale_min_qty: null }, [{ size: '', color_ar: '', stock: 3 }]), k = randomUUID(), f = phone();
  const same = await Promise.all([1, 2, 3].map(() => order([[p.v[0], 1]], 155, { idempotency_key: k, phone: f }))); assert.equal(new Set(same.map((r) => r.j.number)).size, 1); assert.equal(await stock(p.v[0]), 2);
  assert.equal((await order([[p.v[0], 1]], 155, { phone: f })).j.message, 'duplicate_order');
  const race = await Promise.all(Array.from({ length: 8 }, () => order([[p.v[0], 1]], 155))); assert.equal(race.filter((r) => r.s === 200).length, 2); assert.equal(await stock(p.v[0]), 0);
});
test('حد الطلبات لكل هاتف وعنوان', async () => {
  const p = await product('L'), f = phone(); for (let i = 1; i <= 5; i++) assert.equal((await order([[p.v[0], i]], 100 * i + 55, { phone: f })).s, 200); assert.equal((await order([[p.v[0], 4], ], 455, { phone: f })).j.message, 'too_many_orders');
});
test('متابعة الطلب لا تكشف بيانات العميل', async () => {
  const p = await product('T'), f = phone(), o = (await order([[p.v[0], 1]], 155, { phone: f })).j; const h = newIp();
  const ok = (await anon('POST', 'rpc/track_order', { order_number: o.number.toLowerCase(), phone: '+2' + f }, h)).j; assert.equal(ok.number, o.number); assert.ok(!JSON.stringify(ok).includes('شارع') && !JSON.stringify(ok).includes(f));
  assert.equal((await anon('POST', 'rpc/track_order', { order_number: o.number, phone: '01000000000' }, h)).j.error, 'not_found'); let last; for (let i = 0; i < 16; i++) last = (await anon('POST', 'rpc/track_order', { order_number: 'X', phone: '0' }, h)).j; assert.equal(last.error, 'too_many');
});
test('RLS: الزائر والحساب العادي لا يصلان للبيانات الخاصة', async () => {
  for (const t of [null, other]) {
    for (const x of ['orders', 'customers', 'order_items', 'order_events', 'payment_receipts', 'coupons', 'admin_users']) { const r = await call(PK, 'GET', '/rest/v1/' + x, null, t); assert.ok(r.s >= 400 || r.j.length === 0, x); }
    for (const [m, x, b] of [['PATCH', 'products?sku=not.is.null', { retail_price: 1 }], ['PATCH', 'product_variants?stock=gte.0', { stock: 999 }], ['PATCH', 'settings?key=eq.payment', { value: {} }], ['DELETE', 'products?sku=not.is.null'], ['PATCH', 'orders?total=gte.0', { admin_note: 'x' }], ['POST', 'coupons', { code: 'HACK', kind: 'percent', value: 100 }], ['POST', 'admin_users', { user_id: randomUUID() }], ['POST', 'orders', { number: 'x' }]]) { const r = await call(PK, m, '/rest/v1/' + x, b, t); assert.ok(r.s >= 400 || (Array.isArray(r.j) && r.j.length === 0), `${m} ${x} ${r.s}`); }
    for (const [x, b] of [['admin_stats', { from_date: '2026-01-01', to_date: '2026-01-02' }], ['admin_set_order_status', { order_id: randomUUID(), new_status: 'confirmed' }], ['admin_review_payment', { order_id: randomUUID(), approve: true }], ['admin_save_product', { p: {} }]]) assert.ok((await call(PK, 'POST', '/rest/v1/rpc/' + x, b, t)).s >= 400, x);
  }
  assert.ok((await A('PATCH', 'orders?total=gte.0', { payment_status: 'paid' })).s >= 400, 'حتى المدير لا يغير الدفع خارج الوظيفة');
  await A('PATCH', 'products?sku=eq.T' + run + '-A', { visible: false }); assert.equal((await anon('GET', 'products?sku=eq.T' + run + '-A')).j.length, 0); assert.equal((await anon('GET', `product_variants?sku=like.T${run}-A*`)).j.length, 0);
});
test('الإيصالات خاصة، والدفع لا يتأكد إلا يدويًا، والإلغاء يعيد المخزون', async () => {
  const p = await product('R'), o = (await order([[p.v[0], 2]], 255)).j, png = new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')], { type: 'image/png' });
  const up = (path, blob = png, t) => call(PK, 'POST', '/storage/v1/object/receipts/' + path, blob, t, { 'Content-Type': blob.type });
  assert.ok((await up(`${randomUUID()}/${randomUUID()}.png`)).s >= 400, 'رمز غير موجود'); assert.ok((await up('x.png')).s >= 400); assert.ok((await up(`${o.token}/${randomUUID()}.png`, new Blob(['<html>'], { type: 'text/html' }))).s >= 400);
  assert.ok((await call(PK, 'POST', '/storage/v1/object/media/x.png', png, other, { 'Content-Type': 'image/png' })).s >= 400, 'رفع في media');
  const path = `${o.token}/${randomUUID()}.png`, r = await up(path); assert.equal(r.s, 200, JSON.stringify(r.j));
  const s = await anon('POST', 'rpc/submit_receipt', { token: o.token, path }); assert.equal(s.j.status, 'awaiting_payment_review'); assert.equal(s.j.payment_status, 'review');
  for (const t of [null, other]) for (const u of ['object/', 'object/public/', 'object/authenticated/']) assert.ok((await call(PK, 'GET', `/storage/v1/${u}receipts/${path}`, null, t)).s >= 400, u);
  const ls = await call(PK, 'POST', '/storage/v1/object/list/receipts', { prefix: '' }); assert.ok(ls.s >= 400 || ls.j.length === 0); assert.equal((await call(PK, 'GET', `/storage/v1/object/authenticated/receipts/${path}`, null, admin)).s, 200);
  const id = (await A('GET', 'orders?number=eq.' + o.number)).j[0].id; assert.equal((await A('POST', 'rpc/admin_set_order_status', { order_id: id, new_status: 'shipped' })).j.message, 'payment_not_confirmed');
  assert.ok((await A('POST', 'rpc/admin_review_payment', { order_id: id, approve: true })).s < 300); assert.equal((await A('GET', 'orders?id=eq.' + id)).j[0].status, 'confirmed');
  assert.ok((await anon('POST', 'rpc/best_sellers', {})).j.some((x) => (x.product_id || x) === p.id));
  assert.ok((await up(`${o.token}/${randomUUID()}.png`)).s >= 400, 'لا رفع بعد التأكيد');
  await A('POST', 'rpc/admin_set_order_status', { order_id: id, new_status: 'cancelled' }); assert.equal(await stock(p.v[0]), 50); await A('POST', 'rpc/admin_set_order_status', { order_id: id, new_status: 'cancelled' }); assert.equal(await stock(p.v[0]), 50);
  await A('POST', 'rpc/admin_set_order_status', { order_id: id, new_status: 'preparing' }); assert.equal(await stock(p.v[0]), 48);
});
test('تعديل المخزون لا يلغي طلبًا وصل أثناء التعديل', async () => {
  const p = await product('E', { wholesale_price: null, wholesale_min_qty: null }), row = (await A('GET', 'products?id=eq.' + p.id)).j[0], v = (await A('GET', 'product_variants?product_id=eq.' + p.id)).j[0];
  assert.equal((await order([[v.id, 5]], 555)).s, 200); const r = await A('POST', 'rpc/admin_save_product', { p: { ...row, variants: [{ ...v, stock: 60, stock_was: 50 }], media: [] } }); assert.equal(r.s, 200, JSON.stringify(r.j)); assert.equal(await stock(v.id), 55);
});
test('حفظ المنتج لا يحذف لونًا أو مقاسًا أو صورة إلا بطلب صريح', async () => {
  const p = await product('F', {}, [{ size: 'S', color_ar: 'أحمر', stock: 5 }, { size: 'M', color_ar: 'أحمر', stock: 7 }, { size: 'S', color_ar: 'أسود', stock: 9 }]), row = (await A('GET', 'products?id=eq.' + p.id)).j[0];
  const load = async () => ({ v: (await A('GET', `product_variants?product_id=eq.${p.id}&order=sort`)).j, m: (await A('GET', `product_media?product_id=eq.${p.id}&order=sort`)).j });
  const save = (v, m, x = {}) => A('POST', 'rpc/admin_save_product', { p: { ...row, variants: v.map((y) => ({ ...y, stock_was: y.was ?? y.stock })), ...(m && { media: m }), ...x } });
  const refused = async (r) => { assert.equal(r.j.message, 'product_changed'); assert.deepEqual(await load(), was); };
  assert.equal((await save((await load()).v, ['a', 'b', 'c'].map((x) => ({ kind: 'image', url: `https://x/${x}.webp`, thumb_url: `https://x/${x}-t.webp`, color_ar: 'أحمر' })))).s, 200);
  let was = await load(); assert.equal(was.v.length, 3); assert.equal(was.m.length, 3);
  assert.equal((await save(was.v, was.m, { name_ar: 'اسم جديد' })).s, 200); assert.deepEqual(await load(), was);       // تعديل الاسم فقط: نفس الصفوف والمعرّفات والمخزون
  await refused(await save(was.v.slice(1), was.m)); await refused(await save(was.v, was.m.slice(1)));                    // طلب ناقص
  await refused(await save(was.v, null)); await refused(await save(was.v, []));                                          // بدون صور
  await refused(await save([{ ...was.v[0], id: randomUUID() }, ...was.v.slice(1)], was.m));                              // صف غير موجود
  const o = await product('G'); await refused(await save(was.v.slice(1), was.m, { removed_variants: [o.v[0]] })); assert.equal(await stock(o.v[0]), 50); // معرّف منتج آخر
  assert.equal((await save(was.v.slice(1), [was.m[2], was.m[0]], { removed_variants: [was.v[0].id], removed_media: [was.m[1].id] })).s, 200);
  const now = await load(); assert.deepEqual(now.v.map((x) => [x.id, x.stock]), was.v.slice(1).map((x) => [x.id, x.stock])); assert.deepEqual(now.m.map((x) => x.id), [was.m[2].id, was.m[0].id]);
});
