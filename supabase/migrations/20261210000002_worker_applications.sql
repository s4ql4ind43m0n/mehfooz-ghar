-- Worker applications and HR review (report 4.7.1, 4.1.2; business rules BR-020 to BR-032).
--
-- Flow: anyone applies -> HR starts review -> HR records checks (identity, interview)
--       -> HR approves (needs a passed identity check and a passed HR interview) or rejects with a reason
--       -> the applicant creates an account with the same email -> HR activates the worker.
-- Every state change goes through a security-definer function; HR cannot set statuses directly.

-- HR no longer updates applications directly: all changes go through the functions below.
drop policy if exists worker_applications_hr_update on public.worker_applications;
revoke update on public.worker_applications from authenticated;

-- Direct inserts are replaced by submit_worker_application(), which also stores the chosen services.
drop policy if exists worker_applications_apply on public.worker_applications;
revoke insert on public.worker_applications from anon, authenticated;

grant select on public.worker_application_subcategories to authenticated;
create policy worker_application_subcategories_hr_read on public.worker_application_subcategories
  for select to authenticated using (public.is_admin_or_hr());

grant select on public.verifications to authenticated;
create policy verifications_hr_read on public.verifications
  for select to authenticated using (public.is_admin_or_hr());

grant select on public.admin_actions to authenticated;
create policy admin_actions_hr_read on public.admin_actions
  for select to authenticated using (public.is_admin_or_hr());

