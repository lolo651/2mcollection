-- =====================================================================
--  2M COLLECTION — إعداد قاعدة البيانات كاملة (Supabase)
--  يُشغَّل مرة واحدة على مشروع Supabase جديد ومستقل: SQL Editor > Run
--  لا يحتوي على منتجات أو أسعار أو بيانات وهمية.
-- =====================================================================
begin;

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;

-- ---------- المديرون ----------
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()));
$$;

-- ---------- الإعدادات والمحتوى ----------
create table public.settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
comment on table public.settings is 'إعدادات يقرؤها زوار الموقع. لا تُحفظ هنا أي مفاتيح سرية.';

create table public.pages (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  title_ar text not null, title_en text not null default '',
  body_ar text not null default '', body_en text not null default '',
  visible boolean not null default false,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null default '', title_en text not null default '',
  text_ar text not null default '', text_en text not null default '',
  button_ar text not null default '', button_en text not null default '',
  link text not null default '', image_url text not null default '', mobile_image_url text not null default '',
  visible boolean not null default true, sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.home_sections (
  type text primary key check (type in ('hero','categories','new_arrivals','best_sellers','collections','offers','about','info','social')),
  title_ar text not null default '', title_en text not null default '',
  text_ar text not null default '', text_en text not null default '',
  image_url text not null default '',
  visible boolean not null default true, sort int not null default 0
);

-- ---------- الكتالوج ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_ar text not null, name_en text not null,
  image_url text not null default '',
  visible boolean not null default true, sort int not null default 0,
  check (parent_id is distinct from id)
);
create index on public.categories(parent_id);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  sku text not null unique,
  name_ar text not null check (length(trim(name_ar)) > 0), name_en text not null default '',
  desc_ar text not null default '', desc_en text not null default '',
  category_id uuid not null references public.categories(id) on delete restrict,
  retail_price numeric(10,2) not null check (retail_price > 0),
  sale_price numeric(10,2) check (sale_price > 0),
  sale_starts timestamptz, sale_ends timestamptz,
  wholesale_price numeric(10,2) check (wholesale_price > 0),
  wholesale_min_qty int check (wholesale_min_qty >= 2),
  featured boolean not null default false,
  best_seller boolean not null default false,
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sale_price is null or sale_price < retail_price),
  check (wholesale_price is null or wholesale_price <= retail_price),
  check ((wholesale_price is null) = (wholesale_min_qty is null))
);
create index on public.products(category_id);
create index on public.products(created_at desc);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique deferrable initially immediate,
  color_ar text not null default '', color_en text not null default '',
  color_hex text not null default '' check (color_hex = '' or color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  size text not null default '',
  stock int not null default 0 check (stock >= 0),
  active boolean not null default true, sort int not null default 0,
  unique (product_id, color_ar, size) deferrable initially immediate
);

create table public.product_media (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  kind text not null default 'image' check (kind in ('image','video')),
  url text not null, thumb_url text not null default '',
  color_ar text not null default '', sort int not null default 0
);
create index on public.product_media(product_id);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_ar text not null, name_en text not null default '',
  text_ar text not null default '', text_en text not null default '',
  image_url text not null default '',
  visible boolean not null default true, sort int not null default 0
);
create table public.collection_products (
  collection_id uuid references public.collections(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  sort int not null default 0,
  primary key (collection_id, product_id)
);
create index on public.collection_products(product_id);

-- ---------- الشحن وأكواد الخصم ----------
create table public.shipping_zones (
  code text primary key,
  name_ar text not null, name_en text not null,
  fee numeric(10,2) check (fee >= 0),            -- فارغ = لم يُحدَّد بعد، ولا يُقبل الطلب
  days text not null default '',
  active boolean not null default true, sort int not null default 0
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,30}$'),
  kind text not null check (kind in ('percent','fixed','free_shipping')),
  value numeric(10,2) not null default 0 check (value >= 0 and (kind <> 'percent' or value <= 100)),
  min_subtotal numeric(10,2) not null default 0 check (min_subtotal >= 0),
  max_discount numeric(10,2) check (max_discount > 0),
  exclude_wholesale boolean not null default true,
  starts_at timestamptz, ends_at timestamptz,
  usage_limit int check (usage_limit > 0), used_count int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- العملاء والطلبات ----------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  name text not null, governorate text not null default '', city text not null default '', address text not null default '',
  admin_note text not null default '',
  created_at timestamptz not null default now(), last_order_at timestamptz
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  access_token uuid not null unique default gen_random_uuid(),
  idempotency_key uuid not null unique,
  items_hash text not null,
  status text not null default 'new' check (status in ('new','awaiting_payment_review','confirmed','preparing','shipped','delivered','cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','review','paid','rejected')),
  payment_method text not null check (payment_method in ('instapay','vodafone_cash')),
  customer_id uuid not null references public.customers(id),
  customer_name text not null, phone text not null,
  governorate text not null references public.shipping_zones(code), city text not null, address text not null,
  notes text not null default '', admin_note text not null default '',
  subtotal numeric(10,2) not null, discount numeric(10,2) not null, shipping numeric(10,2) not null, total numeric(10,2) not null,
  coupon_id uuid references public.coupons(id) on delete set null, coupon_code text not null default '',
  stock_held boolean not null default true,
  lang text not null default 'ar',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.orders(created_at desc);
create index on public.orders(phone, created_at desc);
create index on public.orders(customer_id);
create index on public.orders(status);
create index on public.orders(governorate);
create index on public.orders(coupon_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  name_ar text not null, name_en text not null, sku text not null,
  color_ar text not null default '', color_en text not null default '', size text not null default '',
  image_url text not null default '',
  qty int not null check (qty > 0),
  unit_price numeric(10,2) not null, is_wholesale boolean not null, line_total numeric(10,2) not null
);
create index on public.order_items(order_id);
create index on public.order_items(product_id);
create index on public.order_items(variant_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null, note text not null default '',
  created_by uuid, created_at timestamptz not null default now()
);
create index on public.order_events(order_id);

create table public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  path text not null unique,
  created_at timestamptz not null default now()
);
create index on public.payment_receipts(order_id);

