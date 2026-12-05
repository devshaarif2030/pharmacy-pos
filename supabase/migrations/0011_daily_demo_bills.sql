-- Demo only: after the nightly reset, ring up a few fictional bills as the
-- demo cashier so the dashboard is never empty. Needs pg_cron and the demo users.
create or replace function public.demo_add_bills(p_n int, p_from timestamptz, p_to timestamptz)
returns int language plpgsql security definer set search_path = public as $$
declare v_uid uuid; v_shift uuid; i int; v_lines jsonb; r jsonb; v_at timestamptz; v_made int := 0;
begin
  select id into v_uid from public.profiles where role = 'cashier' order by full_name limit 1;
  if v_uid is null or p_to <= p_from then return 0; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  select id into v_shift from public.shifts where user_id = v_uid and closed_at is null;
  if v_shift is null then
    perform public.open_shift(200);
    update public.shifts set opened_at = p_from - interval '10 minutes' where user_id = v_uid and closed_at is null;
  end if;
  for i in 1..p_n loop
    select jsonb_agg(jsonb_build_object('item_id', x.id, 'qty', coalesce(x.strip_size, x.units_per_pack) * (1 + floor(random() * 2))::int))
      into v_lines
      from (select it.id, it.strip_size, it.units_per_pack from public.items it join public.item_stock s on s.item_id = it.id
            where it.active and not it.rx_required and not it.controlled and s.on_hand > it.units_per_pack * 3
            order by random() limit 1 + floor(random() * 3)::int) x;
    if v_lines is null then exit; end if;
    begin r := public.create_sale(v_lines); exception when others then continue; end;
    v_at := p_from + (p_to - p_from) * ((i - 1 + random()) / p_n);
    update public.sales set created_at = v_at, paid_card = case when random() < 0.45 then total else 0 end where id = (r->>'id')::uuid;
    update public.sales set paid_cash = total - paid_card - paid_credit where id = (r->>'id')::uuid;
    update public.movements set created_at = v_at where reason = 'sold' and note = 'Bill #' || (r->>'bill_no');
    v_made := v_made + 1;
  end loop;
  return v_made;
end $$;
revoke all on function public.demo_add_bills(int, timestamptz, timestamptz) from public, anon, authenticated;

-- 03:00 UTC reset_demo wipes sales; 03:05 adds 6 bills, then 2 more every hour until 20:50 UTC.
select cron.schedule('demo-bills-morning', '5 3 * * *',
  $$select public.demo_add_bills(6, date_trunc('day', now()) + interval '15 minutes', now())$$);
select cron.schedule('demo-bills-hourly', '50 3-20 * * *',
  $$select public.demo_add_bills(2, date_trunc('hour', now()), now())$$);
