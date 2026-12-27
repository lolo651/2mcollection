-- =====================================================================
--  2M COLLECTION — تحديث 1: قسما الساعات النسائية والنظارات الشمسية، وعلامة «الأكثر مبيعًا»، ونصوص السياسات، ورقم خدمة العملاء
--  الخطوة 2 من 2: يُشغَّل على مشروع 2m-collection بعد update-01-backup.sql: SQL Editor > Run
--  لا يحذف أي بيانات، ولا يغيّر الأسماء التي عُدّلت من لوحة التحكم، وتكراره لا يضر. للتراجع: update-01-rollback.sql
--  قاعدة جديدة من setup.sql الحالي لا تحتاج هذا الملف.
-- =====================================================================
begin;

-- حماية 1: لا يعمل التحديث قبل أخذ النسخة الاحتياطية
do $$ begin
  if to_regclass('backup_update_01._functions') is null then raise exception 'يجب تشغيل ملف النسخة الاحتياطية update-01-backup.sql أولًا. لم يتغير أي شيء'; end if;
end $$;

-- حماية 2: بصمة المنتجات والعملاء والطلبات وحسابات الإدارة قبل التحديث، وتُقارن بها في نهايته
create function pg_temp.fingerprint() returns jsonb language plpgsql as $$
declare t text; n bigint; h text; r jsonb := '{}';
begin
  foreach t in array array['admin_users','products','product_variants','product_media','collections','collection_products','customers','orders','order_items','order_events','payment_receipts','coupons','shipping_zones','banners','home_sections'] loop
    execute format('select count(*), md5(coalesce(string_agg(d, chr(10) order by d), %L)) from (select (to_jsonb(x) - %L)::text d from public.%I x) y', '', 'best_seller', t) into n, h;
    r := r || jsonb_build_object(t, jsonb_build_array(n, h));
  end loop;
  return r || jsonb_build_object('auth_users', (select jsonb_build_array(count(*), md5(coalesce(string_agg(id::text || coalesce(email,''), ',' order by id), ''))) from auth.users));
end $$;
create temp table before_update on commit drop as select pg_temp.fingerprint() f;

alter table public.products add column if not exists best_seller boolean not null default false;

-- الساعات كانت نوعًا داخل الإكسسوارات، وتصبح قسمًا رئيسيًا بنفس الرابط ومنتجاته
update public.categories set parent_id = null, sort = 5,
  name_ar = case when name_ar = 'ساعات' then 'ساعات نسائية' else name_ar end,
  name_en = case when name_en = 'Watches' then 'Women''s Watches' else name_en end
  where slug = 'watches' and parent_id is not null;
insert into public.categories(slug, name_ar, name_en, sort) values
 ('watches','ساعات نسائية','Women''s Watches',5),('sunglasses','نظارات شمسية','Sunglasses',6) on conflict (slug) do nothing;
update public.categories set name_en = 'Handbags' where slug = 'bags' and name_en = 'Bags';
update public.categories set name_en = 'Scarves & Hijabs' where slug = 'scarves' and name_en = 'Scarves';
update public.categories set name_ar = 'الإيشاربات والطرح' where slug = 'scarves' and name_ar = 'الإيشاربات';
update public.categories set sort = case slug when 'lingerie' then 3 else 4 end
  where (slug = 'lingerie' and sort = 4 and exists (select 1 from public.categories where slug = 'scarves' and sort = 3)) or (slug = 'scarves' and sort = 3 and exists (select 1 from public.categories where slug = 'lingerie' and sort = 4));