create table private.hits (key text not null, at timestamptz not null default now());
create index on private.hits(key, at);

-- ---------- تحديث التاريخ ----------
create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.settings for each row execute function private.touch();
create trigger touch before update on public.pages for each row execute function private.touch();
create trigger touch before update on public.products for each row execute function private.touch();
create trigger touch before update on public.orders for each row execute function private.touch();

-- الأقسام مستويان فقط: رئيسي وفرعي
create function private.check_category() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.parent_id is not null and (
       exists (select 1 from public.categories where id = new.parent_id and parent_id is not null)
    or exists (select 1 from public.categories where parent_id = new.id)) then
    raise exception 'category_depth';
  end if;
  return new;
end $$;
create trigger check_category before insert or update on public.categories for each row execute function private.check_category();

-- ---------- أدوات داخلية ----------
create function private.client_ip() returns text language sql stable set search_path = '' as $$
  select coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), 'local')
  from (select nullif(current_setting('request.headers', true), '')::json h) x;
$$;

-- يسجل محاولة ويعيد true إذا تجاوز الحد
create function private.over_limit(p_key text, p_max int, p_window interval) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from private.hits where at < now() - interval '1 day';
  select count(*) into n from private.hits where key = p_key and at > now() - p_window;
  if n >= p_max then return true; end if;
  insert into private.hits(key) values (p_key);
  return false;
end $$;

create function private.product_price(p public.products) returns numeric language sql stable set search_path = '' as $$
  select case when p.sale_price is not null and (p.sale_starts is null or p.sale_starts <= now())
                   and (p.sale_ends is null or p.sale_ends > now())
              then p.sale_price else p.retail_price end;
$$;

