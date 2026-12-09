-- Admin tools: service on/off (BR-047, BR-048), worker suspension (BR-009, BR-120, BR-136),
-- review moderation (BR-112), staff roles (BR-135). Every change is logged in admin_actions (BR-121).

create or replace function public.require_admin() returns void language plpgsql stable set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'only an admin can do this' using errcode = '42501';
  end if;
end $$;

-- ----------------------------------------------------------- services on/off
-- Inactive services disappear from browsing for everyone but admins, and cannot be booked or applied for.
alter table public.subcategories add column if not exists is_active boolean not null default true;

drop policy if exists subcategories_read on public.subcategories;
create policy subcategories_read on public.subcategories for select to anon, authenticated
  using (is_active or public.is_admin());

create or replace function public.reject_inactive_service() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.subcategories where id = new.subcategory_id and is_active) then
    raise exception 'this service is not available right now' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger trg_appointments_active_service before insert on public.appointments
  for each row execute function public.reject_inactive_service();
create trigger trg_application_services_active before insert on public.worker_application_subcategories
  for each row execute function public.reject_inactive_service();

-- ------------------------------------------------------------- worker status
-- published <-> suspended; either -> terminated (final). A reason is always required.
create or replace function public.set_worker_status(p_worker uuid, p_status public.worker_profile_status, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare cur public.worker_profile_status;
begin
  perform public.require_admin();
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'give a reason' using errcode = '22023';
  end if;
  select status into cur from public.worker_profiles where id = p_worker for update;
  if not found then
    raise exception 'worker not found' using errcode = 'P0002';
  end if;
  if not ((cur = 'published' and p_status in ('suspended', 'terminated'))
       or (cur = 'suspended' and p_status in ('published', 'terminated'))) then
    raise exception 'cannot change a worker from % to %', cur, p_status using errcode = '22023';
  end if;
  update public.worker_profiles set status = p_status where id = p_worker;
  update public.profiles set is_active = (p_status = 'published') where id = p_worker;
  perform public.log_admin_action(
    case p_status when 'suspended' then 'suspend_worker' when 'terminated' then 'terminate_worker' else 'reinstate_worker' end,
    'worker_profile', p_worker, jsonb_build_object('from', cur, 'to', p_status, 'reason', trim(p_reason)));
end $$;
grant execute on function public.set_worker_status(uuid, public.worker_profile_status, text) to authenticated;

-- A worker who is not published cannot accept or start shifts (BR-009).
create or replace function public.reject_inactive_worker_shift() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('accepted', 'in_progress') and new.status is distinct from old.status
     and not exists (select 1 from public.worker_profiles where id = new.worker_id and status = 'published') then
    raise exception 'this worker''s account is not active' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_appointments_active_worker before update of status on public.appointments
  for each row execute function public.reject_inactive_worker_shift();

-- ---------------------------------------------------------- review moderation
-- Hidden reviews stay in the database (moderation record) but leave the public page and the average.
drop trigger if exists trg_reviews_audit on public.reviews;  -- replaced by the explicit log below, which keeps the reason

create or replace function public.moderate_review(p_review uuid, p_hide boolean, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare w uuid;
begin
  perform public.require_admin();
  if p_hide and coalesce(trim(p_reason), '') = '' then
    raise exception 'give a reason for hiding the review' using errcode = '22023';
  end if;
  update public.reviews
     set moderation_status = case when p_hide then 'hidden' else 'visible' end::public.review_moderation_status,
         moderated_by = auth.uid(), flagged_reason = nullif(trim(p_reason), ''), updated_at = now()
   where id = p_review
  returning worker_id into w;
  if w is null then
    raise exception 'review not found' using errcode = 'P0002';
  end if;
  update public.worker_profiles wp
     set rating_count = s.n, rating_avg = coalesce(s.avg, 0)
    from (select count(*) n, round(avg(rating)::numeric, 2) avg
            from public.reviews where worker_id = w and moderation_status = 'visible') s
   where wp.id = w;
  perform public.log_admin_action(case when p_hide then 'hide_review' else 'restore_review' end,
    'review', p_review, jsonb_build_object('reason', nullif(trim(p_reason), '')));
end $$;
grant execute on function public.moderate_review(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------- staff roles
-- Admins move accounts between client, hr and admin. Workers are made only through HR activation;
-- nobody changes their own role. The new role reaches the JWT at the user's next sign-in or refresh.
create or replace function public.set_user_role(p_user uuid, p_role public.user_role)
returns void language plpgsql security definer set search_path = '' as $$
declare cur public.user_role;
begin
  perform public.require_admin();
  if p_user = auth.uid() then
    raise exception 'you cannot change your own role' using errcode = '42501';
  end if;
  select role into cur from public.profiles where id = p_user for update;
  if not found then
    raise exception 'user not found' using errcode = 'P0002';
  end if;
  if cur not in ('client', 'hr', 'admin') or p_role not in ('client', 'hr', 'admin') then
    raise exception 'only client, HR and admin roles can be changed here' using errcode = '22023';
  end if;
  if cur = p_role then
    return;
  end if;
  update public.profiles set role = p_role where id = p_user;
  perform public.log_admin_action('change_role', 'profile', p_user, jsonb_build_object('from', cur, 'to', p_role));
end $$;
grant execute on function public.set_user_role(uuid, public.user_role) to authenticated;

-- Staff see every worker's services, including suspended and terminated workers.
create policy worker_subcategories_staff_read on public.worker_subcategories for select to authenticated
  using (public.is_admin_or_hr());
