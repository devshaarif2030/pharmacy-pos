-- Usage for reorder suggestions counts POS sales (net of returns) as well as dispensing.
create or replace view public.item_stock with (security_invoker = true) as
select
  i.id as item_id,
  coalesce(sum(b.qty_remaining) filter (where b.expiry_date > current_date), 0)::int as on_hand,
  coalesce(sum(b.qty_remaining) filter (where b.expiry_date <= current_date), 0)::int as expired_qty,
  coalesce(sum(b.qty_remaining * b.unit_cost) filter (where b.expiry_date > current_date), 0)::numeric(14,2) as stock_value,
  min(b.expiry_date) filter (where b.qty_remaining > 0 and b.expiry_date > current_date) as next_expiry,
  coalesce((select -sum(m.qty) from public.movements m
             where m.item_id = i.id and m.reason in ('dispensed','sold','sale_return') and m.created_at > now() - interval '30 days'), 0)::int as used_30d
from public.items i
left join public.batches b on b.item_id = i.id
group by i.id;
