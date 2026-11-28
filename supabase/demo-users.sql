-- Creates the three demo accounts (owner, cashier, store keeper). Replace CHANGE_ME with the same value as DEMO_PASSWORD.
do $$
declare u record;
begin
  for u in select * from (values
    ('admin@demo.clinic-stock.app', 'Demo Owner (DEMO)', 'owner'),
    ('staff@demo.clinic-stock.app', 'Demo Cashier (DEMO)', 'cashier'),
    ('store@demo.clinic-stock.app', 'Demo Store Keeper (DEMO)', 'storekeeper')) as t(email, full_name, role)
  loop
    if not exists (select 1 from auth.users where email = u.email) then
      with nu as (
        insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
          confirmation_token, recovery_token, email_change_token_new, email_change)
        values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', u.email,
          extensions.crypt('CHANGE_ME', extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.full_name), now(), now(), '', '', '', '')
        returning id, email
      )
      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      select gen_random_uuid(), nu.id, nu.id::text,
             jsonb_build_object('sub', nu.id::text, 'email', nu.email, 'email_verified', true), 'email', now(), now(), now()
        from nu;
    end if;
    update public.profiles p set role = u.role, full_name = u.full_name
      from auth.users au where au.id = p.id and au.email = u.email;
  end loop;
end $$;
