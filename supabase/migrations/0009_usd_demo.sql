-- International demo: USD prices, neutral customers, totals rounded to the cent.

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
  v_total := round(v_subtotal - p_bill_discount + v_tax, 2);

  -- card and credit are given; whatever is left of the total is paid in cash
  p_paid_card := coalesce(p_paid_card, 0); p_paid_credit := coalesce(p_paid_credit, 0);
  if least(p_paid_card, p_paid_credit) < 0 then raise exception 'Payment cannot be negative'; end if;
  v_cash := v_total - p_paid_card - p_paid_credit;
  if v_cash < 0 then raise exception 'Card and credit (%) are more than the bill total (%)', p_paid_card + p_paid_credit, v_total; end if;
  if p_cash_received is not null and p_cash_received < v_cash then
    raise exception 'Cash received (%) is less than the cash due (%)', p_cash_received, v_cash;
  end if;
  if p_paid_credit > 0 then
    if p_customer_id is null then raise exception 'Choose a customer for a credit sale'; end if;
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


create or replace function public.seed_store_extras() returns void
language plpgsql security definer set search_path = public as $$
declare
  -- name, strength, pack label, units per pack, strip size, retail price per pack, rx, rack
  v_cat jsonb := '[
    ["Cetirizine","10 mg","Box",10,10,4.50,false,"A1"],
    ["Loratadine","10 mg","Box",10,10,5.20,false,"A1"],
    ["Paracetamol","500 mg","Box",20,10,3.20,false,"A2"],
    ["Ibuprofen","400 mg","Box",20,10,3.80,false,"A2"],
    ["Prednisolone","5 mg","Box",20,10,6.50,true,"A2"],
    ["Omeprazole","20 mg","Box",14,7,8.90,false,"A3"],
    ["Ondansetron","4 mg","Box",10,10,14.00,true,"A3"],
    ["Oral rehydration salts","20.5 g","Box",20,null,12.00,false,"A3"],
    ["Amoxicillin","500 mg","Box",20,10,9.80,true,"B1"],
    ["Amoxicillin oral suspension","250 mg/5 ml","Bottle",1,null,7.50,true,"B1"],
    ["Azithromycin","500 mg","Box",6,6,13.50,true,"B1"],
    ["Ciprofloxacin","500 mg","Box",10,10,10.50,true,"B1"],
    ["Metronidazole","400 mg","Box",20,10,6.20,true,"B2"],
    ["Clotrimazole cream","1%","Tube",1,null,6.40,false,"C1"],
    ["Hydrocortisone cream","1%","Tube",1,null,5.90,false,"C1"],
    ["Diclofenac gel","1%","Tube",1,null,9.50,false,"C2"],
    ["Chloramphenicol eye drops","0.5%","Bottle",1,null,6.80,false,"C3"],
    ["Salbutamol inhaler","100 mcg/dose","Inhaler",1,null,18.50,true,"C3"],
    ["Amlodipine","5 mg","Box",30,10,7.40,true,"D1"],
    ["Aspirin","75 mg","Box",30,10,2.90,false,"D1"],
    ["Atorvastatin","20 mg","Box",30,10,12.80,true,"D1"],
    ["Losartan","50 mg","Box",20,10,9.60,true,"D2"],
    ["Metformin","500 mg","Box",50,10,8.20,true,"D2"],
    ["Alcohol swabs","70%","Box",100,null,4.20,false,"E1"],
    ["Crepe bandage","7.5 cm","Roll",1,null,3.60,false,"E1"],
    ["Gauze swabs","10 x 10 cm","Pack",1,null,2.80,false,"E1"],
    ["Hypodermic needle","23G","Box",100,null,11.50,false,"E2"],
    ["IV cannula","20G","Piece",1,null,2.40,false,"E2"],
    ["Povidone-iodine","10%, 100 ml","Bottle",1,null,5.50,false,"E2"],
    ["Surgical gloves","Medium","Box",50,null,14.90,false,"E3"],
    ["Syringe","5 ml","Box",100,null,16.00,false,"E3"],
    ["Syringe","10 ml","Box",100,null,19.00,false,"E3"],
    ["Lidocaine","2%","Vial",1,null,3.80,true,"F1"],
    ["Ceftriaxone","1 g","Vial",1,null,6.90,true,"F1"],
    ["Normal saline","500 ml","Bag",1,null,4.20,false,"F2"],
    ["Insulin glargine","100 IU/ml","Pen",1,null,42.00,true,"Fridge"],
    ["Glucose test strips","Box of 50","Box",1,null,29.90,false,"G1"],
    ["Pregnancy test","Single","Piece",1,null,3.50,false,"G1"],
    ["Ferrous sulfate","200 mg","Box",30,10,4.10,false,"H1"],
    ["Vitamin D3","1000 IU","Box",10,10,5.60,false,"H1"]
  ]';
  c jsonb;
  v_item uuid; v_batch uuid; v_sup uuid; v_owner uuid;
