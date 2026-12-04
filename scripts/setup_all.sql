-- Owner dashboard schema. Paste into Supabase > SQL Editor > New query > Run.
-- Safe to re-run: uses IF NOT EXISTS / OR REPLACE everywhere.

create table if not exists public.shops (
  id          bigint generated always as identity primary key,
  name        text,
  address     text,
  phone       text,
  updated_at  timestamptz not null default now()
);

create table if not exists public.products (
  id                   bigint generated always as identity primary key,
  name                 text not null,
  barcode              text unique,
  category             text,
  cost_price           numeric(12,2) not null default 0,
  sale_price           numeric(12,2) not null default 0,
  stock_qty            numeric(12,2) not null default 0,
  low_stock_threshold  numeric(12,2) not null default 5,
  created_at           timestamptz not null default now()
);

create table if not exists public.customers (
  id          bigint generated always as identity primary key,
  name        text not null,
  phone       text,
  total_due   numeric(12,2) not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.sales (
  id              bigint generated always as identity primary key,
  invoice_number  text unique,
  subtotal        numeric(12,2) not null default 0,
  discount        numeric(12,2) not null default 0,
  tax             numeric(12,2) not null default 0,
  total           numeric(12,2) not null default 0,
  payment_method  text not null default 'cash',  -- cash | card | udhaar
  customer_id     bigint references public.customers(id) on delete set null,
  paid_amount     numeric(12,2) not null default 0,
  due_amount      numeric(12,2) not null default 0,
  created_at      timestamptz not null default now()
);

create table if not exists public.sale_items (
  id            bigint generated always as identity primary key,
  sale_id       bigint not null references public.sales(id) on delete cascade,
  product_id    bigint references public.products(id) on delete set null,
  product_name  text,
  quantity      numeric(12,2) not null default 1,
  unit_price    numeric(12,2) not null default 0,
  line_total    numeric(12,2) not null default 0
);

create table if not exists public.customer_payments (
  id           bigint generated always as identity primary key,
  customer_id  bigint not null references public.customers(id) on delete cascade,
  amount       numeric(12,2) not null,
  note         text,
  created_at   timestamptz not null default now()
);

create index if not exists sales_created_at_idx      on public.sales (created_at desc);
create index if not exists sales_customer_id_idx     on public.sales (customer_id);
create index if not exists sale_items_sale_id_idx    on public.sale_items (sale_id);
create index if not exists sale_items_product_id_idx on public.sale_items (product_id);
create index if not exists payments_customer_id_idx  on public.customer_payments (customer_id);

-- Keep customers.total_due in sync: udhaar sales add, payments subtract.
create or replace function public.recalc_customer_due(cid bigint)
returns void language sql security definer set search_path = public as $$
  update public.customers c
  set total_due = greatest(0,
        coalesce((select sum(due_amount) from public.sales s where s.customer_id = cid), 0)
      - coalesce((select sum(amount) from public.customer_payments p where p.customer_id = cid), 0))
  where c.id = cid;
$$;

create or replace function public.on_customer_ledger_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE','DELETE') and old.customer_id is not null then
    perform public.recalc_customer_due(old.customer_id);
  end if;
  if tg_op in ('INSERT','UPDATE') and new.customer_id is not null then
    perform public.recalc_customer_due(new.customer_id);
  end if;
  return null;
end;
$$;

drop trigger if exists sales_due_sync on public.sales;
create trigger sales_due_sync after insert or update or delete on public.sales
  for each row execute function public.on_customer_ledger_change();

drop trigger if exists payments_due_sync on public.customer_payments;
create trigger payments_due_sync after insert or update or delete on public.customer_payments
  for each row execute function public.on_customer_ledger_change();

-- Row Level Security: the dashboard is read-only, so the public key may only SELECT.
alter table public.shops             enable row level security;
alter table public.products          enable row level security;
alter table public.customers         enable row level security;
alter table public.sales             enable row level security;
alter table public.sale_items        enable row level security;
alter table public.customer_payments enable row level security;

do $$
declare t text;
begin
  foreach t in array array['shops','products','customers','sales','sale_items','customer_payments'] loop
    execute format('drop policy if exists "dashboard read" on public.%I', t);
    execute format('create policy "dashboard read" on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end $$;

-- Speed + live sync. Run AFTER 001_create_tables.sql (Supabase > SQL Editor > New query > Run).
-- Safe to re-run.

-- Relationships (NOT VALID = existing rows are not checked, so this never fails on old data).
do $$
begin
  begin
    alter table public.sale_items add constraint sale_items_sale_id_fkey
      foreign key (sale_id) references public.sales(id) on delete cascade not valid;
  exception when others then raise notice 'sale_items.sale_id fk skipped: %', sqlerrm;
  end;
  begin
    alter table public.sale_items add constraint sale_items_product_id_fkey
      foreign key (product_id) references public.products(id) on delete set null not valid;
  exception when others then raise notice 'sale_items.product_id fk skipped: %', sqlerrm;
  end;
  begin
    alter table public.sales add constraint sales_customer_id_fkey
      foreign key (customer_id) references public.customers(id) on delete set null not valid;
  exception when others then raise notice 'sales.customer_id fk skipped: %', sqlerrm;
  end;
  begin
    alter table public.customer_payments add constraint customer_payments_customer_id_fkey
      foreign key (customer_id) references public.customers(id) on delete cascade not valid;
  exception when others then raise notice 'customer_payments.customer_id fk skipped: %', sqlerrm;
  end;
end $$;

create index if not exists sale_items_sale_id_idx on public.sale_items (sale_id);
create index if not exists sales_created_at_idx on public.sales (created_at desc);
create index if not exists customer_payments_customer_idx on public.customer_payments (customer_id);
create index if not exists customers_total_due_idx on public.customers (total_due) where total_due > 0;
create index if not exists products_low_stock_idx  on public.products (stock_qty);
create index if not exists sales_customer_method_idx on public.sales (customer_id, payment_method);

-- Whole dashboard in ONE request instead of six.
create or replace function public.dashboard_summary(start_at timestamptz)
returns json language sql stable security invoker set search_path = public as $$
  select json_build_object(
    'salesTotal',   coalesce((select sum(total) from sales where created_at >= start_at), 0),
    'transactions', (select count(*) from sales where created_at >= start_at),
    'profit',       coalesce((
                      select sum(si.line_total - coalesce(p.cost_price, 0) * si.quantity)
                      from sale_items si
                      join sales s on s.id = si.sale_id
                      left join products p on p.id = si.product_id
                      where s.created_at >= start_at), 0),
    'udhaar',       coalesce((select sum(total_due) from customers where total_due > 0), 0),
    'recent',       coalesce((
                      select json_agg(r) from (
                        select id, invoice_number, total, payment_method, created_at
                        from sales order by created_at desc limit 5) r), '[]'::json),
    'lowStock',     coalesce((
                      select json_agg(l) from (
                        select id, name, stock_qty, low_stock_threshold
                        from products where stock_qty <= low_stock_threshold
                        order by stock_qty asc limit 5) l), '[]'::json),
    'shopUpdatedAt', (select updated_at from shops order by id limit 1)
  );
$$;

-- Sales totals aggregated in the database instead of downloading every row.
create or replace function public.sales_summary(start_at timestamptz)
returns json language sql stable security invoker set search_path = public as $$
  select json_build_object(
    'count', count(*),
    'total', coalesce(sum(total), 0)
  ) from sales where created_at >= start_at;
$$;

grant execute on function public.dashboard_summary(timestamptz) to anon, authenticated;
grant execute on function public.sales_summary(timestamptz)     to anon, authenticated;

-- Supabase Realtime: push every change to the app instantly.
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['shops','products','customers','sales','sale_items','customer_payments'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Refresh PostgREST so the new tables/functions are visible to the API immediately.
notify pgrst, 'reload schema';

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
