-- Tiny read used by the daily /api/keepalive cron so the free project is not paused.
create or replace function public.keepalive() returns int
language sql stable security definer set search_path = public
as $$ select count(*)::int from public.items $$;
revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;