create or replace function public.log_admin_action(p_action text, p_type text, p_id uuid, p_meta jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.admin_actions (actor_id, action, target_type, target_id, metadata)
  values (auth.uid(), p_action, p_type, p_id, p_meta);
$$;
revoke execute on function public.log_admin_action(text, text, uuid, jsonb) from public, anon, authenticated;

create or replace function public.require_hr() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin_or_hr() then
    raise exception 'HR or admin only' using errcode = '42501';
  end if;
end $$;
revoke execute on function public.require_hr() from public, anon;

-- ------------------------------------------------------------------ apply
-- Returns nothing, so applicants can't probe other applications.
create or replace function public.submit_worker_application(
  p_full_name text, p_cnic text, p_phone text, p_email text, p_gender public.gender, p_date_of_birth date,
  p_city uuid, p_family public.service_family, p_subcategories uuid[],
  p_years_experience numeric default null, p_expected_rate numeric default null,
  p_expected_rate_unit public.rate_unit default null, p_cover_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  app uuid;
  n int;
begin
  if coalesce(trim(p_full_name), '') = '' or length(p_full_name) > 120 then
    raise exception 'full name is required' using errcode = '22023';
  end if;
  if p_cnic !~ '^\d{5}-\d{7}-\d$' then
    raise exception 'CNIC must look like 00000-0000000-0' using errcode = '22023';
  end if;
  if p_phone !~ '^03\d{2}-?\d{7}$' then
    raise exception 'phone must be a Pakistani mobile number' using errcode = '22023';
  end if;
  if p_email is not null and p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'email is not valid' using errcode = '22023';
  end if;
  if p_date_of_birth > (now() at time zone 'Asia/Karachi')::date - interval '18 years' then
    raise exception 'applicants must be 18 or older' using errcode = '22023';
  end if;
  if not exists (select 1 from public.cities where id = p_city and is_launched) then
    raise exception 'city is not open for applications' using errcode = '22023';
  end if;
  select count(*) into n from public.subcategories s join public.categories c on c.id = s.category_id
   where s.id = any(p_subcategories) and c.family = p_family;
  if coalesce(array_length(p_subcategories, 1), 0) = 0 or n <> array_length(p_subcategories, 1) then
    raise exception 'choose at least one service from the selected family' using errcode = '22023';
  end if;

  insert into public.worker_applications (full_name, cnic_number, phone, email, gender, date_of_birth, city_id,
         desired_service_family, years_experience, expected_rate, expected_rate_unit, cover_note)
  values (trim(p_full_name), p_cnic, p_phone, lower(nullif(trim(p_email), '')), p_gender, p_date_of_birth, p_city,
          p_family, p_years_experience, p_expected_rate, p_expected_rate_unit, nullif(trim(p_cover_note), ''))
  returning id into app;
  insert into public.worker_application_subcategories (application_id, subcategory_id)
  select app, unnest(p_subcategories);
end $$;
grant execute on function public.submit_worker_application(text, text, text, text, public.gender, date, uuid,
  public.service_family, uuid[], numeric, numeric, public.rate_unit, text) to anon, authenticated;

-- ------------------------------------------------------------------ review
create or replace function public.start_application_review(p_app uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_hr();
  update public.worker_applications set status = 'in_review', reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_app and status = 'pending_review';
  if not found then raise exception 'application is not waiting for review' using errcode = '42501'; end if;
  perform public.log_admin_action('start_review', 'worker_application', p_app);
end $$;

create or replace function public.record_verification(
  p_app uuid, p_method public.verification_method, p_result public.verification_result, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_hr();
  if coalesce(trim(p_note), '') = '' then
    raise exception 'a note is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.worker_applications where id = p_app and status = 'in_review') then
    raise exception 'start the review before recording checks' using errcode = '42501';
  end if;
  insert into public.verifications (application_id, method, result, note, verified_by)
  values (p_app, p_method, p_result, trim(p_note), auth.uid());
  perform public.log_admin_action('record_verification', 'worker_application', p_app,
    jsonb_build_object('method', p_method, 'result', p_result));
end $$;

create or replace function public.decide_application(p_app uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_hr();
  if not exists (select 1 from public.worker_applications where id = p_app and status = 'in_review') then
    raise exception 'only applications under review can be decided' using errcode = '42501';
  end if;
  if p_approve then
    -- BR-024/BR-029: a passed identity check and a passed HR interview are required.
    if not exists (select 1 from public.verifications where application_id = p_app and result = 'pass'
                   and method in ('manual_everisys', 'sms_8009', 'verisys_api', 'esahulat_biometric')) then
      raise exception 'record a passed identity check first' using errcode = '23514';
    end if;
    if not exists (select 1 from public.verifications where application_id = p_app and result = 'pass'
                   and method = 'hr_interview') then
      raise exception 'record a passed HR interview first' using errcode = '23514';
    end if;
    update public.worker_applications set status = 'approved', rejection_reason = null,
           reviewed_by = auth.uid(), reviewed_at = now() where id = p_app;
    perform public.log_admin_action('approve_worker', 'worker_application', p_app);
  else
    if coalesce(trim(p_reason), '') = '' then
      raise exception 'a rejection reason is required' using errcode = '22023';
    end if;
    update public.worker_applications set status = 'rejected', rejection_reason = trim(p_reason),
           reviewed_by = auth.uid(), reviewed_at = now() where id = p_app;
    perform public.log_admin_action('reject_application', 'worker_application', p_app);
  end if;
end $$;

-- BR-031: account access only after HR activates. The applicant signs up (as a client) with the
-- application's email; HR then turns that account into a published worker profile.
create or replace function public.activate_worker(p_app uuid, p_rate numeric, p_rate_unit public.rate_unit)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  a public.worker_applications%rowtype;
  uid uuid;
begin
  perform public.require_hr();
  select * into a from public.worker_applications where id = p_app for update;
  if not found or a.status <> 'approved' then
    raise exception 'only approved applications can be activated' using errcode = '42501';
  end if;
  if coalesce(p_rate, 0) <= 0 then
    raise exception 'set a rate above zero' using errcode = '22023';
  end if;
  if a.email is null then
    raise exception 'the application has no email to match an account' using errcode = '22023';
  end if;
  select id into uid from public.profiles where lower(email) = a.email;
  if uid is null then
    raise exception 'no account with this email yet; ask the applicant to sign up first' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.worker_profiles where id = uid) then
    raise exception 'this account is already a worker' using errcode = '23505';
  end if;
  if exists (select 1 from public.profiles where id = uid and role <> 'client') then
    raise exception 'staff accounts cannot be turned into workers' using errcode = '42501';
  end if;

  update public.profiles set role = 'worker', full_name = a.full_name, city_id = a.city_id where id = uid;
  insert into public.worker_profiles (id, application_id, bio, years_experience, rate, rate_unit, gender, status)
  values (uid, a.id, a.cover_note, a.years_experience, p_rate, p_rate_unit, a.gender, 'published');
  insert into public.worker_subcategories (worker_id, subcategory_id)
  select uid, subcategory_id from public.worker_application_subcategories where application_id = a.id;
  perform public.log_admin_action('activate_worker', 'worker_profile', uid, jsonb_build_object('application', a.id));
  return uid;
end $$;

grant execute on function public.start_application_review(uuid) to authenticated;
grant execute on function public.record_verification(uuid, public.verification_method, public.verification_result, text) to authenticated;
grant execute on function public.decide_application(uuid, boolean, text) to authenticated;
grant execute on function public.activate_worker(uuid, numeric, public.rate_unit) to authenticated;
