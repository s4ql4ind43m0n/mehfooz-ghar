-- Mehfooz Ghar: access control, timestamps and guarded state changes.
--
-- Model (docs/architecture/rls-policy-catalog.md, docs/system-design/database-schema.md):
--   * RLS is enabled on every table; with no policy a table is closed to
--     anon/authenticated and reachable only by service_role (Edge Functions).
--   * The role comes from the JWT claim `user_role`, minted from profiles.role.
--   * Status changes that carry business rules go through security-definer
--     functions instead of direct UPDATE grants.

-- ---------------------------------------------------------------- helpers
create or replace function public.app_role() returns text
language sql stable as $$
  select coalesce(auth.jwt() ->> 'user_role', case when auth.uid() is null then 'anon' else 'unknown' end)
$$;

create or replace function public.is_admin() returns boolean
language sql stable as $$ select public.app_role() = 'admin' $$;

create or replace function public.is_admin_or_hr() returns boolean
language sql stable as $$ select public.app_role() in ('admin', 'hr') $$;

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t record;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb using (table_schema, table_name)
    where c.table_schema = 'public' and c.column_name = 'updated_at' and tb.table_type = 'BASE TABLE'
  loop
    execute format('create trigger trg_%1$s_updated_at before update on public.%1$I
                    for each row execute function public.set_updated_at()', t.table_name);
  end loop;
end $$;

-- Fix to the July 2026 design: the audit trigger requires a signed-in actor,
-- so seeding and service-role maintenance (no auth.uid()) failed. Those writes
-- are not "direct admin writes"; they skip the per-admin audit row.
create or replace function public.emit_admin_action() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    insert into admin_actions (actor_id, action, target_type, target_id, metadata)
    values (auth.uid(), tg_argv[0], tg_argv[1], coalesce(new.id, old.id), jsonb_build_object('op', tg_op));
  end if;
  return coalesce(new, old);
end $$;

-- ------------------------------------------------- default deny everywhere
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('revoke all on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
revoke all on all functions in schema public from anon, authenticated;
grant execute on function public.app_role(), public.is_admin(), public.is_admin_or_hr() to anon, authenticated;

-- -------------------------------------------------- public catalogue (read)
do $$
declare t text;
begin
  foreach t in array array['cities', 'city_areas', 'categories', 'subcategories'] loop
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('create policy %1$s_read on public.%1$I for select to anon, authenticated using (true)', t);
    execute format('grant insert, update on public.%I to authenticated', t);
    execute format('create policy %1$s_admin_write on public.%1$I for all to authenticated
                    using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- ------------------------------------------------------------------ profiles
-- A client profile is created by trigger when an auth user signs up.
-- The role is always 'client' here; workers are created by approve-worker
-- (service role), HR/admin by an admin. Metadata cannot raise the role.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, role, full_name, email)
  values (new.id, 'client',
          coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'New user'),
          new.email)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

grant select on public.profiles to authenticated;
grant update (full_name, phone, city_id, language_pref, avatar_url) on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin_or_hr());
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- ---------------------------------------------------------- client addresses
grant select, insert, update, delete on public.client_addresses to authenticated;
create policy client_addresses_owner on public.client_addresses for all to authenticated
  using (client_id = auth.uid()) with check (client_id = auth.uid());

-- ------------------------------------------------------- worker applications
-- Anyone may apply without an account (BR-017). Applicants cannot read the
-- queue back, and cannot pre-set review fields. HR/admin review.
grant insert on public.worker_applications to anon, authenticated;
create policy worker_applications_apply on public.worker_applications for insert to anon, authenticated
  with check (status = 'pending_review' and reviewed_by is null and reviewed_at is null
              and rejection_reason is null);
grant select, update on public.worker_applications to authenticated;
create policy worker_applications_hr_read on public.worker_applications for select to authenticated
  using (public.is_admin_or_hr());
create policy worker_applications_hr_update on public.worker_applications for update to authenticated
  using (public.is_admin_or_hr()) with check (public.is_admin_or_hr());

-- ----------------------------------------------------------- worker profiles
-- Public reads go through worker_public_profiles (published only, no private
-- fields). Workers edit their own bio and photo; status and rate changes are
-- HR/admin actions performed by service-role functions (BR-039).
grant select on public.worker_profiles to authenticated;
grant update (bio, photo_url) on public.worker_profiles to authenticated;
create policy worker_profiles_select on public.worker_profiles for select to authenticated
  using (id = auth.uid() or public.is_admin_or_hr());
create policy worker_profiles_update_self on public.worker_profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

alter view public.worker_public_profiles set (security_barrier = true);
grant select on public.worker_public_profiles to anon, authenticated;
grant select on public.worker_public_credentials to anon, authenticated;
grant select on public.worker_subcategories to anon, authenticated;
create policy worker_subcategories_read on public.worker_subcategories for select to anon, authenticated
  using (exists (select 1 from public.worker_public_profiles v where v.id = worker_id));