-- ---------- حساب السلة على الخادم (المصدر الوحيد للأسعار) ----------
-- p_items: [{"variant_id": uuid, "qty": int}]
create function private.price_order(p_items jsonb, p_gov text, p_coupon text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_lines jsonb; v_issues jsonb; v_scope text;
  v_sub numeric := 0; v_retail_sub numeric := 0; v_disc numeric := 0; v_ship numeric; v_free boolean := false;
  c public.coupons; v_coupon_error text; z public.shipping_zones; s jsonb; v_zone_error text;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 60 then
    raise exception 'bad_items';
  end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
             where coalesce(e->>'variant_id','') !~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
                or coalesce(e->>'qty','') !~ '^[1-9][0-9]{0,3}$') then
    raise exception 'bad_items';
  end if;
  select coalesce(value->>'scope','product') into v_scope from public.settings where key = 'wholesale';

  with req as (
    select (e->>'variant_id')::uuid vid, sum((e->>'qty')::int)::int qty, min(o) o
    from jsonb_array_elements(p_items) with ordinality t(e,o) group by 1
  ), j as (
    select r.*, v.id v_id, v.sku, v.color_ar, v.color_en, v.size, v.stock,
           (v.id is not null and v.active and p.visible and cat.visible and coalesce(par.visible,true)) ok,
           p.id pid, p.slug, p.name_ar, p.name_en, p.retail_price, p.wholesale_price, p.wholesale_min_qty,
           private.product_price(p) base,
           case when v_scope = 'variant' then r.qty
                else sum(r.qty) over (partition by coalesce(p.id, r.vid)) end group_qty
    from req r
    left join public.product_variants v on v.id = r.vid
    left join public.products p on p.id = v.product_id
    left join public.categories cat on cat.id = p.category_id
    left join public.categories par on par.id = cat.parent_id
  ), k as (
    select j.*, (wholesale_min_qty is not null and group_qty >= wholesale_min_qty and wholesale_price < base) ws from j
  ), l as (
    select k.*, case when ws then wholesale_price else base end unit from k
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'variant_id', vid, 'product_id', pid, 'slug', slug, 'name_ar', name_ar, 'name_en', name_en, 'sku', sku,
      'color_ar', color_ar, 'color_en', color_en, 'size', size, 'qty', qty, 'stock', stock,
      'retail_price', retail_price, 'unit_price', unit, 'is_wholesale', ws, 'wholesale_price', wholesale_price,
      'wholesale_min_qty', wholesale_min_qty, 'group_qty', group_qty, 'line_total', unit * qty,
      'image_url', coalesce((select coalesce(nullif(m.thumb_url,''), m.url) from public.product_media m
                    where m.product_id = pid and m.kind = 'image' order by (m.color_ar <> '' and m.color_ar = l.color_ar) desc, m.sort limit 1), '')
    ) order by o) filter (where ok), '[]'),
    coalesce(jsonb_agg(jsonb_build_object('variant_id', vid, 'code',
      case when ok is not true then 'unavailable' when stock = 0 then 'out_of_stock' else 'not_enough_stock' end,
      'stock', case when ok then stock else 0 end)) filter (where ok is not true or qty > stock), '[]'),
    coalesce(sum(unit * qty) filter (where ok), 0),
    coalesce(sum(unit * qty) filter (where ok and not ws), 0)
  into v_lines, v_issues, v_sub, v_retail_sub from l;

  -- كود الخصم
  if nullif(trim(p_coupon), '') is not null then
    select * into c from public.coupons where code = upper(trim(p_coupon));
    if c.id is null or not c.active or (c.starts_at is not null and c.starts_at > now()) then v_coupon_error := 'coupon_invalid';
    elsif c.ends_at is not null and c.ends_at <= now() then v_coupon_error := 'coupon_expired';
    elsif c.usage_limit is not null and c.used_count >= c.usage_limit then v_coupon_error := 'coupon_used_up';
    elsif v_sub < c.min_subtotal then v_coupon_error := 'coupon_min';
    elsif c.kind <> 'free_shipping' and c.exclude_wholesale and v_retail_sub = 0 then v_coupon_error := 'coupon_no_wholesale';
    else
      declare base numeric := case when c.exclude_wholesale then v_retail_sub else v_sub end;
      begin
        v_disc := case c.kind when 'percent' then round(base * c.value / 100, 2) when 'fixed' then c.value else 0 end;
        v_disc := least(v_disc, base, coalesce(c.max_discount, v_disc));
      end;
    end if;
  end if;

  -- الشحن
  if nullif(p_gov, '') is not null then
    select * into z from public.shipping_zones where code = p_gov;
    if z.code is null or not z.active or z.fee is null then v_zone_error := 'zone_unavailable';
    else
      select value into s from public.settings where key = 'shipping';
      v_free := (c.kind = 'free_shipping' and v_coupon_error is null)
        or (coalesce((s->>'free_enabled')::boolean, false)
            and v_sub - v_disc >= coalesce(nullif(s->>'free_threshold','')::numeric, 0)
            and (jsonb_array_length(coalesce(s->'free_zones','[]')) = 0 or s->'free_zones' ? p_gov));
      v_free := coalesce(v_free, false);
      v_ship := case when v_free then 0 else z.fee end;
    end if;
  end if;

  return jsonb_build_object('lines', v_lines, 'issues', v_issues, 'subtotal', v_sub, 'discount', v_disc,
    'shipping', v_ship, 'free_shipping', v_free, 'total', v_sub - v_disc + coalesce(v_ship, 0),
    'coupon_id', case when v_coupon_error is null then c.id end, 'coupon_code', case when v_coupon_error is null then c.code end,
    'coupon_error', v_coupon_error, 'coupon_min', case when v_coupon_error = 'coupon_min' then c.min_subtotal end,
    'zone_error', v_zone_error);
end $$;

create function public.quote_order(items jsonb, governorate text default null, coupon text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.price_order(items, governorate, coupon) - 'coupon_id';
$$;

-- ---------- عرض الطلب للعميل (بدون عنوان أو هاتف) ----------
create function private.order_view(o public.orders) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'number', o.number, 'token', o.access_token, 'status', o.status, 'payment_status', o.payment_status,
    'payment_method', o.payment_method, 'subtotal', o.subtotal, 'discount', o.discount, 'shipping', o.shipping, 'total', o.total,
    'coupon_code', o.coupon_code, 'created_at', o.created_at,
    'governorate', (select jsonb_build_object('ar', name_ar, 'en', name_en, 'days', days) from public.shipping_zones where code = o.governorate),
    'receipts', (select count(*) from public.payment_receipts where order_id = o.id),
    'items', (select jsonb_agg(jsonb_build_object('name_ar', name_ar, 'name_en', name_en, 'color_ar', color_ar, 'color_en', color_en,
        'size', size, 'sku', sku, 'image_url', image_url, 'qty', qty, 'unit_price', unit_price, 'is_wholesale', is_wholesale, 'line_total', line_total) order by name_ar)
        from public.order_items where order_id = o.id),
    'events', (select jsonb_agg(jsonb_build_object('status', status, 'at', created_at) order by id) from public.order_events where order_id = o.id));
