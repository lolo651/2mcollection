-- =====================================================================
--  2M COLLECTION — الخطوة 1 من 2: نسخة احتياطية قبل التحديث 1
--  لا يغيّر أي بيانات. ينسخ كل جداول المتجر ونصوص الدوال إلى مساحة خاصة اسمها backup_update_01 لا يصل إليها زوار الموقع.
--  النتيجة جدول فيه محتوى كل جدول: يُحفظ من Export > Download CSV كنسخة خارج Supabase. الملف خاص ولا يُنشر.
--  لو ظهر خطأ already exists فالنسخة موجودة من قبل ولم تُستبدل.
-- =====================================================================
begin;
create schema backup_update_01;
revoke all on schema backup_update_01 from public;
create table backup_update_01._export (table_name text primary key, row_count int not null, data jsonb not null);
alter table backup_update_01._export enable row level security;
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' order by 1 loop
    execute format('create table backup_update_01.%I as table public.%I', t, t);
    execute format('alter table backup_update_01.%I enable row level security', t);
    execute format('insert into backup_update_01._export select %L, count(*), coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from backup_update_01.%I x', t, t);
  end loop;
end $$;
create table backup_update_01._functions as
  select p.oid::regprocedure::text as name, pg_get_functiondef(p.oid) as def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where (n.nspname = 'public' and p.proname in ('best_sellers','admin_save_product'));
alter table backup_update_01._functions enable row level security;
-- حسابات دخول المديرين: المعرّف والبريد فقط، بدون كلمات مرور. جدول الحسابات نفسه لا يلمسه التحديث ولا التراجع
create table backup_update_01._admin_logins as select u.id, u.email::text, u.created_at from auth.users u join public.admin_users a on a.user_id = u.id;
alter table backup_update_01._admin_logins enable row level security;
insert into backup_update_01._export select '_admin_logins', count(*), coalesce(jsonb_agg(to_jsonb(x)), '[]') from backup_update_01._admin_logins x;
insert into backup_update_01._export select '_functions', count(*), jsonb_agg(to_jsonb(x)) from backup_update_01._functions x;
commit;

select table_name as "الجدول", row_count as "عدد الصفوف", data as "المحتوى" from backup_update_01._export order by 1;
