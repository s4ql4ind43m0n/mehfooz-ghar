-- Workers can start a shift only on or after its booked date (Asia/Karachi).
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

  -- A shift can't start before its booked date, in Pakistan time (found in browser testing, 10 Dec 2026).
  if p_to = 'in_progress' and (now() at time zone 'Asia/Karachi')::date < a.requested_date then
    raise exception 'a shift cannot start before its booked date (%)', a.requested_date using errcode = '23514';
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