begin
  for c in select * from jsonb_array_elements(v_cat) loop
    update public.items set pack_label = c->>2, units_per_pack = (c->>3)::int, strip_size = (c->>4)::int,
           retail_price = (c->>5)::numeric, rx_required = (c->>6)::boolean, rack = c->>7
     where name = c->>0 and strength = c->>1;
  end loop;

  -- Tramadol: a controlled medicine, so the pharmacist rule is visible in the demo
  if not exists (select 1 from public.items where name = 'Tramadol') then
    select id into v_sup from public.suppliers order by name limit 1;
    select p.id into v_owner from public.profiles p where p.role = 'owner' limit 1;
    insert into public.items (name, generic_name, form, strength, unit, category, reorder_point, reorder_qty, preferred_supplier_id,
                              pack_label, units_per_pack, strip_size, retail_price, rx_required, controlled, rack)
    values ('Tramadol', 'Tramadol HCl', 'capsule', '50 mg', 'capsule', 'Analgesic', 30, 100, v_sup,
            'Box', 10, 10, 8.40, true, true, 'Locked')
    returning id into v_item;
    insert into public.batches (item_id, batch_no, expiry_date, qty_received, qty_remaining, unit_cost, supplier_id, received_at)
    values (v_item, 'TRA-' || to_char(current_date - 40, 'YYMM') || '-118', current_date + 300, 100, 64, 0, v_sup, (current_date - 40) + time '10:00')
    returning id into v_batch;
    insert into public.movements (type, item_id, batch_id, qty, qty_after, reason, note, user_id, created_at)
    values ('in', v_item, v_batch, 100, 100, 'received', 'Opening stock (DEMO)', v_owner, (current_date - 40) + time '10:00'),
           ('out', v_item, v_batch, -36, 64, 'dispensed', 'Register entries (DEMO)', v_owner, (current_date - 2) + time '17:00');
  end if;

  -- fictional in-store barcodes (the 200 prefix is reserved for in-store use)
  update public.items i set barcode = '200' || lpad(x.n::text, 9, '0') || '7'
    from (select id, row_number() over (order by name, strength) as n from public.items) x
   where x.id = i.id and i.barcode is null;

  -- batch cost per base unit: trade price is 70 to 78% of retail
  update public.batches b set unit_cost = round(i.retail_price / i.units_per_pack * (0.70 + (abs(hashtext(b.batch_no)) % 9) / 100.0), 4)
    from public.items i where i.id = b.item_id and i.retail_price > 0;

  insert into public.customers (name, phone, credit_limit)
  select * from (values
    ('Northside Care Home (DEMO)', '555-0101', 1500::numeric),
    ('Greenway Clinic (DEMO)', '555-0102', 3000::numeric),
    ('J. Carter (DEMO)', '555-0103', 300::numeric),
    ('M. Lopez (DEMO)', '555-0104', 200::numeric)) as t(name, phone, credit_limit)
  where not exists (select 1 from public.customers);
end $$;
revoke execute on function public.seed_store_extras() from public, anon, authenticated;