update public.settings set value = value
  || case when value->>'desc_ar' = 'إكسسوارات نسائية وشنط وإيشاربات ولانجيري، قطاعي وجملة، مع الشحن لمحافظات مصر.' then '{"desc_ar":"إكسسوارات نسائية وشنط وساعات ونظارات شمسية وإيشاربات ولانجيري، قطاعي وجملة، مع الشحن لمحافظات مصر."}'::jsonb else '{}'::jsonb end
  || case when value->>'desc_en' = 'Women''s accessories, bags, scarves and lingerie, retail and wholesale, shipped across Egypt.' then '{"desc_en":"Women''s accessories, handbags, watches, sunglasses, scarves and lingerie, retail and wholesale, shipped across Egypt."}'::jsonb else '{}'::jsonb end
  where key = 'seo';

-- نصوص السياسات (تُعدّل من لوحة التحكم > الصفحات والسياسات). لا تُستبدل صفحة كُتب فيها نص من قبل
update public.pages set body_ar = $t$نشحن إلى جميع محافظات مصر المتاحة في صفحة إتمام الطلب، وتظهر تكلفة الشحن قبل تأكيد الشراء.

## مناطق التوصيل وتكلفته
- تختلف تكلفة الشحن حسب المحافظة، وتظهر في ملخص الطلب بعد اختيار المحافظة وقبل التأكيد.
- المحافظة التي لا يظهر لها سعر غير متاحة للتوصيل حاليًا.
- عند وجود عرض شحن مجاني، تُطبق شروطه المعلنة تلقائيًا على الطلب.

## تجهيز الطلب ومدة التوصيل
- يبدأ تجهيز الطلب بعد مراجعة التحويل وتأكيد وصوله.
- تختلف مدة التوصيل حسب المحافظة والعنوان. المدد المكتوبة في الجدول أسفل الصفحة تقديرية.
- عند حدوث تأخير أو تغيير في الموعد، نتواصل على رقم الهاتف المسجل في الطلب.
- إذا تأخر التسليم عن الموعد المتفق عليه، أو لم يتم خلال 30 يومًا عند عدم تحديد موعد، يمكن إلغاء الطلب واسترداد المبلغ دون أي تكلفة.

## متابعة الطلب
- يمكن معرفة حالة الطلب من صفحة «متابعة الطلب» برقم الطلب ورقم الهاتف.
- للاستفسار عن الطلب: اتصال أو واتساب على {phone}.

## استلام الطلب
- يُرجى التأكد من صحة رقم الهاتف والعنوان قبل تأكيد الطلب.
- يُفضل فحص المنتجات عند الاستلام، والتواصل معنا عند وجود أي مشكلة.
- فحص المنتج عند الاستلام لا يُسقط الحق في الاستبدال أو الاسترجاع.$t$, body_en = $t$We deliver to every Egyptian governorate available at checkout, and the shipping cost is shown before you confirm your order.

## Delivery areas and cost
- Shipping cost depends on the governorate. It appears in the order summary once you choose your governorate, before you confirm.
- A governorate without a price is not available for delivery at the moment.
- When a free shipping offer is running, its published conditions are applied to your order automatically.

## Preparation and delivery time
- We start preparing your order after we have checked your transfer and confirmed that it arrived.
- Delivery time depends on the governorate and address. The times in the table below are estimates.
- If there is a delay or a change, we contact you on the phone number in your order.
- If delivery is later than the agreed date, or does not happen within 30 days when no date was agreed, you can cancel the order and get a refund at no cost.

## Tracking
- You can check your order on the Track order page with your order number and phone number.
- Questions about your order? Call or WhatsApp us on {phone}.

## Receiving your order
- Please check that your phone number and address are correct before you confirm.
- We recommend checking the products on delivery and contacting us if there is any problem.
- Checking a product on delivery does not affect your right to exchange or return it.$t$, visible = true
 where slug = 'shipping' and body_ar = '' and body_en = '';
update public.pages set body_ar = $t$تطبق هذه السياسة وفقًا لقانون حماية المستهلك المصري رقم 181 لسنة 2018، ولا ينتقص أي بند فيها من الحقوق التي يكفلها القانون.

