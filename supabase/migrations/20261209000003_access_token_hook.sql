-- Custom access token hook: copies profiles.role into the JWT as `user_role`.
-- Every RLS policy reads that claim through public.app_role().
-- Enabled in supabase/config.toml ([auth.hook.custom_access_token]) and, in
-- hosted projects, under Authentication > Hooks.
create or replace function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
-- Supabase Auth calls this with its own search_path, so every name is schema-qualified.
declare
  claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  r public.user_role;
begin
  select role into r from public.profiles
   where id = (event ->> 'user_id')::uuid and is_active;
  if r is not null then
    claims := jsonb_set(claims, '{user_role}', to_jsonb(r::text));
  else
    claims := claims - 'user_role';
  end if;
  return jsonb_set(event, '{claims}', claims);
end $$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
grant select (id, role, is_active) on public.profiles to supabase_auth_admin;
create policy profiles_auth_hook_read on public.profiles for select to supabase_auth_admin using (true);
