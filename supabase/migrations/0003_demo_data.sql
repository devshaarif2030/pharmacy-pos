-- DEMO data. Every item, supplier, batch and number below is fictional.
--
-- seed_demo()  inserts the demo clinic relative to today (40 items, 3 suppliers,
--              60 days of FEFO dispensing, expired / short-dated / low-stock states).
-- reset_demo() wipes stock data and calls seed_demo(). pg_cron runs it nightly at 03:00 UTC.
-- Both are callable only by the database owner.
--
-- Run once in the Supabase SQL editor after 0001 and 0002, and after creating the two
-- demo users (see README).

create or replace function public.seed_demo() returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff uuid := (select id from public.profiles where role = 'staff' order by created_at limit 1);
  v_admin uuid := (select id from public.profiles where role = 'admin' order by created_at limit 1);
  s1 uuid; s2 uuid; s3 uuid;
  v_item uuid; v_batch uuid;
  it jsonb; bt jsonb;
  d int; v_day timestamptz; v_need int; v_take int;
  r record;
  v_sup uuid; v_cost numeric; n int;
  v_items jsonb := '[
    ["Paracetamol","Paracetamol","tablet","500 mg","tablet","Analgesic",400,1000,1,38,[[-6,60,95,0.02],[24,300,70,0.02],[210,1000,20,0.02]]],
    ["Ibuprofen","Ibuprofen","tablet","400 mg","tablet","Analgesic",300,600,1,22,[[150,500,40,0.04]]],
    ["Amoxicillin","Amoxicillin","capsule","500 mg","capsule","Antibiotic",200,500,2,14,[[45,300,60,0.09],[320,500,10,0.09]]],
    ["Azithromycin","Azithromycin","tablet","500 mg","tablet","Antibiotic",60,150,2,3,[[80,120,50,0.35]]],
    ["Ciprofloxacin","Ciprofloxacin","tablet","500 mg","tablet","Antibiotic",100,200,2,5,[[12,90,80,0.12],[260,200,15,0.12]]],
    ["Metronidazole","Metronidazole","tablet","400 mg","tablet","Antibiotic",120,300,2,6,[[190,300,35,0.05]]],
    ["Amoxicillin oral suspension","Amoxicillin","suspension","250 mg/5 ml","bottle","Antibiotic",15,40,2,1,[[-12,8,120,2.10],[70,30,40,2.10]]],
    ["Omeprazole","Omeprazole","capsule","20 mg","capsule","Gastro",150,400,1,9,[[230,400,30,0.06]]],
    ["Oral rehydration salts","ORS","sachet","20.5 g","sachet","Gastro",100,300,1,7,[[55,200,45,0.15]]],
    ["Loratadine","Loratadine","tablet","10 mg","tablet","Allergy",60,200,1,2,[[400,200,25,0.05]]],
    ["Cetirizine","Cetirizine","tablet","10 mg","tablet","Allergy",80,200,1,4,[[28,100,70,0.03],[300,200,12,0.03]]],
    ["Salbutamol inhaler","Salbutamol","inhaler","100 mcg/dose","inhaler","Respiratory",10,30,3,1,[[160,24,40,3.20]]],
    ["Prednisolone","Prednisolone","tablet","5 mg","tablet","Steroid",100,300,2,4,[[85,200,50,0.04]]],
    ["Metformin","Metformin","tablet","500 mg","tablet","Diabetes",300,800,1,18,[[130,600,45,0.03]]],
    ["Amlodipine","Amlodipine","tablet","5 mg","tablet","Cardio",200,500,1,10,[[18,120,75,0.03],[350,500,10,0.03]]],
    ["Losartan","Losartan","tablet","50 mg","tablet","Cardio",150,400,1,8,[[240,400,30,0.05]]],
    ["Atorvastatin","Atorvastatin","tablet","20 mg","tablet","Cardio",150,400,1,7,[[110,250,55,0.06]]],
    ["Aspirin","Acetylsalicylic acid","tablet","75 mg","tablet","Cardio",150,400,1,6,[[-3,40,110,0.01],[180,400,20,0.01]]],
    ["Insulin glargine","Insulin glargine","injection","100 IU/ml","pen","Diabetes",8,20,2,0.3,[[40,10,60,14.50]]],
    ["Diclofenac gel","Diclofenac","cream","1%","tube","Analgesic",10,30,3,0.5,[[200,25,30,1.80]]],
    ["Hydrocortisone cream","Hydrocortisone","cream","1%","tube","Dermatology",8,20,3,0.3,[[65,12,50,1.40]]],
    ["Clotrimazole cream","Clotrimazole","cream","1%","tube","Dermatology",8,20,3,0.2,[[290,15,20,1.10]]],
    ["Chloramphenicol eye drops","Chloramphenicol","drops","0.5%","bottle","Eye",6,20,3,0.3,[[20,10,60,1.60],[180,20,10,1.60]]],
    ["Ondansetron","Ondansetron","tablet","4 mg","tablet","Gastro",40,100,2,1.5,[[95,60,40,0.18]]],
    ["Ceftriaxone","Ceftriaxone","injection","1 g","vial","Antibiotic",20,50,2,1,[[150,40,40,1.90]]],
    ["Lidocaine","Lidocaine","injection","2%","vial","Anaesthetic",15,40,2,0.6,[[75,30,50,0.95]]],
    ["Normal saline","Sodium chloride 0.9%","injection","500 ml","bag","IV fluids",20,60,3,1.2,[[330,60,20,1.20]]],
    ["Syringe","Disposable syringe","consumable","5 ml","piece","Consumables",200,1000,3,12,[[700,800,40,0.06]]],
    ["Syringe","Disposable syringe","consumable","10 ml","piece","Consumables",100,500,3,4,[[700,300,40,0.08]]],
    ["Hypodermic needle","Hypodermic needle","consumable","23G","piece","Consumables",200,1000,3,10,[[500,500,40,0.03]]],
    ["IV cannula","IV cannula","consumable","20G","piece","Consumables",30,100,3,1.5,[[420,60,45,0.55]]],
    ["Gauze swabs","Gauze swab","consumable","10 x 10 cm","pack","Consumables",50,200,3,3,[[600,150,35,0.40]]],
    ["Crepe bandage","Crepe bandage","consumable","7.5 cm","roll","Consumables",20,60,3,0.7,[[650,40,30,0.70]]],
    ["Surgical gloves","Nitrile gloves","consumable","Medium","pair","Consumables",200,1000,3,16,[[380,600,40,0.09]]],
    ["Alcohol swabs","Isopropyl alcohol swab","consumable","70%","piece","Consumables",200,800,3,8,[[34,150,70,0.01],[540,800,15,0.01]]],
    ["Povidone-iodine","Povidone-iodine","consumable","10%, 100 ml","bottle","Consumables",6,20,3,0.4,[[260,15,40,1.30]]],
    ["Glucose test strips","Glucose test strip","consumable","Box of 50","box","Diagnostics",6,20,3,0.3,[[9,4,90,8.50],[200,10,20,8.50]]],
    ["Pregnancy test","hCG test strip","consumable","Single","piece","Diagnostics",15,50,3,0.6,[[170,30,30,0.45]]],
    ["Vitamin D3","Cholecalciferol","capsule","1000 IU","capsule","Supplements",100,300,1,3,[[480,300,25,0.04]]],
    ["Ferrous sulfate","Ferrous sulfate","tablet","200 mg","tablet","Supplements",100,300,1,5,[[58,160,55,0.02]]]
  ]';