-- -------------------------------------------------------------- appointments
create or replace function public.worker_is_bookable(p_worker uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from worker_profiles where id = p_worker and status = 'published')
$$;
grant execute on function public.worker_is_bookable(uuid) to authenticated;

grant select, insert on public.appointments to authenticated;
create policy appointments_select on public.appointments for select to authenticated
  using (client_id = auth.uid() or worker_id = auth.uid() or public.is_admin_or_hr());
create policy appointments_client_create on public.appointments for insert to authenticated
  with check (client_id = auth.uid() and public.app_role() = 'client' and status = 'requested'
              and accepted_start is null and price_agreed is null
              and public.worker_is_bookable(worker_id));

-- Allowed transitions (requirements UC-07/UC-08):
--   worker: requested -> accepted | rejected; accepted -> in_progress; in_progress -> completed
--   client: requested | accepted -> cancelled
create or replace function public.transition_appointment(p_id uuid, p_to appointment_status, p_reason text default null)
returns appointment_status
language plpgsql security definer set search_path = public as $$
declare
  a appointments%rowtype;
  me uuid := auth.uid();
begin
  select * into a from appointments where id = p_id for update;
  if not found or me is null or (me <> a.client_id and me <> a.worker_id) then
    raise exception 'appointment not found' using errcode = 'P0002';
  end if;

  if me = a.worker_id and (a.status, p_to) in (('requested', 'accepted'), ('requested', 'rejected'),
                                               ('accepted', 'in_progress'), ('in_progress', 'completed')) then
    null;
  elsif me = a.client_id and p_to = 'cancelled' and a.status in ('requested', 'accepted') then
    null;
  else
    raise exception 'transition % -> % not allowed', a.status, p_to using errcode = '42501';
  end if;

  if p_to in ('rejected', 'cancelled') and coalesce(trim(p_reason), '') = '' then
    raise exception 'a reason is required' using errcode = '22023';
  end if;

  update appointments
     set status = p_to,
         rejection_reason = case when p_to = 'rejected' then p_reason else rejection_reason end,
         cancellation_reason = case when p_to = 'cancelled' then p_reason else cancellation_reason end
   where id = p_id;
  return p_to;
end $$;
grant execute on function public.transition_appointment(uuid, appointment_status, text) to authenticated;

-- ------------------------------------------------------------------- reviews
-- One review per completed appointment, by its client. Visible reviews are
-- public. Posting a review moves the appointment to 'rated' and refreshes the
-- worker's rating aggregate.
grant select on public.reviews to anon, authenticated;
create policy reviews_public_read on public.reviews for select to anon, authenticated
  using (moderation_status = 'visible' or client_id = auth.uid() or public.is_admin_or_hr());

create or replace function public.submit_review(p_appointment uuid, p_rating int, p_text text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  a appointments%rowtype;
  rid uuid;
begin
  select * into a from appointments where id = p_appointment for update;
  if not found or a.client_id is distinct from auth.uid() then
    raise exception 'appointment not found' using errcode = 'P0002';
  end if;
  if a.status <> 'completed' then
    raise exception 'only completed appointments can be reviewed' using errcode = '42501';
  end if;

  insert into reviews (appointment_id, client_id, worker_id, rating, review_text)
  values (a.id, a.client_id, a.worker_id, p_rating, p_text)
  returning id into rid;

  update appointments set status = 'rated' where id = a.id;
  update worker_profiles w
     set rating_count = s.n, rating_avg = s.avg
    from (select count(*) n, round(avg(rating)::numeric, 2) avg
            from reviews where worker_id = a.worker_id and moderation_status = 'visible') s
   where w.id = a.worker_id;
  return rid;
end $$;
grant execute on function public.submit_review(uuid, int, text) to authenticated;

-- ------------------------------------------------------------- notifications
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notifications_own_read on public.notifications for select to authenticated
  using (recipient_id = auth.uid());
create policy notifications_own_mark_read on public.notifications for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

-- ------------------------------------------------------------------ consents
grant select, insert on public.consents to authenticated;
create policy consents_own on public.consents for select to authenticated
  using (subject_id = auth.uid() or public.is_admin_or_hr());
create policy consents_grant_own on public.consents for insert to authenticated
  with check (subject_id = auth.uid() and revoked_at is null);

-- Every other table (application_documents, verifications, credentials,
-- shift_events, interviews, recordings, permanent_staff_*, special_job_applications,
-- payments, disputes, commission_*, admin_actions, worker_service_areas,
-- availability_windows) stays closed until its feature ships with policies
-- and tests. See docs/RECONSTRUCTION_LOG.md.
