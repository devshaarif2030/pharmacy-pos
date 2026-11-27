-- Clinic Stock Manager: core schema
-- Stock is held per batch. Every change is a row in movements. Movements are never edited or deleted.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'staff' check (role in ('admin', 'staff')),
  created_at timestamptz not null default now()
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  contact_name text,
  phone text,
  email text,
  lead_time_days int not null default 7 check (lead_time_days between 0 and 120),
  created_at timestamptz not null default now()
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  generic_name text,
  form text not null check (form in ('tablet','capsule','syrup','suspension','injection','drops','cream','inhaler','sachet','consumable')),
  strength text,
  unit text not null default 'unit',
  category text not null default 'General',
  reorder_point int not null default 0 check (reorder_point >= 0),
  reorder_qty int not null default 0 check (reorder_qty >= 0),
  preferred_supplier_id uuid references public.suppliers(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (name, strength, form)
);

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete restrict,
  batch_no text not null,
  expiry_date date not null,
  qty_received int not null check (qty_received > 0),
  qty_remaining int not null check (qty_remaining >= 0),
  unit_cost numeric(12,2) not null default 0 check (unit_cost >= 0),
  supplier_id uuid references public.suppliers(id) on delete set null,
  received_at timestamptz not null default now(),
  unique (item_id, batch_no)
);
create index batches_item_expiry on public.batches (item_id, expiry_date) where qty_remaining > 0;

create table public.movements (
  id bigint generated always as identity primary key,
  ref uuid not null default gen_random_uuid(), -- groups the lines of one action (a dispense can span batches)
  type text not null check (type in ('in','out','adjust')),
  item_id uuid not null references public.items(id) on delete restrict,
  batch_id uuid not null references public.batches(id) on delete restrict,
  qty int not null check (qty <> 0),           -- signed: + into stock, - out of stock
  qty_after int not null check (qty_after >= 0),
  reason text not null check (reason in ('received','dispensed','damaged','expired','count','returned','other')),
  note text,
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index movements_item_time on public.movements (item_id, created_at desc);
create index movements_time on public.movements (created_at desc);

-- Helpers -------------------------------------------------------------------

create or replace function public.current_role_name() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

-- New auth user gets a staff profile by default.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), 'staff')
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Row level security ----------------------------------------------------------
-- Everyone signed in can read. Admin edits master data.
-- Nobody writes batches or movements directly: only through the functions in 0002.

alter table public.profiles enable row level security;
alter table public.suppliers enable row level security;
alter table public.items enable row level security;
alter table public.batches enable row level security;
alter table public.movements enable row level security;

create policy "read own or admin reads all" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "signed in read" on public.suppliers for select to authenticated using (true);
create policy "admin insert" on public.suppliers for insert to authenticated with check ((select public.is_admin()));
create policy "admin update" on public.suppliers for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "signed in read" on public.items for select to authenticated using (true);
create policy "admin insert" on public.items for insert to authenticated with check ((select public.is_admin()));
create policy "admin update" on public.items for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "signed in read" on public.batches for select to authenticated using (true);
create policy "signed in read" on public.movements for select to authenticated using (true);

revoke insert, update, delete on public.batches, public.movements from anon, authenticated;
revoke all on public.profiles, public.suppliers, public.items, public.batches, public.movements from anon;
