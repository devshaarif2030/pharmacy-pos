-- Staff see who made each stock movement in the activity log.
create policy "signed in read names" on public.profiles for select to authenticated using (true);
