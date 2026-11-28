-- Phase 1: medical store POS core.
-- Roles, selling units and prices, customers, cash shifts, sales and sale returns.
-- Stock still moves only through locked functions and every change lands in movements.

-- Roles ----------------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'owner' where role = 'admin';
update public.profiles set role = 'cashier' where role = 'staff';
alter table public.profiles add constraint profiles_role_check
  check (role in ('owner', 'pharmacist', 'cashier', 'storekeeper'));
alter table public.profiles alter column role set default 'cashier';

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'owner' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.has_role(variadic p_roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = any(p_roles) from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), 'cashier')
  on conflict (id) do nothing;
  return new;
end $$;

-- Movement reasons for sales -----------------------------------------------------
alter table public.movements drop constraint if exists movements_reason_check;
alter table public.movements add constraint movements_reason_check
  check (reason in ('received','dispensed','sold','sale_return','damaged','expired','count','returned','purchase_return','other'));

-- Items: selling units, prices, flags --------------------------------------------
alter table public.items
  add column if not exists barcode text unique,
  add column if not exists pack_label text not null default 'Box',
  add column if not exists units_per_pack int not null default 1 check (units_per_pack > 0),
  add column if not exists strip_size int check (strip_size is null or strip_size > 0),
  add column if not exists retail_price numeric(12,2) not null default 0 check (retail_price >= 0), -- price of one full pack
  add column if not exists tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  add column if not exists rx_required boolean not null default false,
  add column if not exists controlled boolean not null default false,
  add column if not exists rack text;

-- Customers ------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  credit_limit numeric(12,2) not null default 0 check (credit_limit >= 0),
  created_at timestamptz not null default now()
);
alter table public.customers enable row level security;
create policy "signed in read" on public.customers for select to authenticated using (true);
create policy "counter adds customers" on public.customers for insert to authenticated
  with check ((select public.has_role('owner','pharmacist','cashier')));
create policy "owner edits customers" on public.customers for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Cash shifts ------------------------------------------------------------------------
create table if not exists public.shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  opened_at timestamptz not null default now(),
  opening_cash numeric(12,2) not null default 0 check (opening_cash >= 0),
  closed_at timestamptz,
  expected_cash numeric(12,2),
  counted_cash numeric(12,2),
  note text
);
create unique index if not exists one_open_shift_per_user on public.shifts (user_id) where closed_at is null;
alter table public.shifts enable row level security;
create policy "own or owner reads shifts" on public.shifts for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role('owner','pharmacist')));

-- Sales ------------------------------------------------------------------------------
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  bill_no bigint generated always as identity (start with 10001) unique,
  created_at timestamptz not null default now(),
  user_id uuid references public.profiles(id),
  shift_id uuid references public.shifts(id),
  customer_id uuid references public.customers(id),
  subtotal numeric(12,2) not null,           -- after line discounts
  bill_discount numeric(12,2) not null default 0,
  tax numeric(12,2) not null default 0,
  total numeric(12,2) not null,
  paid_cash numeric(12,2) not null default 0,
  paid_card numeric(12,2) not null default 0,
  paid_credit numeric(12,2) not null default 0,
  cash_received numeric(12,2),               -- what the customer handed over, for change
  doctor_name text,
  patient_name text,
  note text
);
create index if not exists sales_time on public.sales (created_at desc);

create table if not exists public.sale_lines (
  id bigint generated always as identity primary key,
  sale_id uuid not null references public.sales(id) on delete restrict,
  item_id uuid not null references public.items(id),
  batch_id uuid not null references public.batches(id),
  qty int not null check (qty > 0),              -- base units (tablets, bottles...)
  unit_price numeric(12,4) not null check (unit_price >= 0),
  discount_pct numeric(5,2) not null default 0 check (discount_pct between 0 and 100),
  line_total numeric(12,2) not null,
  unit_cost numeric(12,4) not null default 0      -- batch cost at the time of sale, for real profit
);
create index if not exists sale_lines_sale on public.sale_lines (sale_id);

create table if not exists public.sale_returns (
  id uuid primary key default gen_random_uuid(),
  return_no bigint generated always as identity (start with 501) unique,
  sale_id uuid not null references public.sales(id),
  created_at timestamptz not null default now(),
  user_id uuid references public.profiles(id),
  shift_id uuid references public.shifts(id),
  total numeric(12,2) not null,
  refund_method text not null check (refund_method in ('cash','card','credit')),
  note text
);
create table if not exists public.sale_return_lines (
  id bigint generated always as identity primary key,
  return_id uuid not null references public.sale_returns(id),
  sale_line_id bigint not null references public.sale_lines(id),
  qty int not null check (qty > 0),
  amount numeric(12,2) not null
);

alter table public.sales enable row level security;
alter table public.sale_lines enable row level security;
alter table public.sale_returns enable row level security;
alter table public.sale_return_lines enable row level security;
create policy "signed in read" on public.sales for select to authenticated using (true);
create policy "signed in read" on public.sale_lines for select to authenticated using (true);
create policy "signed in read" on public.sale_returns for select to authenticated using (true);
create policy "signed in read" on public.sale_return_lines for select to authenticated using (true);
revoke insert, update, delete on public.sales, public.sale_lines, public.sale_returns, public.sale_return_lines, public.shifts from anon, authenticated;
revoke all on public.customers, public.shifts, public.sales, public.sale_lines, public.sale_returns, public.sale_return_lines from anon;