## الاستبدال والاسترجاع خلال 14 يومًا
- يمكن طلب الاستبدال أو الاسترجاع خلال 14 يومًا من تاريخ استلام الطلب، دون إبداء أسباب.
- يكون المنتج بحالته الأصلية وغير مستخدم، ومعه التغليف والملحقات.
- يُرجى تجهيز رقم الطلب أو إثبات الشراء.
- عند الاسترجاع دون وجود عيب أو خطأ من المتجر، يتحمل العميل تكلفة شحن الإرجاع.

## المنتجات المعيبة أو غير المطابقة
- إذا وصل منتج به عيب، أو مختلف عن المطلوب أو عن وصفه في الموقع، يمكن استبداله أو استرجاعه خلال 30 يومًا من الاستلام.
- في هذه الحالة يتحمل المتجر تكلفة الشحن كاملة.

## منتجات لها شروط خاصة
- اللانجيري والملابس الداخلية لا تُستبدل ولا تُسترجع بعد فتح تغليفها، حفاظًا على النظافة والصحة، إلا عند وجود عيب أو خطأ في الطلب.
- المنتج الذي تلف بسبب سوء الاستخدام لا يُقبل استرجاعه.

## طريقة تقديم الطلب
- يُرجى التواصل معنا بالاتصال أو واتساب على {phone} مع ذكر رقم الطلب والسبب.
- عند وجود عيب أو خطأ، تساعد الصور الواضحة للمنتج في سرعة المراجعة.

## استرداد المبلغ
- يُرد المبلغ خلال 7 أيام بحد أقصى من تاريخ إعادة المنتج.
- يكون الرد بنفس وسيلة الدفع، أو بوسيلة أخرى نتفق عليها مع العميل.$t$, body_en = $t$This policy follows the Egyptian Consumer Protection Law no. 181 of 2018. Nothing in it reduces the rights that the law gives you.

## Exchanges and returns within 14 days
- You can ask for an exchange or a return within 14 days of receiving your order, without giving a reason.
- The product should be unused and in its original condition, with its packaging and accessories.
- Please have your order number or proof of purchase ready.
- If the return is not due to a defect or a mistake on our side, the customer pays the return shipping.

## Defective or wrong products
- If a product arrives with a defect, or differs from what you ordered or from its description, you can exchange or return it within 30 days of receiving it.
- In this case the store pays the full shipping cost.

## Products with special conditions
- Lingerie and underwear cannot be exchanged or returned once the packaging is opened, for hygiene and health reasons, unless there is a defect or a mistake in the order.
- Products damaged by misuse cannot be returned.

## How to ask for a return
- Please call or WhatsApp us on {phone} with your order number and the reason.
- If there is a defect or a mistake, clear photos of the product help us review it faster.

## Refunds
- We refund the amount within 7 days at most of the product being returned.
- The refund uses the same payment method, or another one that we agree on with you.$t$, visible = true
 where slug = 'returns' and body_ar = '' and body_en = '';
update public.pages set body_ar = $t$توضح هذه الصفحة البيانات التي نحتاجها لتنفيذ الطلب وكيف نستخدمها.

## البيانات التي نجمعها
- بيانات الطلب: الاسم ورقم الهاتف والمحافظة والمدينة والعنوان والملاحظات والمنتجات المطلوبة.
- صورة إيصال التحويل عند رفعها.
- عنوان الإنترنت (IP) لمدة قصيرة، للحماية من الطلبات الوهمية والاستخدام الضار.
- لا نطلب بيانات البطاقات البنكية ولا كلمات المرور ولا رموز التحقق، ولا نحفظها.

## كيف نستخدم البيانات
- تجهيز الطلب ومراجعة الدفع والتوصيل والتواصل بخصوص الطلب.
- تنفيذ الاستبدال والاسترجاع، وحفظ سجلات البيع.

## من يطلع عليها
- فريق إدارة المتجر، وشركة الشحن بالقدر اللازم للتوصيل.
- تُحفظ البيانات لدى مزود استضافة قواعد البيانات الذي يعمل عليه الموقع، وصور الإيصالات محفوظة في مساحة خاصة غير متاحة للزوار.
- لا نبيع البيانات لأي جهة.