$$;

-- ---------- تسجيل الطلب ----------
create function public.place_order(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  q jsonb; o public.orders; v_key uuid; v_phone text; v_hash text; v_cust uuid; v_num text; v_bytes bytea; i int;
  v_name text := trim(coalesce(payload->>'name','')); v_city text := trim(coalesce(payload->>'city',''));
  v_addr text := trim(coalesce(payload->>'address','')); v_notes text := trim(coalesce(payload->>'notes',''));
  v_gov text := payload->>'governorate'; v_pay text := payload->>'payment_method'; v_paycfg jsonb;
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  begin v_key := (payload->>'idempotency_key')::uuid; exception when others then raise exception 'bad_request'; end;
  if v_key is null then raise exception 'bad_request'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_key::text, 0));
  select * into o from public.orders where idempotency_key = v_key;
  if found then return private.order_view(o); end if;

  v_phone := regexp_replace(coalesce(payload->>'phone',''), '[^0-9]', '', 'g');
  v_phone := regexp_replace(v_phone, '^(0020|20)(?=1)', '0');
  if v_phone !~ '^01[0125][0-9]{8}$' then raise exception 'bad_phone'; end if;
  if length(v_name) not between 3 and 100 then raise exception 'bad_name'; end if;
  if length(v_city) not between 2 and 100 then raise exception 'bad_city'; end if;
  if length(v_addr) not between 8 and 400 then raise exception 'bad_address'; end if;
  if length(v_notes) > 1000 then raise exception 'bad_notes'; end if;
  if v_pay is null or v_pay not in ('instapay','vodafone_cash') then raise exception 'bad_payment'; end if;
  select value->v_pay into v_paycfg from public.settings where key = 'payment';
  if coalesce((v_paycfg->>'enabled')::boolean, false) is not true or coalesce(v_paycfg->>'account','') = '' then raise exception 'bad_payment'; end if;

  -- طلبات الهاتف نفسه تُنفَّذ بالتتابع حتى لا يتكرر الطلب
  perform pg_advisory_xact_lock(hashtextextended(v_phone, 1));
  if (select count(*) from public.orders where phone = v_phone and created_at > now() - interval '1 hour') >= 5
     or private.over_limit('order:' || private.client_ip(), 20, interval '1 hour') then
    raise exception 'too_many_orders';
  end if;

  -- قفل المخزون بترتيب ثابت ثم التسعير
  begin
    perform 1 from public.product_variants
      where id in (select (e->>'variant_id')::uuid from jsonb_array_elements(payload->'items') e) order by id for update;
  exception when invalid_text_representation or invalid_parameter_value then raise exception 'bad_items'; end;
  if nullif(trim(payload->>'coupon'),'') is not null then
    perform 1 from public.coupons where code = upper(trim(payload->>'coupon')) for update;
  end if;
  q := private.price_order(payload->'items', v_gov, payload->>'coupon');
  if jsonb_array_length(q->'issues') > 0 then raise exception 'stock_changed'; end if;
  if q->>'coupon_error' is not null then raise exception '%', q->>'coupon_error'; end if;
  if q->>'zone_error' is not null or q->>'shipping' is null then raise exception 'zone_unavailable'; end if;
  if (payload->>'expected_total') is null or (payload->>'expected_total') !~ '^[0-9]+(\.[0-9]+)?$'
     or (payload->>'expected_total')::numeric <> (q->>'total')::numeric then raise exception 'price_changed'; end if;

  select md5(string_agg((l->>'variant_id') || 'x' || (l->>'qty'), ',' order by l->>'variant_id')) into v_hash from jsonb_array_elements(q->'lines') l;
  if exists (select 1 from public.orders where phone = v_phone and items_hash = v_hash and status <> 'cancelled' and created_at > now() - interval '10 minutes') then
    raise exception 'duplicate_order';
  end if;

  loop
    v_bytes := extensions.gen_random_bytes(8); v_num := '2M-';
    for i in 0..7 loop v_num := v_num || substr(abc, 1 + get_byte(v_bytes, i) % 31, 1); end loop;
    exit when not exists (select 1 from public.orders where number = v_num);
  end loop;

  insert into public.customers(phone, name, governorate, city, address, last_order_at)
    values (v_phone, v_name, v_gov, v_city, v_addr, now())
    on conflict (phone) do update set name = excluded.name, governorate = excluded.governorate, city = excluded.city, address = excluded.address, last_order_at = now()
    returning id into v_cust;

  insert into public.orders(number, idempotency_key, items_hash, payment_method, customer_id, customer_name, phone, governorate, city, address, notes,
      subtotal, discount, shipping, total, coupon_id, coupon_code, lang)
    values (v_num, v_key, v_hash, v_pay, v_cust, v_name, v_phone, v_gov, v_city, v_addr, v_notes,
      (q->>'subtotal')::numeric, (q->>'discount')::numeric, (q->>'shipping')::numeric, (q->>'total')::numeric,
      (q->>'coupon_id')::uuid, coalesce(q->>'coupon_code',''), case when payload->>'lang' = 'en' then 'en' else 'ar' end)
    returning * into o;

  insert into public.order_items(order_id, product_id, variant_id, name_ar, name_en, sku, color_ar, color_en, size, image_url, qty, unit_price, is_wholesale, line_total)
    select o.id, (l->>'product_id')::uuid, (l->>'variant_id')::uuid, l->>'name_ar', l->>'name_en', l->>'sku', l->>'color_ar', l->>'color_en', l->>'size',
           l->>'image_url', (l->>'qty')::int, (l->>'unit_price')::numeric, (l->>'is_wholesale')::boolean, (l->>'line_total')::numeric
    from jsonb_array_elements(q->'lines') l;
  update public.product_variants v set stock = v.stock - i2.qty from public.order_items i2 where i2.order_id = o.id and i2.variant_id = v.id;
  if o.coupon_id is not null then update public.coupons set used_count = used_count + 1 where id = o.coupon_id; end if;
  insert into public.order_events(order_id, status) values (o.id, 'new');
  return private.order_view(o);
