-- =====================================================================
--  2M COLLECTION — تحديث 1: قسما الساعات النسائية والنظارات الشمسية، وعلامة «الأكثر مبيعًا»
--  يُشغَّل على مشروع 2m-collection بعد setup.sql: SQL Editor > Run
--  لا يحذف أي بيانات، ولا يغيّر الأسماء التي عُدّلت من لوحة التحكم، وتكراره لا يضر.
--  قاعدة جديدة من setup.sql الحالي لا تحتاج هذا الملف.
-- =====================================================================
begin;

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
begin
  perform private.require_admin();
  set constraints all deferred;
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
      if not found then raise exception 'not_found'; end if;
    end if;
    keep := keep || vid;
  end loop;
  delete from public.product_variants where product_id = v_id and id <> all(keep);
  delete from public.product_media where product_id = v_id;
  insert into public.product_media(product_id, kind, url, thumb_url, color_ar, sort)
    select v_id, m->>'kind', m->>'url', coalesce(m->>'thumb_url',''), coalesce(m->>'color_ar',''), o from jsonb_array_elements(coalesce(p->'media','[]')) with ordinality t(m,o);
  return v_id;
end $$;

notify pgrst, 'reload schema';
commit;
