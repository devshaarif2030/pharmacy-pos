-- Stock actions. Each runs in one transaction and locks the rows it touches,
-- so two people dispensing the same item at once cannot oversell a batch.

-- Receive a new batch (or top up an existing batch with the same number).
create or replace function public.receive_stock(
  p_item_id uuid, p_batch_no text, p_expiry date, p_qty int,
  p_unit_cost numeric default 0, p_supplier_id uuid default null, p_note text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_batch public.batches;
  v_ref uuid := gen_random_uuid();
begin
  if v_uid is null or public.current_role_name() is null then raise exception 'Not signed in'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'Quantity must be more than 0'; end if;
  if p_expiry is null or p_expiry <= current_date then raise exception 'This batch is already expired. Do not receive it.'; end if;
  if coalesce(trim(p_batch_no), '') = '' then raise exception 'Batch number is required'; end if;

  select * into v_batch from public.batches
   where item_id = p_item_id and batch_no = trim(p_batch_no) for update;

  if found then
    if v_batch.expiry_date <> p_expiry then
      raise exception 'Batch % already exists with expiry %. Check the batch number.', v_batch.batch_no, v_batch.expiry_date;
    end if;
    update public.batches set qty_received = qty_received + p_qty, qty_remaining = qty_remaining + p_qty
     where id = v_batch.id returning * into v_batch;
  else
    insert into public.batches (item_id, batch_no, expiry_date, qty_received, qty_remaining, unit_cost, supplier_id)
    values (p_item_id, trim(p_batch_no), p_expiry, p_qty, p_qty, coalesce(p_unit_cost, 0), p_supplier_id)
    returning * into v_batch;
  end if;

  insert into public.movements (ref, type, item_id, batch_id, qty, qty_after, reason, note, user_id)
  values (v_ref, 'in', p_item_id, v_batch.id, p_qty, v_batch.qty_remaining, 'received', p_note, v_uid);
  return v_ref;
end $$;

-- Dispense using FEFO: earliest expiry first, expired batches skipped.
-- p_batch_id forces one batch (override); then p_note (the reason) is required.
create or replace function public.dispense_stock(
  p_item_id uuid, p_qty int, p_batch_id uuid default null, p_note text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_ref uuid := gen_random_uuid();
  v_left int := p_qty;
  v_take int;
  v_available int := 0;
  r record;
begin
  if v_uid is null or public.current_role_name() is null then raise exception 'Not signed in'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'Quantity must be more than 0'; end if;
  if p_batch_id is not null and coalesce(trim(p_note), '') = '' then
    raise exception 'Give a reason when you pick a batch yourself';
  end if;

  -- lock usable batches, then count what is available
  perform 1 from public.batches
   where item_id = p_item_id and qty_remaining > 0 and expiry_date > current_date
     and (p_batch_id is null or id = p_batch_id)
   for update;

  select coalesce(sum(qty_remaining), 0) into v_available from public.batches
   where item_id = p_item_id and qty_remaining > 0 and expiry_date > current_date
     and (p_batch_id is null or id = p_batch_id);
  if v_available < p_qty then
    raise exception 'Only % in stock (not expired). Asked for %.', v_available, p_qty;
  end if;

  for r in
    select id, qty_remaining from public.batches
     where item_id = p_item_id and qty_remaining > 0 and expiry_date > current_date
       and (p_batch_id is null or id = p_batch_id)
     order by expiry_date asc, received_at asc
  loop
    exit when v_left = 0;
    v_take := least(v_left, r.qty_remaining);
    update public.batches set qty_remaining = qty_remaining - v_take where id = r.id;
    insert into public.movements (ref, type, item_id, batch_id, qty, qty_after, reason, note, user_id)
    values (v_ref, 'out', p_item_id, r.id, -v_take, r.qty_remaining - v_take, 'dispensed', p_note, v_uid);
    v_left := v_left - v_take;
  end loop;
  return v_ref;
end $$;

-- Adjust one batch: write-off (damaged/expired/returned/other) or set to a counted quantity.
create or replace function public.adjust_stock(
  p_batch_id uuid, p_reason text, p_qty int default null, p_counted int default null, p_note text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_ref uuid := gen_random_uuid();
  v_batch public.batches;
  v_delta int;
begin
  if v_uid is null or public.current_role_name() is null then raise exception 'Not signed in'; end if;
  if p_reason not in ('damaged','expired','count','returned','other') then raise exception 'Unknown reason'; end if;
  if p_reason = 'other' and coalesce(trim(p_note), '') = '' then raise exception 'Add a note for "other"'; end if;

  select * into v_batch from public.batches where id = p_batch_id for update;
  if not found then raise exception 'Batch not found'; end if;

  if p_reason = 'count' then
    if p_counted is null or p_counted < 0 then raise exception 'Enter the counted quantity'; end if;
    v_delta := p_counted - v_batch.qty_remaining;
    if v_delta = 0 then return null; end if;
  else
    if p_qty is null or p_qty <= 0 then raise exception 'Quantity must be more than 0'; end if;
    if p_qty > v_batch.qty_remaining then raise exception 'Only % left in this batch', v_batch.qty_remaining; end if;
    v_delta := -p_qty;
  end if;

  update public.batches set qty_remaining = qty_remaining + v_delta where id = p_batch_id;
  insert into public.movements (ref, type, item_id, batch_id, qty, qty_after, reason, note, user_id)
  values (v_ref, 'adjust', v_batch.item_id, p_batch_id, v_delta, v_batch.qty_remaining + v_delta, p_reason, p_note, v_uid);
  return v_ref;
end $$;

revoke execute on function public.receive_stock, public.dispense_stock, public.adjust_stock from public, anon;
grant execute on function public.receive_stock, public.dispense_stock, public.adjust_stock to authenticated;
revoke execute on function public.handle_new_user from public, anon, authenticated;

-- Per-item stock summary used by the dashboard and the reorder list.
create or replace view public.item_stock with (security_invoker = true) as
select
  i.id as item_id,
  coalesce(sum(b.qty_remaining) filter (where b.expiry_date > current_date), 0)::int as on_hand,
  coalesce(sum(b.qty_remaining) filter (where b.expiry_date <= current_date), 0)::int as expired_qty,
  coalesce(sum(b.qty_remaining * b.unit_cost) filter (where b.expiry_date > current_date), 0)::numeric(14,2) as stock_value,
  min(b.expiry_date) filter (where b.qty_remaining > 0 and b.expiry_date > current_date) as next_expiry,
  coalesce((select -sum(m.qty) from public.movements m
             where m.item_id = i.id and m.reason = 'dispensed' and m.created_at > now() - interval '30 days'), 0)::int as used_30d
from public.items i
left join public.batches b on b.item_id = i.id
group by i.id;

revoke all on public.item_stock from anon;
grant select on public.item_stock to authenticated;