## ما يُحفظ على جهازك
- السلة والمفضلة واللغة المختارة تُحفظ في المتصفح حتى يعمل الموقع بشكل صحيح.
- قد نستخدم أداة قياس الإعلانات من Meta، ولا تعمل إلا بعد الموافقة عليها من الشريط الذي يظهر في الموقع.

## حقوقك
- يمكن طلب الاطلاع على بياناتك أو تصحيحها أو حذفها بالاتصال أو واتساب على {phone}. قد نحتفظ بسجلات البيع للمدة التي يتطلبها القانون.$t$, body_en = $t$This page explains the data we need to handle your order and how we use it.

## Data we collect
- Order details: name, phone number, governorate, city, address, notes and the products you order.
- The transfer receipt image, if you upload one.
- Your internet address (IP) for a short time, to protect the store from fake orders and abuse.
- We do not ask for or store bank card details, passwords or verification codes.

## How we use it
- To prepare your order, check payment, deliver it and contact you about it.
- To handle exchanges and returns, and to keep sales records.

## Who can see it
- The store's management team, and the shipping company as far as delivery needs it.
- The data is kept with the database hosting provider that runs the site. Receipt images are in a private space that visitors cannot open.
- We do not sell your data to anyone.

## What is saved on your device
- Your cart, wishlist and language are saved in your browser so that the site works properly.
- We may use an advertising measurement tool from Meta. It runs only if you accept it in the notice shown on the site.

## Your rights
- You can ask to see, correct or delete your data by calling or messaging us on WhatsApp on {phone}. We may keep sales records for as long as the law requires.$t$, visible = true
 where slug = 'privacy' and body_ar = '' and body_en = '';
update public.pages set body_ar = $t$تنظم هذه الشروط استخدام متجر 2M COLLECTION والشراء منه. تأكيد الطلب يعني الموافقة عليها، وعلى سياسات الشحن والاستبدال والخصوصية.

## المنتجات والأسعار
- الأسعار بالجنيه المصري، وتكلفة الشحن تُضاف في ملخص الطلب قبل التأكيد.
- سعر الجملة يُطبق تلقائيًا عند الوصول إلى الحد الأدنى للكمية المكتوب في صفحة المنتج.
- نحرص على دقة الصور والألوان، وقد يختلف اللون قليلًا حسب الشاشة.
- العروض وأكواد الخصم سارية خلال مدتها وبشروطها المعلنة وحتى نفاد الكمية.

## الطلب والدفع
- يُحسب الإجمالي النهائي عند تأكيد الطلب، ويظهر رقم الطلب بعد تسجيله.
- الدفع بالتحويل عن طريق وسائل الدفع الظاهرة في صفحة إتمام الطلب، ثم رفع صورة الإيصال.
- لا يُعد الطلب مدفوعًا إلا بعد أن نتأكد من وصول التحويل.
- إذا تعذر توفير منتج بعد الدفع، نتواصل لاختيار بديل أو رد المبلغ كاملًا.

## إلغاء الطلب
- يمكن طلب الإلغاء قبل الشحن بالاتصال أو واتساب على {phone}، ويُرد أي مبلغ مدفوع.
- بعد الاستلام تُطبق سياسة الاستبدال والاسترجاع.

## استخدام الموقع
- يُرجى كتابة بيانات صحيحة. يمكن أن نلغي الطلبات الوهمية أو التي تحتوي على بيانات غير صحيحة، مع رد أي مبلغ مدفوع.
- صور الموقع ونصوصه وعلامة 2M COLLECTION لا تُستخدم تجاريًا دون إذن.

## القانون المطبق
- تخضع هذه الشروط للقوانين المصرية، ولا ينتقص أي بند فيها من حقوق المستهلك التي يكفلها القانون.$t$, body_en = $t$These terms cover using and buying from the 2M COLLECTION store. Confirming an order means that you accept them, along with the shipping, returns and privacy policies.