end $$;

-- ---------- متابعة الطلب ----------
create function public.get_order(token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.order_view(o) from public.orders o where o.access_token = token;
$$;

create function public.track_order(order_number text, phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_phone text := regexp_replace(regexp_replace(coalesce(track_order.phone,''), '[^0-9]', '', 'g'), '^(0020|20)(?=1)', '0');
begin
  if private.over_limit('track:' || private.client_ip(), 15, interval '10 minutes') then return jsonb_build_object('error','too_many'); end if;
  select * into o from public.orders x where x.number = upper(trim(order_number)) and x.phone = v_phone;
  if not found then return jsonb_build_object('error','not_found'); end if;
  return private.order_view(o);
end $$;

-- ---------- إيصالات التحويل ----------
-- مسار الملف: <رمز الطلب السري>/<uuid>.<ext>
create function private.can_upload_receipt(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$' then return false; end if;
  return exists (select 1 from public.orders where access_token = split_part(p_name,'/',1)::uuid and payment_status <> 'paid' and status in ('new','awaiting_payment_review'))
     and (select count(*) from storage.objects where bucket_id = 'receipts' and name like split_part(p_name,'/',1) || '/%') < 5;
exception when invalid_text_representation then return false;
end $$;

create function public.submit_receipt(token uuid, path text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where access_token = token for update;
  if not found or o.payment_status = 'paid' or o.status not in ('new','awaiting_payment_review') then raise exception 'receipt_not_allowed'; end if;
  if split_part(path,'/',1) <> token::text or not exists (select 1 from storage.objects where bucket_id = 'receipts' and name = path) then raise exception 'receipt_missing'; end if;
  insert into public.payment_receipts(order_id, path) values (o.id, path) on conflict do nothing;
  update public.orders set status = 'awaiting_payment_review', payment_status = 'review' where id = o.id returning * into o;
  insert into public.order_events(order_id, status) select o.id, 'awaiting_payment_review'
    where (select status from public.order_events where order_id = o.id order by id desc limit 1) is distinct from 'awaiting_payment_review';
  return private.order_view(o);
end $$;

-- ---------- الأكثر مبيعًا: ما حدده المدير أولًا، ثم الأعلى في الطلبات المدفوعة ----------
create function public.best_sellers(max_items int default 8) returns table(product_id uuid)
language sql stable security definer set search_path = '' as $$
  select p.id from public.products p
  left join (select i.product_id, sum(i.qty) n from public.order_items i join public.orders o on o.id = i.order_id
    where o.payment_status = 'paid' and o.status <> 'cancelled' group by 1) s on s.product_id = p.id
  where p.visible and (p.best_seller or s.n is not null)
  order by p.best_seller desc, s.n desc nulls last, p.id limit least(greatest(max_items,1),24);
$$;

-- ---------- وظائف لوحة التحكم ----------
create function private.require_admin() returns void language plpgsql stable set search_path = '' as $$
begin if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if; end $$;

create function public.admin_set_order_status(order_id uuid, new_status text, note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; n int; m int;
begin
  perform private.require_admin();
  select * into o from public.orders x where x.id = admin_set_order_status.order_id for update;
  if not found then raise exception 'not_found'; end if;
  if new_status = o.status then return; end if;
  if new_status in ('confirmed','preparing','shipped','delivered') and o.payment_status <> 'paid' then raise exception 'payment_not_confirmed'; end if;
  if new_status = 'cancelled' and o.stock_held then
    update public.product_variants v set stock = v.stock + i.qty from public.order_items i where i.order_id = o.id and i.variant_id = v.id;
    if o.coupon_id is not null then update public.coupons set used_count = greatest(used_count - 1, 0) where id = o.coupon_id; end if;
    o.stock_held := false;
  elsif o.status = 'cancelled' and not o.stock_held then
    select count(*) into m from public.order_items i where i.order_id = o.id;
    begin
      update public.product_variants v set stock = v.stock - i.qty from public.order_items i where i.order_id = o.id and i.variant_id = v.id;
      get diagnostics n = row_count;
    exception when check_violation then raise exception 'not_enough_stock'; end;
    if n < m then raise exception 'unavailable'; end if;
    if o.coupon_id is not null then update public.coupons set used_count = used_count + 1 where id = o.coupon_id; end if;
    o.stock_held := true;
  end if;
  update public.orders set status = new_status, stock_held = o.stock_held where id = o.id;
  insert into public.order_events(order_id, status, note, created_by) values (o.id, new_status, coalesce(note,''), auth.uid());
end $$;

create function public.admin_review_payment(order_id uuid, approve boolean, note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; s text;
begin
  perform private.require_admin();
  select * into o from public.orders x where x.id = admin_review_payment.order_id for update;
  if not found then raise exception 'not_found'; end if;
  if o.status = 'cancelled' then raise exception 'order_cancelled'; end if;
  if approve is null or (not approve and o.status not in ('new','awaiting_payment_review','confirmed')) then raise exception 'already_processed'; end if;
  s := case when not approve then 'new' when o.status in ('new','awaiting_payment_review') then 'confirmed' else o.status end;
  update public.orders set payment_status = case when approve then 'paid' else 'rejected' end, status = s where id = o.id;
  insert into public.order_events(order_id, status, note, created_by) values (o.id, s, coalesce(note,''), auth.uid());
end $$;

create function public.admin_stats(from_date date, to_date date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a timestamptz := from_date::timestamp at time zone 'Africa/Cairo'; b timestamptz := (to_date + 1)::timestamp at time zone 'Africa/Cairo';
begin
  perform private.require_admin();
  return jsonb_build_object(
    'orders', (select count(*) from public.orders where created_at >= a and created_at < b and status <> 'cancelled'),
    'revenue', (select coalesce(sum(total),0) from public.orders where created_at >= a and created_at < b and status <> 'cancelled' and payment_status = 'paid'),
    'product_revenue', (select coalesce(sum(subtotal - discount),0) from public.orders where created_at >= a and created_at < b and status <> 'cancelled' and payment_status = 'paid'),
    'pending_payment', (select count(*) from public.orders where payment_status = 'review' and status <> 'cancelled'),
    'by_status', (select coalesce(jsonb_object_agg(status, n),'{}') from (select status, count(*) n from public.orders where created_at >= a and created_at < b group by 1) x),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'orders', n, 'revenue', r) order by d),'[]') from (
        select g.d, count(o.id) n, coalesce(sum(o.total) filter (where o.payment_status = 'paid'),0) r
        from generate_series(from_date::timestamp, to_date::timestamp, interval '1 day') g(d)
        left join public.orders o on (o.created_at at time zone 'Africa/Cairo')::date = g.d::date and o.status <> 'cancelled' group by g.d) x),
    'top_products', (select coalesce(jsonb_agg(x),'[]') from (select i.name_ar, i.product_id, sum(i.qty) qty, sum(i.line_total) revenue,
        sum(i.qty) filter (where i.is_wholesale) wholesale_qty
        from public.order_items i join public.orders o on o.id = i.order_id
        where o.created_at >= a and o.created_at < b and o.payment_status = 'paid' and o.status <> 'cancelled' group by 1,2 order by 3 desc limit 20) x),
    'low_stock', (select coalesce(jsonb_agg(x),'[]') from (select p.id product_id, p.name_ar, v.sku, v.color_ar, v.size, v.stock
        from public.product_variants v join public.products p on p.id = v.product_id where v.active and v.stock <= 3 order by v.stock, p.name_ar limit 50) x));
end $$;

-- حفظ المنتج بكل تفاصيله مرة واحدة. تعمل بصلاحيات المستخدم نفسه (RLS)، والمخزون يُعدَّل بالفرق حتى لا تضيع طلبات وصلت أثناء التعديل
-- الحذف لا يحدث بالاستنتاج: أي لون أو مقاس أو صورة محفوظة ولم تصل في الطلب يجب أن تكون مذكورة في removed_variants أو removed_media،
-- وإلا يُرفض الحفظ كله (صفحة قديمة مفتوحة، أو طلب ناقص). الصفوف الموجودة تُحدَّث في مكانها ولا تُعاد كتابتها.
create function public.admin_save_product(p jsonb) returns uuid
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

-- ---------- الصلاحيات وRLS ----------
do $$ declare t text; begin
  foreach t in array array['admin_users','settings','pages','banners','home_sections','categories','products','product_variants','product_media',
    'collections','collection_products','shipping_zones','coupons','customers','orders','order_items','order_events','payment_receipts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  -- محتوى يديره المدير بالكامل
  foreach t in array array['settings','pages','banners','home_sections','categories','products','product_variants','product_media',
    'collections','collection_products','shipping_zones','coupons'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy admin_insert on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('create policy admin_update on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    execute format('create policy admin_delete on public.%I for delete to authenticated using ((select private.is_admin()))', t);
  end loop;
  -- بيانات خاصة: قراءة للمدير فقط
  foreach t in array array['coupons','customers','orders','order_items','order_events','payment_receipts'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy admin_read on public.%I for select to authenticated using ((select private.is_admin()))', t);
  end loop;
  foreach t in array array['settings','pages','banners','home_sections','categories','products','product_variants','product_media',
    'collections','collection_products','shipping_zones'] loop
    execute format('grant select on public.%I to anon', t);
  end loop;
end $$;

grant update (admin_note, customer_name, phone, city, address) on public.orders to authenticated;
create policy admin_update on public.orders for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
grant update (admin_note, name) on public.customers to authenticated;
create policy admin_update on public.customers for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
grant select on public.admin_users to authenticated;
create policy own_row on public.admin_users for select to authenticated using (user_id = (select auth.uid()));

create policy public_read on public.settings for select using (true);
create policy public_read on public.shipping_zones for select using (true);
create policy public_read on public.pages for select using (visible or (select private.is_admin()));
create policy public_read on public.banners for select using (visible or (select private.is_admin()));
create policy public_read on public.home_sections for select using (visible or (select private.is_admin()));
create policy public_read on public.categories for select using (visible or (select private.is_admin()));
create policy public_read on public.collections for select using (visible or (select private.is_admin()));
create policy public_read on public.products for select using (visible or (select private.is_admin()));
create policy public_read on public.product_variants for select using ((active and exists (select 1 from public.products p where p.id = product_id and p.visible)) or (select private.is_admin()));
create policy public_read on public.product_media for select using (exists (select 1 from public.products p where p.id = product_id and p.visible) or (select private.is_admin()));
create policy public_read on public.collection_products for select using (exists (select 1 from public.products p where p.id = product_id and p.visible) or (select private.is_admin()));

revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin(), private.can_upload_receipt(text) to anon, authenticated;
grant execute on function public.quote_order(jsonb,text,text), public.place_order(jsonb), public.get_order(uuid), public.track_order(text,text),
  public.submit_receipt(uuid,text), public.best_sellers(int) to anon, authenticated;
grant execute on function public.admin_set_order_status(uuid,text,text), public.admin_review_payment(uuid,boolean,text), public.admin_stats(date,date), public.admin_save_product(jsonb), private.require_admin() to authenticated;

-- ---------- التخزين ----------
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values
  ('media','media', true, 52428800, array['image/webp','image/jpeg','image/png','image/svg+xml','video/mp4','video/webm','video/quicktime']),
  ('receipts','receipts', false, 6291456, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "2m media admin read" on storage.objects for select to authenticated using (bucket_id = 'media' and (select private.is_admin()));
create policy "2m media admin insert" on storage.objects for insert to authenticated with check (bucket_id = 'media' and (select private.is_admin()));
create policy "2m media admin update" on storage.objects for update to authenticated using (bucket_id = 'media' and (select private.is_admin()));
create policy "2m media admin delete" on storage.objects for delete to authenticated using (bucket_id = 'media' and (select private.is_admin()));
create policy "2m receipts upload" on storage.objects for insert to anon, authenticated with check (bucket_id = 'receipts' and private.can_upload_receipt(name));
create policy "2m receipts admin read" on storage.objects for select to authenticated using (bucket_id = 'receipts' and (select private.is_admin()));

-- ---------- المحتوى الأساسي (قابل للتعديل من لوحة التحكم) ----------
insert into public.settings(key, value) values
 ('brand', '{"name_ar":"2M COLLECTION","name_en":"2M COLLECTION","tagline_ar":"أناقتك تبدأ من التفاصيل","tagline_en":"Elegance is in the details.","logo_url":"","colors":{"ivory":"#F8F5EE","burgundy":"#430F1C","gold":"#C5A05D","champagne":"#E7D2B5","espresso":"#30251F"}}'),
 ('announcement', '{"visible":false,"text_ar":"","text_en":""}'),
 ('company', '{"address_ar":"","address_en":"","maps_url":"","hours_ar":"","hours_en":"","phone":"01226635357","email":""}'),
 ('social', '{"facebook":"","instagram":"","whatsapp":"01226635357"}'),
 ('payment', '{"instapay":{"enabled":false,"account":"","name":"","link":""},"vodafone_cash":{"enabled":false,"account":"","name":""},"note_ar":"","note_en":""}'),
 ('shipping', '{"free_enabled":false,"free_threshold":null,"free_zones":[]}'),
 ('wholesale', '{"scope":"product"}'),
 ('seo', '{"title_ar":"2M COLLECTION | إكسسوارات نسائية وموضة","title_en":"2M COLLECTION | Women''s accessories and fashion","desc_ar":"إكسسوارات نسائية وشنط وساعات ونظارات شمسية وإيشاربات ولانجيري، قطاعي وجملة، مع الشحن لمحافظات مصر.","desc_en":"Women''s accessories, handbags, watches, sunglasses, scarves and lingerie, retail and wholesale, shipped across Egypt.","image_url":"","google_verification":"","pixel_id":""}'),
 ('texts', '{}');

insert into public.home_sections(type, title_ar, title_en, text_ar, text_en, sort) values
 ('hero','','','','',1),
 ('categories','تسوق حسب القسم','Shop by category','','',2),
 ('new_arrivals','وصل حديثًا','New arrivals','','',3),
 ('collections','التشكيلات المميزة','Featured collections','','',4),
 ('best_sellers','الأكثر مبيعًا','Best sellers','','',5),
 ('offers','العروض والتخفيضات','Offers','','',6),
 ('about','عن 2M COLLECTION','About 2M COLLECTION','شركة متخصصة في الإكسسوارات النسائية والموضة، بالجملة والقطاعي.','A company specialised in women''s accessories and fashion, wholesale and retail.',7),
 ('info','الشحن والدفع','Shipping and payment','','',8),
 ('social','تابعونا','Follow us','','',9);

insert into public.banners(title_ar, title_en, text_ar, text_en, button_ar, button_en, link, image_url, mobile_image_url, sort) values
 ('أناقتك تبدأ من التفاصيل','Elegance is in the details.','إكسسوارات نسائية مختارة، قطاعي وجملة.','Selected women''s accessories, retail and wholesale.','تسوق الإكسسوارات','Shop accessories','/c/accessories','assets/img/hero.webp','assets/img/hero-mobile.webp',1);

insert into public.categories(slug, name_ar, name_en, sort) values
 ('accessories','الإكسسوارات النسائية','Women''s accessories',1),('bags','الشنط','Handbags',2),('lingerie','اللانجيري','Lingerie',3),
 ('scarves','الإيشاربات والطرح','Scarves & Hijabs',4),('watches','ساعات نسائية','Women''s Watches',5),('sunglasses','نظارات شمسية','Sunglasses',6);
update public.categories set image_url = 'assets/img/accessories.webp' where slug = 'accessories';
insert into public.categories(parent_id, slug, name_ar, name_en, sort)
 select c.id, x.* from public.categories c, (values
 ('rings','خواتم','Rings',1),('necklaces','سلاسل وكوليهات','Necklaces',2),('bracelets','أساور وغوايش','Bracelets and bangles',3),
 ('earrings','حلقان','Earrings',4),('sets','أطقم إكسسوارات','Jewellery sets',5)) x where c.slug = 'accessories';

insert into public.pages(slug, title_ar, title_en, sort) values
 ('about','من نحن','About us',1),('shipping','الشحن والتوصيل','Shipping and delivery',3),
 ('returns','الاستبدال والاسترجاع','Exchanges and returns',4),('privacy','سياسة الخصوصية','Privacy policy',5),('terms','الشروط والأحكام','Terms and conditions',6);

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

-- المحافظات الـ27: سعر الشحن فارغ حتى يحدده المدير
insert into public.shipping_zones(code, name_ar, name_en, sort) values
 ('cairo','القاهرة','Cairo',1),('giza','الجيزة','Giza',2),('qalyubia','القليوبية','Qalyubia',3),('alexandria','الإسكندرية','Alexandria',4),
 ('beheira','البحيرة','Beheira',5),('dakahlia','الدقهلية','Dakahlia',6),('sharqia','الشرقية','Sharqia',7),('gharbia','الغربية','Gharbia',8),
 ('monufia','المنوفية','Monufia',9),('kafr-el-sheikh','كفر الشيخ','Kafr El Sheikh',10),('damietta','دمياط','Damietta',11),('port-said','بورسعيد','Port Said',12),
 ('ismailia','الإسماعيلية','Ismailia',13),('suez','السويس','Suez',14),('faiyum','الفيوم','Faiyum',15),('beni-suef','بني سويف','Beni Suef',16),
 ('minya','المنيا','Minya',17),('asyut','أسيوط','Asyut',18),('sohag','سوهاج','Sohag',19),('qena','قنا','Qena',20),('luxor','الأقصر','Luxor',21),
 ('aswan','أسوان','Aswan',22),('red-sea','البحر الأحمر','Red Sea',23),('matrouh','مطروح','Matrouh',24),('new-valley','الوادي الجديد','New Valley',25),
 ('north-sinai','شمال سيناء','North Sinai',26),('south-sinai','جنوب سيناء','South Sinai',27);

commit;
