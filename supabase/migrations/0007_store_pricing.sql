-- Turns the demo items into a medical store catalogue: packs, strips, PKR prices,
-- barcodes, racks, prescription flags, one controlled item and a few credit customers.
-- Called by reset_demo() after seed_demo(). Safe to run more than once.
create or replace function public.seed_store_extras() returns void
language plpgsql security definer set search_path = public as $$
declare
  -- name, strength, pack label, units per pack, strip size, retail price per pack (PKR), rx, rack
  v_cat jsonb := '[
    ["Cetirizine","10 mg","Box",10,10,85,false,"A1"],
    ["Loratadine","10 mg","Box",10,10,120,false,"A1"],
    ["Paracetamol","500 mg","Box",20,10,60,false,"A2"],
    ["Ibuprofen","400 mg","Box",20,10,90,false,"A2"],
    ["Prednisolone","5 mg","Box",20,10,70,true,"A2"],
    ["Omeprazole","20 mg","Box",14,7,240,false,"A3"],
    ["Ondansetron","4 mg","Box",10,10,350,true,"A3"],
    ["Oral rehydration salts","20.5 g","Box",20,null,600,false,"A3"],
    ["Amoxicillin","500 mg","Box",20,10,320,true,"B1"],
    ["Amoxicillin oral suspension","250 mg/5 ml","Bottle",1,null,180,true,"B1"],
    ["Azithromycin","500 mg","Box",6,6,420,true,"B1"],
    ["Ciprofloxacin","500 mg","Box",10,10,260,true,"B1"],
    ["Metronidazole","400 mg","Box",20,10,95,true,"B2"],
    ["Clotrimazole cream","1%","Tube",1,null,190,false,"C1"],
    ["Hydrocortisone cream","1%","Tube",1,null,160,false,"C1"],
    ["Diclofenac gel","1%","Tube",1,null,280,false,"C2"],
    ["Chloramphenicol eye drops","0.5%","Bottle",1,null,110,false,"C3"],
    ["Salbutamol inhaler","100 mcg/dose","Inhaler",1,null,520,true,"C3"],
    ["Amlodipine","5 mg","Box",30,10,210,true,"D1"],
    ["Aspirin","75 mg","Box",30,10,55,false,"D1"],
    ["Atorvastatin","20 mg","Box",30,10,480,true,"D1"],
    ["Losartan","50 mg","Box",20,10,330,true,"D2"],
    ["Metformin","500 mg","Box",50,10,190,true,"D2"],
    ["Alcohol swabs","70%","Box",100,null,250,false,"E1"],
    ["Crepe bandage","7.5 cm","Roll",1,null,140,false,"E1"],
    ["Gauze swabs","10 x 10 cm","Pack",1,null,90,false,"E1"],
    ["Hypodermic needle","23G","Box",100,null,450,false,"E2"],
    ["IV cannula","20G","Piece",1,null,120,false,"E2"],
    ["Povidone-iodine","10%, 100 ml","Bottle",1,null,230,false,"E2"],
    ["Surgical gloves","Medium","Box",50,null,1450,false,"E3"],
    ["Syringe","5 ml","Box",100,null,1200,false,"E3"],
    ["Syringe","10 ml","Box",100,null,1500,false,"E3"],
    ["Lidocaine","2%","Vial",1,null,95,true,"F1"],
    ["Ceftriaxone","1 g","Vial",1,null,310,true,"F1"],
    ["Normal saline","500 ml","Bag",1,null,160,false,"F2"],
    ["Insulin glargine","100 IU/ml","Pen",1,null,2850,true,"Fridge"],
    ["Glucose test strips","Box of 50","Box",1,null,2400,false,"G1"],
    ["Pregnancy test","Single","Piece",1,null,120,false,"G1"],
    ["Ferrous sulfate","200 mg","Box",30,10,120,false,"H1"],
    ["Vitamin D3","1000 IU","Box",10,10,350,false,"H1"]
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
            'Box', 10, 10, 180, true, true, 'Locked')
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

  -- batch cost in PKR per base unit: trade price is 78 to 86% of retail
  update public.batches b set unit_cost = round(i.retail_price / i.units_per_pack * (0.78 + (abs(hashtext(b.batch_no)) % 9) / 100.0), 4)
    from public.items i where i.id = b.item_id and i.retail_price > 0 and b.unit_cost < 20 and i.retail_price / i.units_per_pack > b.unit_cost * 3;

  insert into public.customers (name, phone, credit_limit)
  select * from (values
    ('Bilal Traders (DEMO)', '0300-0000101', 15000::numeric),
    ('Sana Clinic (DEMO)', '0300-0000102', 40000::numeric),
    ('Mr. Kamran (DEMO)', '0300-0000103', 5000::numeric),
    ('Mrs. Ayesha (DEMO)', '0300-0000104', 3000::numeric)) as t(name, phone, credit_limit)
  where not exists (select 1 from public.customers);
end $$;
revoke execute on function public.seed_store_extras() from public, anon, authenticated;