## Products and prices
- Prices are in Egyptian pounds. Shipping is added in the order summary before you confirm.
- The wholesale price applies automatically when you reach the minimum quantity shown on the product page.
- We take care to show accurate photos and colours, but a colour may look slightly different on your screen.
- Offers and discount codes are valid for their published period and conditions, while stock lasts.

## Orders and payment
- The final total is calculated when you confirm, and your order number appears once the order is placed.
- You pay by transfer using the payment methods shown at checkout, then upload a photo of the receipt.
- An order counts as paid only after we have confirmed that the transfer arrived.
- If we cannot supply a product after you have paid, we contact you to choose an alternative or give you a full refund.

## Cancelling an order
- You can ask to cancel before the order is shipped by calling or messaging us on WhatsApp on {phone}, and any amount paid is refunded.
- After delivery, the exchanges and returns policy applies.

## Using the site
- Please give correct details. We may cancel fake orders or orders with incorrect details, and refund any amount paid.
- The site's photos, text and the 2M COLLECTION brand may not be used commercially without permission.

## Governing law
- Egyptian law applies to these terms. Nothing in them reduces the consumer rights that the law gives you.$t$, visible = true
 where slug = 'terms' and body_ar = '' and body_en = '';

-- رقم خدمة العملاء وواتساب الرسمي يحل محل أي رقم آخر (يُعدّل بعد ذلك من لوحة التحكم > الإعدادات)
update public.settings set value = value || '{"phone":"01226635357"}'::jsonb where key = 'company' and value->>'phone' is distinct from '01226635357';
update public.settings set value = value || '{"whatsapp":"01226635357"}'::jsonb where key = 'social' and value->>'whatsapp' is distinct from '01226635357';

create or replace function public.best_sellers(max_items int default 8) returns table(product_id uuid)
language sql stable security definer set search_path = '' as $$
  select p.id from public.products p
  left join (select i.product_id, sum(i.qty) n from public.order_items i join public.orders o on o.id = i.order_id
    where o.payment_status = 'paid' and o.status <> 'cancelled' group by 1) s on s.product_id = p.id
  where p.visible and (p.best_seller or s.n is not null)
  order by p.best_seller desc, s.n desc nulls last, p.id limit least(greatest(max_items,1),24);
$$;