begin
  if v_staff is null then v_staff := v_admin; end if;
  perform setseed(0.42);

  if exists (select 1 from public.items) then raise exception 'Items already exist. Use reset_demo().'; end if;

  insert into public.suppliers (name, contact_name, phone, email, lead_time_days) values
    ('Northgate Medical Supplies (DEMO)', 'A. Rahman', '+1 555 0100', 'orders@northgate.example', 5) returning id into s1;
  insert into public.suppliers (name, contact_name, phone, email, lead_time_days) values
    ('Crescent Pharma Distributors (DEMO)', 'L. Ortega', '+1 555 0101', 'sales@crescent.example', 7) returning id into s2;
  insert into public.suppliers (name, contact_name, phone, email, lead_time_days) values
    ('Bluewell Surgical (DEMO)', 'K. Osei', '+1 555 0102', 'hello@bluewell.example', 10) returning id into s3;

  -- items + batches (received in the past, each with an "in" movement)
  for it in select * from jsonb_array_elements(v_items) loop
    insert into public.items (name, generic_name, form, strength, unit, category, reorder_point, reorder_qty, preferred_supplier_id)
    values (it->>0, it->>1, it->>2, it->>3, it->>4, it->>5, (it->>6)::int, (it->>7)::int,
            case (it->>8)::int when 1 then s1 when 2 then s2 else s3 end)
    returning id into v_item;

    for bt in select * from jsonb_array_elements(it->10) loop
      insert into public.batches (item_id, batch_no, expiry_date, qty_received, qty_remaining, unit_cost, supplier_id, received_at)
      values (v_item,
              upper(substr(it->>1, 1, 3)) || '-' || to_char(current_date - (bt->>2)::int, 'YYMM') || '-' || lpad((floor(random()*900)+100)::text, 3, '0'),
              current_date + (bt->>0)::int, (bt->>1)::int, (bt->>1)::int, (bt->>3)::numeric,
              case (it->>8)::int when 1 then s1 when 2 then s2 else s3 end,
              (current_date - (bt->>2)::int) + time '10:00')
      returning id into v_batch;
      insert into public.movements (type, item_id, batch_id, qty, qty_after, reason, note, user_id, created_at)
      values ('in', v_item, v_batch, (bt->>1)::int, (bt->>1)::int, 'received', 'Opening stock (DEMO)', v_admin,
              (current_date - (bt->>2)::int) + time '10:00');
    end loop;
  end loop;

  -- 60 days of dispensing, FEFO, using only batches already received and not yet expired that day
  for d in reverse 60..1 loop
    for it in select * from jsonb_array_elements(v_items) loop
      select id into v_item from public.items where name = it->>0 and strength = it->>3 and form = it->>2;
      v_need := floor((it->>9)::numeric * (0.4 + random() * 1.2) + random())::int;
      continue when v_need <= 0;
      v_day := (current_date - d) + make_interval(hours => 9 + floor(random()*9)::int, mins => floor(random()*60)::int);
      for r in
        select id, qty_remaining from public.batches
         where item_id = v_item and qty_remaining > 0 and received_at <= v_day and expiry_date > (current_date - d)
         order by expiry_date, received_at
      loop
        exit when v_need = 0;
        v_take := least(v_need, r.qty_remaining);
        update public.batches set qty_remaining = qty_remaining - v_take where id = r.id;
        insert into public.movements (type, item_id, batch_id, qty, qty_after, reason, user_id, created_at)
        values ('out', v_item, r.id, -v_take, r.qty_remaining - v_take, 'dispensed', v_staff, v_day);
        v_need := v_need - v_take;
      end loop;
    end loop;
  end loop;

  -- a few realistic adjustments
  select b.id, b.item_id, b.qty_remaining into r from public.batches b join public.items i on i.id = b.item_id
   where i.name = 'Normal saline' limit 1;
  if r.qty_remaining > 2 then
    update public.batches set qty_remaining = qty_remaining - 2 where id = r.id;
    insert into public.movements (type, item_id, batch_id, qty, qty_after, reason, note, user_id, created_at)
    values ('adjust', r.item_id, r.id, -2, r.qty_remaining - 2, 'damaged', 'Bags punctured in delivery (DEMO)', v_staff, now() - interval '3 days');
  end if;

  -- Deliveries received this morning, some short-dated, so the dashboard shows 30/60/90-day states.
  perform setseed(0.7);
  n := 0;
  for r in select * from (values
    ('Povidone-iodine',18,20),('IV cannula',420,100),('Metformin',140,800),('Ibuprofen',330,600),
    ('Atorvastatin',290,400),('Hydrocortisone cream',45,20),('Ferrous sulfate',380,300),('Surgical gloves',600,1000),
    ('Salbutamol inhaler',75,30),('Insulin glargine',26,20),('Azithromycin',52,150),('Amoxicillin oral suspension',21,40),
    ('Lidocaine',88,40),('Crepe bandage',640,60)) t(name, exp_days, qty)
  loop
    select id, preferred_supplier_id into v_item, v_sup from public.items where name = r.name limit 1;
    select unit_cost into v_cost from public.batches where item_id = v_item order by received_at desc limit 1;
    n := n + 1;
    v_day := current_date + time '08:30' + make_interval(mins => n * 6);
    insert into public.batches (item_id, batch_no, expiry_date, qty_received, qty_remaining, unit_cost, supplier_id, received_at)
    values (v_item, upper(substr((select generic_name from public.items where id = v_item), 1, 3)) || '-' || to_char(current_date, 'YYMM') || '-' || lpad((floor(random()*900)+100)::text, 3, '0'),
            current_date + r.exp_days, r.qty, r.qty, coalesce(v_cost, 0), v_sup, v_day)
    returning id into v_batch;
    insert into public.movements (type, item_id, batch_id, qty, qty_after, reason, note, user_id, created_at)
    values ('in', v_item, v_batch, r.qty, r.qty, 'received',
            case when r.exp_days <= 30 then 'Short-dated stock from supplier (DEMO)' else 'Weekly delivery (DEMO)' end, v_staff, v_day);
  end loop;

  -- Old batches that expired before anyone dispensed from them in the last 60 days.
  for r in select * from (values
    ('Clotrimazole cream',-16,20,6),('Normal saline',-21,40,9),('Vitamin D3',-26,300,80),
    ('Diclofenac gel',-28,25,4),('Pregnancy test',-30,40,12)) t(name, exp_days, qty, left_qty)
  loop
    select id, preferred_supplier_id into v_item, v_sup from public.items where name = r.name limit 1;
    select unit_cost into v_cost from public.batches where item_id = v_item order by received_at desc limit 1;
    v_day := current_date - 200 + time '10:00';
    insert into public.batches (item_id, batch_no, expiry_date, qty_received, qty_remaining, unit_cost, supplier_id, received_at)
    values (v_item, upper(substr((select generic_name from public.items where id = v_item), 1, 3)) || '-' || to_char(v_day, 'YYMM') || '-' || lpad((floor(random()*900)+100)::text, 3, '0'),
            current_date + r.exp_days, r.qty, r.left_qty, coalesce(v_cost, 0), v_sup, v_day)
    returning id into v_batch;
    insert into public.movements (type, item_id, batch_id, qty, qty_after, reason, note, user_id, created_at) values
      ('in', v_item, v_batch, r.qty, r.qty, 'received', 'Opening stock (DEMO)', v_staff, v_day),
      ('out', v_item, v_batch, -(r.qty - r.left_qty), r.left_qty, 'dispensed', null, v_staff, v_day + interval '45 days');
  end loop;
end $$;

create or replace function public.reset_demo() returns void
language plpgsql security definer set search_path = public as $$
begin
  truncate public.movements, public.batches restart identity;
  delete from public.items;
  delete from public.suppliers;
  perform public.seed_demo();
end $$;

revoke execute on function public.seed_demo(), public.reset_demo() from public, anon, authenticated;

-- Demo accounts cannot change their password or email through the API,
-- so the one-click demo login keeps working.
create or replace function public.protect_demo_users() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.email like '%@demo.clinic-stock.app' and session_user = 'supabase_auth_admin'
     and (new.encrypted_password is distinct from old.encrypted_password or new.email is distinct from old.email) then
    raise exception 'Demo accounts cannot change password or email';
  end if;
  return new;
end $$;
revoke execute on function public.protect_demo_users from public, anon, authenticated;

drop trigger if exists protect_demo_users on auth.users;
create trigger protect_demo_users before update on auth.users
for each row execute function public.protect_demo_users();

create extension if not exists pg_cron;
select cron.schedule('reset-demo-nightly', '0 3 * * *', $$select public.reset_demo()$$);
