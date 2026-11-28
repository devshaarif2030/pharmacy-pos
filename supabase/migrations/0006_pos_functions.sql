-- Phase 1 functions: shifts, sales, sale returns. Role checks on receive and adjust.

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
  if not public.has_role('owner','pharmacist','storekeeper') then raise exception 'Only owner, pharmacist or store keeper can receive stock'; end if;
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
  if not public.has_role('owner','pharmacist','storekeeper') then raise exception 'Only owner, pharmacist or store keeper can adjust stock'; end if;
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

-- Cash shifts --------------------------------------------------------------------
create or replace function public.open_shift(p_opening_cash numeric default 0) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.has_role('owner','pharmacist','cashier') then raise exception 'Your role cannot open a cash shift'; end if;
  if exists (select 1 from public.shifts where user_id = auth.uid() and closed_at is null) then
    raise exception 'You already have an open shift';
  end if;
  insert into public.shifts (user_id, opening_cash) values (auth.uid(), greatest(coalesce(p_opening_cash, 0), 0)) returning id into v_id;
  return v_id;
end $$;

create or replace function public.shift_expected_cash(p_shift_id uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select s.opening_cash
       + coalesce((select sum(paid_cash) from public.sales where shift_id = s.id), 0)
       - coalesce((select sum(total) from public.sale_returns where shift_id = s.id and refund_method = 'cash'), 0)
  from public.shifts s where s.id = p_shift_id
$$;

create or replace function public.close_shift(p_counted_cash numeric, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_shift public.shifts; v_expected numeric;
begin
  select * into v_shift from public.shifts where user_id = auth.uid() and closed_at is null for update;
  if not found then raise exception 'No open shift'; end if;
  if p_counted_cash is null or p_counted_cash < 0 then raise exception 'Enter the cash you counted'; end if;
  v_expected := public.shift_expected_cash(v_shift.id);
  update public.shifts set closed_at = now(), expected_cash = v_expected, counted_cash = p_counted_cash, note = p_note where id = v_shift.id;
  return jsonb_build_object('expected', v_expected, 'counted', p_counted_cash, 'difference', p_counted_cash - v_expected);
end $$;

-- Sale ---------------------------------------------------------------------------
-- p_lines: [{ "item_id": uuid, "qty": base units, "unit_price": optional, "discount_pct": optional }]
create or replace function public.create_sale(
  p_lines jsonb,
  p_customer_id uuid default null,
  p_bill_discount numeric default 0,
  p_paid_card numeric default 0,
  p_paid_credit numeric default 0,
  p_cash_received numeric default null,
  p_doctor text default null,
  p_patient text default null,
  p_note text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_role text := public.current_role_name();
  v_shift uuid;
  v_sale uuid; v_bill bigint;
  l jsonb; it public.items; r record;
  v_qty int; v_left int; v_take int; v_available int;
  v_list_price numeric; v_price numeric; v_disc numeric; v_line numeric;
  v_subtotal numeric := 0; v_tax numeric := 0; v_total numeric;
  v_need_rx boolean := false; v_need_ctrl boolean := false;
  v_cust public.customers; v_owed numeric; v_cash numeric;
begin
  if v_role is null or v_role not in ('owner','pharmacist','cashier') then raise exception 'Your role cannot make sales'; end if;
  select id into v_shift from public.shifts where user_id = v_uid and closed_at is null;
  if v_shift is null then raise exception 'Open a cash shift before selling'; end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'Cart is empty'; end if;

  insert into public.sales (user_id, shift_id, customer_id, subtotal, total, doctor_name, patient_name, note)
  values (v_uid, v_shift, p_customer_id, 0, 0, nullif(trim(p_doctor), ''), nullif(trim(p_patient), ''), nullif(trim(p_note), ''))
  returning id, bill_no into v_sale, v_bill;

  for l in select * from jsonb_array_elements(p_lines) loop
    select * into it from public.items where id = (l->>'item_id')::uuid and active;
    if not found then raise exception 'Item not found'; end if;
    v_qty := (l->>'qty')::int;
    if v_qty is null or v_qty <= 0 then raise exception 'Quantity must be more than 0 for %', it.name; end if;

    v_list_price := round(it.retail_price / it.units_per_pack, 4);
    v_price := coalesce((l->>'unit_price')::numeric, v_list_price);
    if v_price < 0 then raise exception 'Price cannot be negative'; end if;
    if v_role = 'cashier' and abs(v_price - v_list_price) > 0.005 then
      raise exception 'Only owner or pharmacist can change the price of %', it.name;
    end if;
    v_disc := coalesce((l->>'discount_pct')::numeric, 0);
    if v_disc < 0 or v_disc > 100 then raise exception 'Discount must be 0 to 100%%'; end if;
    if v_role = 'cashier' and v_disc > 5 then raise exception 'Cashier discount limit is 5%%. Ask the pharmacist or owner.'; end if;

    v_need_rx := v_need_rx or it.rx_required or it.controlled;
    v_need_ctrl := v_need_ctrl or it.controlled;

    perform 1 from public.batches where item_id = it.id and qty_remaining > 0 and expiry_date > current_date for update;
    select coalesce(sum(qty_remaining), 0) into v_available from public.batches
     where item_id = it.id and qty_remaining > 0 and expiry_date > current_date;
    if v_available < v_qty then raise exception 'Only % % of % in stock', v_available, it.unit, it.name; end if;

    v_left := v_qty;
    for r in select id, qty_remaining, unit_cost from public.batches
              where item_id = it.id and qty_remaining > 0 and expiry_date > current_date
              order by expiry_date, received_at
    loop
      exit when v_left = 0;
      v_take := least(v_left, r.qty_remaining);
      v_line := round(v_take * v_price * (1 - v_disc / 100), 2);
      update public.batches set qty_remaining = qty_remaining - v_take where id = r.id;
      insert into public.sale_lines (sale_id, item_id, batch_id, qty, unit_price, discount_pct, line_total, unit_cost)
      values (v_sale, it.id, r.id, v_take, v_price, v_disc, v_line, r.unit_cost);
      insert into public.movements (type, item_id, batch_id, qty, qty_after, reason, note, user_id)
      values ('out', it.id, r.id, -v_take, r.qty_remaining - v_take, 'sold', 'Bill #' || v_bill, v_uid);
      v_subtotal := v_subtotal + v_line;
      v_tax := v_tax + round(v_line * it.tax_rate / 100, 2);
      v_left := v_left - v_take;
    end loop;
  end loop;

  if v_need_ctrl and v_role not in ('owner','pharmacist') then
    raise exception 'Controlled medicine in the cart. The pharmacist must make this sale.';
  end if;
  if v_need_rx and (nullif(trim(p_doctor), '') is null or nullif(trim(p_patient), '') is null) then
    raise exception 'Prescription medicine in the cart. Enter doctor and patient name.';
  end if;

  p_bill_discount := coalesce(p_bill_discount, 0);
  if p_bill_discount < 0 or p_bill_discount > v_subtotal then raise exception 'Bill discount is not valid'; end if;
  if v_role = 'cashier' and p_bill_discount > round(v_subtotal * 0.05, 2) then
    raise exception 'Cashier bill discount limit is 5%%. Ask the pharmacist or owner.';
  end if;
  v_total := round(v_subtotal - p_bill_discount + v_tax, 0);

  -- card and credit are given; whatever is left of the total is paid in cash
  p_paid_card := coalesce(p_paid_card, 0); p_paid_credit := coalesce(p_paid_credit, 0);
  if least(p_paid_card, p_paid_credit) < 0 then raise exception 'Payment cannot be negative'; end if;
  v_cash := v_total - p_paid_card - p_paid_credit;
  if v_cash < 0 then raise exception 'Card and credit (%) are more than the bill total (%)', p_paid_card + p_paid_credit, v_total; end if;
  if p_cash_received is not null and p_cash_received < v_cash then
    raise exception 'Cash received (%) is less than the cash due (%)', p_cash_received, v_cash;
  end if;
  if p_paid_credit > 0 then
    if p_customer_id is null then raise exception 'Choose a customer for credit (udhaar)'; end if;
    select * into v_cust from public.customers where id = p_customer_id;
    select coalesce(balance, 0) into v_owed from public.customer_balances where customer_id = p_customer_id;
    if v_role <> 'owner' and coalesce(v_owed, 0) + p_paid_credit > v_cust.credit_limit then
      raise exception 'Credit limit of % is % (owes %). Owner approval needed.', v_cust.name, v_cust.credit_limit, coalesce(v_owed, 0);
    end if;
  end if;

  update public.sales set subtotal = v_subtotal, bill_discount = p_bill_discount, tax = v_tax, total = v_total,
         paid_cash = v_cash, paid_card = p_paid_card, paid_credit = p_paid_credit, cash_received = p_cash_received
   where id = v_sale;
  return jsonb_build_object('id', v_sale, 'bill_no', v_bill, 'total', v_total, 'cash', v_cash,
    'change', case when p_cash_received is null then 0 else p_cash_received - v_cash end);
end $$;

-- Sale return ------------------------------------------------------------------------
-- p_lines: [{ "sale_line_id": bigint, "qty": base units }]
create or replace function public.return_sale(p_sale_id uuid, p_lines jsonb, p_refund text default 'cash', p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_role text := public.current_role_name();
  v_sale public.sales; v_shift uuid; v_ret uuid; v_no bigint;
  l jsonb; sl public.sale_lines; v_done int; v_qty int; v_amt numeric; v_total numeric := 0; v_factor numeric; v_after int;
begin
  if v_role is null or v_role not in ('owner','pharmacist','cashier') then raise exception 'Your role cannot take returns'; end if;
  select * into v_sale from public.sales where id = p_sale_id;
  if not found then raise exception 'Bill not found'; end if;
  if v_role = 'cashier' and v_sale.created_at::date <> current_date then
    raise exception 'Only the pharmacist or owner can return an older bill';
  end if;
  if p_refund not in ('cash','card','credit') then raise exception 'Unknown refund method'; end if;
  if p_refund = 'credit' and v_sale.customer_id is null then raise exception 'Credit refund needs a customer on the bill'; end if;
  select id into v_shift from public.shifts where user_id = v_uid and closed_at is null;
  if p_refund = 'cash' and v_shift is null then raise exception 'Open a cash shift to give a cash refund'; end if;
  if p_lines is null or jsonb_array_length(p_lines) = 0 then raise exception 'Choose what is being returned'; end if;

  -- refund keeps the bill discount, tax and rounding in proportion
  v_factor := case when v_sale.subtotal > 0 then v_sale.total / v_sale.subtotal else 0 end;

  insert into public.sale_returns (sale_id, user_id, shift_id, total, refund_method, note)
  values (p_sale_id, v_uid, v_shift, 0, p_refund, nullif(trim(p_note), ''))
  returning id, return_no into v_ret, v_no;

  for l in select * from jsonb_array_elements(p_lines) loop
    v_qty := (l->>'qty')::int;
    continue when v_qty is null or v_qty = 0;
    if v_qty < 0 then raise exception 'Quantity cannot be negative'; end if;
    select * into sl from public.sale_lines where id = (l->>'sale_line_id')::bigint and sale_id = p_sale_id for update;
    if not found then raise exception 'Line is not on this bill'; end if;
    select coalesce(sum(qty), 0) into v_done from public.sale_return_lines where sale_line_id = sl.id;
    if v_qty > sl.qty - v_done then raise exception 'Only % left to return on this line', sl.qty - v_done; end if;
    v_amt := round(v_qty * (sl.line_total / sl.qty) * v_factor, 2);
    insert into public.sale_return_lines (return_id, sale_line_id, qty, amount) values (v_ret, sl.id, v_qty, v_amt);
    update public.batches set qty_remaining = qty_remaining + v_qty where id = sl.batch_id returning qty_remaining into v_after;
    insert into public.movements (type, item_id, batch_id, qty, qty_after, reason, note, user_id)
    values ('in', sl.item_id, sl.batch_id, v_qty, v_after, 'sale_return', 'Return #' || v_no || ' on bill #' || v_sale.bill_no, v_uid);
    v_total := v_total + v_amt;
  end loop;
  if v_total = 0 then raise exception 'Nothing to return'; end if;
  update public.sale_returns set total = round(v_total, 2) where id = v_ret;
  return jsonb_build_object('id', v_ret, 'return_no', v_no, 'total', round(v_total, 2));
end $$;

-- Customer balance (credit sales minus credit refunds; payments come in phase 3)
create or replace view public.customer_balances with (security_invoker = true) as
select c.id as customer_id,
       coalesce((select sum(paid_credit) from public.sales s where s.customer_id = c.id), 0)
     - coalesce((select sum(r.total) from public.sale_returns r join public.sales s on s.id = r.sale_id
                  where s.customer_id = c.id and r.refund_method = 'credit'), 0) as balance
from public.customers c;

revoke execute on function public.open_shift, public.close_shift, public.create_sale, public.return_sale, public.shift_expected_cash, public.has_role from public, anon;
grant execute on function public.open_shift, public.close_shift, public.create_sale, public.return_sale, public.shift_expected_cash, public.has_role to authenticated;
revoke all on public.customer_balances from anon;
grant select on public.customer_balances to authenticated;

-- Nightly reset must also clear sales data, because sale lines point at batches.
create or replace function public.reset_demo() returns void
language plpgsql security definer set search_path = public as $$
begin
  truncate public.sale_return_lines, public.sale_returns, public.sale_lines, public.sales,
           public.shifts, public.customers, public.movements, public.batches restart identity;
  delete from public.items;
  delete from public.suppliers;
  perform public.seed_demo();
  perform public.seed_store_extras();
  -- seed_demo() looks up the old admin/staff roles; give its rows to the new demo users
  update public.movements m set user_id = case when m.type = 'in' then
           (select id from public.profiles where role = 'owner' order by created_at limit 1)
         else (select id from public.profiles where role = 'cashier' order by created_at limit 1) end
   where m.user_id is null;
end $$;
revoke execute on function public.reset_demo() from public, anon, authenticated;