create or replace function public.admin_save_product(p jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := nullif(p->>'id','')::uuid; e jsonb; vid uuid; i int := 0; keep uuid[] := '{}';
  gone_v uuid[] := array(select jsonb_array_elements_text(coalesce(p->'removed_variants','[]'))::uuid);
  gone_m uuid[] := array(select jsonb_array_elements_text(coalesce(p->'removed_media','[]'))::uuid);
begin
  perform private.require_admin();
  set constraints all deferred;
  if v_id is not null then perform 1 from public.products where id = v_id for update; end if;
  if v_id is null then
    insert into public.products(slug, sku, name_ar, name_en, desc_ar, desc_en, category_id, retail_price, sale_price, sale_starts, sale_ends, wholesale_price, wholesale_min_qty, featured, best_seller, visible)
    values (p->>'slug', p->>'sku', trim(p->>'name_ar'), p->>'name_en', p->>'desc_ar', p->>'desc_en', (p->>'category_id')::uuid, (p->>'retail_price')::numeric, (p->>'sale_price')::numeric,
      (p->>'sale_starts')::timestamptz, (p->>'sale_ends')::timestamptz, (p->>'wholesale_price')::numeric, (p->>'wholesale_min_qty')::int, (p->>'featured')::boolean, coalesce((p->>'best_seller')::boolean, false), (p->>'visible')::boolean) returning id into v_id;
  else
    update public.products set slug = p->>'slug', sku = p->>'sku', name_ar = trim(p->>'name_ar'), name_en = p->>'name_en', desc_ar = p->>'desc_ar', desc_en = p->>'desc_en',
      category_id = (p->>'category_id')::uuid, retail_price = (p->>'retail_price')::numeric, sale_price = (p->>'sale_price')::numeric, sale_starts = (p->>'sale_starts')::timestamptz,
      sale_ends = (p->>'sale_ends')::timestamptz, wholesale_price = (p->>'wholesale_price')::numeric, wholesale_min_qty = (p->>'wholesale_min_qty')::int,
      featured = (p->>'featured')::boolean, best_seller = coalesce((p->>'best_seller')::boolean, false), visible = (p->>'visible')::boolean where id = v_id;
    if not found then raise exception 'not_found'; end if;
  end if;
  if coalesce(jsonb_array_length(p->'variants'), 0) = 0 then raise exception 'no_variants'; end if;
  for e in select * from jsonb_array_elements(p->'variants') loop
    vid := nullif(e->>'id','')::uuid; i := i + 1;
    if vid is null then
      insert into public.product_variants(product_id, sku, color_ar, color_en, color_hex, size, stock, active, sort)
      values (v_id, e->>'sku', trim(e->>'color_ar'), trim(e->>'color_en'), e->>'color_hex', trim(e->>'size'), (e->>'stock')::int, (e->>'active')::boolean, i) returning id into vid;
    else
      update public.product_variants set sku = e->>'sku', color_ar = trim(e->>'color_ar'), color_en = trim(e->>'color_en'), color_hex = e->>'color_hex', size = trim(e->>'size'),
        stock = greatest(stock + (e->>'stock')::int - (e->>'stock_was')::int, 0), active = (e->>'active')::boolean, sort = i where id = vid and product_id = v_id;
      if not found then raise exception 'product_changed'; end if;
    end if;
    keep := keep || vid;
  end loop;
  if exists (select 1 from public.product_variants where product_id = v_id and id <> all(keep) and id <> all(gone_v)) then raise exception 'product_changed'; end if;
  delete from public.product_variants where product_id = v_id and id = any(gone_v) and id <> all(keep);

  i := 0; keep := '{}';
  for e in select * from jsonb_array_elements(coalesce(p->'media','[]')) loop
    vid := nullif(e->>'id','')::uuid; i := i + 1;
    if vid is null then
      insert into public.product_media(product_id, kind, url, thumb_url, color_ar, sort)
      values (v_id, e->>'kind', e->>'url', coalesce(e->>'thumb_url',''), coalesce(e->>'color_ar',''), i) returning id into vid;
    else
      update public.product_media set color_ar = coalesce(e->>'color_ar',''), sort = i where id = vid and product_id = v_id;
      if not found then raise exception 'product_changed'; end if;
    end if;
    keep := keep || vid;
  end loop;
  if exists (select 1 from public.product_media where product_id = v_id and id <> all(keep) and id <> all(gone_m)) then raise exception 'product_changed'; end if;
  delete from public.product_media where product_id = v_id and id = any(gone_m) and id <> all(keep);
  return v_id;
end $$;

-- لو تغيّر صف واحد في البيانات المحمية يُلغى التحديث كله تلقائيًا
do $$ begin
  if (select f from before_update) is distinct from pg_temp.fingerprint() then raise exception 'تغيّرت بيانات أثناء التحديث، فأُلغي بالكامل ولم يتغير أي شيء'; end if;
end $$;

notify pgrst, 'reload schema';
commit;

select 'تم التحديث 1 بنجاح' as "النتيجة", (select count(*) from public.products) as "المنتجات", (select count(*) from public.customers) as "العملاء", (select count(*) from public.orders) as "الطلبات",
  (select count(*) from public.admin_users) as "حسابات الإدارة", (select count(*) from public.categories where parent_id is null) as "الأقسام الرئيسية",
  (select value->>'phone' from public.settings where key = 'company') as "الهاتف", (select value->>'whatsapp' from public.settings where key = 'social') as "واتساب";
