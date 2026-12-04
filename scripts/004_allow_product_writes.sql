-- Lets the app add products and update stock. Paste into Supabase > SQL Editor > New query > Run.
-- Safe to re-run. Scope is limited to the products table (no deletes).
--
-- Why this is needed: 001_create_tables.sql only allows SELECT, so inserts and
-- stock updates are rejected by Row Level Security and the app shows "Could not save".

grant insert, update on public.products to anon, authenticated;

drop policy if exists "products insert" on public.products;
create policy "products insert" on public.products
  for insert to anon, authenticated with check (true);

drop policy if exists "products update" on public.products;
create policy "products update" on public.products
  for update to anon, authenticated using (true) with check (true);

notify pgrst, 'reload schema';
