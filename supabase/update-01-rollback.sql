-- =====================================================================
--  2M COLLECTION — التراجع عن التحديث 1. يُشغَّل فقط عند الحاجة، وبعد وجود النسخة backup_update_01
--  يعيد ما غيّره التحديث فقط: أسماء الأقسام وترتيبها، نصوص السياسات الأربع، الهاتف وواتساب، وصف جوجل، والدالتين.
--  لا يلمس المنتجات والعملاء والطلبات وحسابات الإدارة، حتى المضاف منها بعد التحديث.
--  ما كُتب بعد التحديث في هذه الخانات نفسها يعود كما كان قبله، وعلامة «الأكثر مبيعًا» تُحذف من المنتجات.
-- =====================================================================
begin;
do $$
declare f record;
begin
  if to_regclass('backup_update_01._functions') is null then raise exception 'لا توجد نسخة احتياطية backup_update_01. لم يتغير أي شيء'; end if;
  for f in select def from backup_update_01._functions loop execute f.def; end loop;
end $$;

-- قسم أضافه التحديث: يُحذف إن كان فارغًا، ويُخفى إن وُضعت فيه منتجات أو أنواع
delete from public.categories c where c.slug in ('watches','sunglasses')
  and not exists (select 1 from backup_update_01.categories b where b.id = c.id)
  and not exists (select 1 from public.products p where p.category_id = c.id)
  and not exists (select 1 from public.categories s where s.parent_id = c.id);
update public.categories c set visible = false where c.slug in ('watches','sunglasses')
  and not exists (select 1 from backup_update_01.categories b where b.id = c.id);
update public.categories c set parent_id = b.parent_id, sort = b.sort, name_ar = b.name_ar, name_en = b.name_en
  from backup_update_01.categories b where b.id = c.id and c.slug in ('watches','bags','scarves','lingerie');

update public.pages p set body_ar = b.body_ar, body_en = b.body_en, visible = b.visible
  from backup_update_01.pages b where b.slug = p.slug and p.slug in ('shipping','returns','privacy','terms');
update public.settings s set value = s.value || jsonb_build_object('phone', b.value->'phone')
  from backup_update_01.settings b where b.key = s.key and s.key = 'company';
update public.settings s set value = s.value || jsonb_build_object('whatsapp', b.value->'whatsapp')
  from backup_update_01.settings b where b.key = s.key and s.key = 'social';
update public.settings s set value = s.value || jsonb_build_object('desc_ar', b.value->'desc_ar', 'desc_en', b.value->'desc_en')
  from backup_update_01.settings b where b.key = s.key and s.key = 'seo';

alter table public.products drop column if exists best_seller;
notify pgrst, 'reload schema';
commit;

select 'تم التراجع عن التحديث 1' as "النتيجة", (select count(*) from public.products) as "المنتجات", (select count(*) from public.customers) as "العملاء",
  (select count(*) from public.orders) as "الطلبات", (select count(*) from public.admin_users) as "حسابات الإدارة";
