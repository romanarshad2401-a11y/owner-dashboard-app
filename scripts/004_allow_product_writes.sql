-- Lets the app add products and update stock. Paste into Supabase > SQL Editor > New query > Run.
-- Safe to re-run. Scope is limited to the products table (no deletes).
--
-- Why this is needed: 001_create_tables.sql only allows SELECT, so inserts and
-- stock updates are rejected by Row Level Security and the app shows "Could not save".

-- Your existing products table has no default for "id", so inserts fail with
-- 'null value in column "id" violates not-null constraint'. This gives it one,
-- matching whatever type the column already is.
do $$
declare
  id_type text;
  max_id  bigint;
begin
  select data_type into id_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'products' and column_name = 'id';

  if id_type = 'uuid' then
    alter table public.products alter column id set default gen_random_uuid();
  elsif id_type in ('bigint', 'integer', 'smallint') then
    if not exists (
      select 1 from pg_attrdef d
      join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
      where d.adrelid = 'public.products'::regclass and a.attname = 'id'
    ) then
      execute 'select coalesce(max(id), 0) from public.products' into max_id;
      create sequence if not exists public.products_id_seq;
      perform setval('public.products_id_seq', greatest(max_id, 1), max_id > 0);
      alter table public.products alter column id set default nextval('public.products_id_seq');
      alter sequence public.products_id_seq owned by public.products.id;
    end if;
  end if;
end $$;

grant usage, select on all sequences in schema public to anon, authenticated;
grant insert, update on public.products to anon, authenticated;

drop policy if exists "products insert" on public.products;
create policy "products insert" on public.products
  for insert to anon, authenticated with check (true);

drop policy if exists "products update" on public.products;
create policy "products update" on public.products
  for update to anon, authenticated using (true) with check (true);

notify pgrst, 'reload schema';
