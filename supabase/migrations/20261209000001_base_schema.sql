-- Mehfooz Ghar: base schema (tables, enums, views, audit trigger).
-- Source of truth for shapes: docs/system-design/database-schema.md.
-- Statements are ordered so no table references one that does not exist yet.
-- Access control is added in the next migration; RLS is enabled there on every table.

create extension if not exists btree_gist;

create type user_role as enum ('client', 'worker', 'admin', 'hr', 'owner');

create type gender as enum ('male', 'female', 'other', 'prefer_not_to_say');

create type application_status as enum
  ('pending_review', 'in_review', 'approved', 'rejected');

create type verification_method as enum
  ('manual_everisys', 'sms_8009', 'verisys_api', 'esahulat_biometric', 'credential', 'reference', 'hr_interview');
-- manual_everisys = NADRA online e-Verisys portal check (admin-run, MVP);
-- sms_8009        = NADRA SMS-8009 identity check (admin-run, MVP);
-- verisys_api     = automated Verisys API (phase 2, ADR-08).
-- The two manual values replace the earlier single `manual_nadra` so the
-- admin recorder (APP-25) can log *which* manual channel was used; the
-- approval gate treats all three NADRA-family passes equivalently (see
-- business-layer-design.md §3). Coordinated with ADR-08 (integrations.md §7.1).

create type verification_result as enum ('pass', 'fail', 'inconclusive');

create type worker_profile_status as enum
  ('unpublished', 'published', 'suspended', 'terminated');

create type rate_unit as enum ('hourly', 'per_shift', 'monthly');

create type appointment_status as enum
  ('requested', 'accepted', 'rejected', 'cancelled', 'in_progress', 'completed', 'rated');

create type permanent_request_status as enum
  ('submitted', 'under_review', 'candidates_proposed', 'interviewing', 'placed', 'closed');

create type special_job_status as enum
  ('submitted', 'triaged', 'matched', 'closed');

create type interview_status as enum
  ('requested', 'scheduled', 'in_progress', 'completed', 'cancelled', 'no_show');

create type interview_context as enum
  ('standalone', 'permanent_request', 'special_job', 'hr_applicant');

create type consent_scope as enum ('data_processing', 'recording', 'marketing');

create type shift_event_type as enum
  ('on_my_way', 'arrived', 'checked_in', 'checked_out',
   'cancelled_by_worker', 'cancelled_by_client');

create type payment_method as enum ('cash', 'bank_transfer', 'wallet', 'gateway');

create type payment_status as enum ('pending', 'confirmed', 'disputed', 'refunded');

create type notification_channel as enum ('in_app', 'email', 'sms', 'whatsapp');

create type review_moderation_status as enum ('visible', 'flagged', 'hidden');

create type service_family as enum ('healthcare', 'domestic_office');

create type dispute_status as enum ('open', 'under_review', 'resolved', 'rejected');

create type dispute_reason_type as enum
  ('payment', 'service_quality', 'no_show', 'safety', 'other');

create table cities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,          -- 'Lahore', 'Karachi', 'Islamabad', ...
  is_launched boolean not null default false,  -- Lahore = true at MVP launch
  created_at timestamptz not null default now()
);

create table city_areas (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references cities(id),
  name text not null,                  -- 'Gulberg', 'DHA', 'Model Town', ...
  display_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (city_id, name)
);

create index idx_city_areas_city on city_areas(city_id);

create table categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,           -- 'healthcare' | 'domestic-office'
  name text not null,
  family service_family not null,
  description text,
  display_order int not null default 0,
  created_at timestamptz not null default now()
);

create table subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id),
  slug text not null unique,          -- 'icu-nurse', 'housekeeper', ...
  name text not null,
  description text,
  display_order int not null default 0,
  created_at timestamptz not null default now()
);

create index idx_subcategories_category on subcategories(category_id);

create table credentials (
  id uuid primary key default gen_random_uuid(),
  name text not null,                  -- 'Nursing Attendant Certificate', 'PNC Registration', ...
  issuing_body text not null,          -- 'Punjab Nurses Examination Board', 'Pakistan Nursing Council', ...
  service_family service_family,       -- nullable: which family this credential belongs to
                                       -- (filters the admin recorder dropdown); null = general/cross-family
  display_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (name, issuing_body)
);

create index idx_credentials_family on credentials(service_family);

create table recordings (
  id uuid primary key default gen_random_uuid(),
  session_type text not null check (session_type in ('interview', 'shift')),
  session_id uuid not null,          -- interviews.id or a future shift_sessions.id
  storage_path text,                 -- private `recordings` bucket, or Daily cloud-recording ref
  consent_ids uuid[] not null,        -- consents.id rows covering all required parties
  retention_expires_at timestamptz not null,   -- default policy: +30 days (feasibility §P2-1)
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'client',
  full_name text not null,
  phone text unique,
  email text unique,
  city_id uuid references cities(id),
  language_pref text not null default 'en',       -- 'en' | 'ur' (RTL-ready, P2-6)
  avatar_url text,                                  -- public storage path, nullable
  is_active boolean not null default true,          -- false on suspend/terminate
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_profiles_role on profiles(role);
create index idx_profiles_city on profiles(city_id);

create table client_addresses (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references profiles(id) on delete cascade,
  label text not null,                 -- 'Home', 'Mother's house', 'Office', ...
  address text not null,
  city_id uuid not null references cities(id),
  area text,                            -- optional, aligns with city_areas.name
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_client_addresses_client on client_addresses(client_id);

-- at most one default address per client
create unique index uq_client_default_address
  on client_addresses(client_id) where is_default;

create table worker_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  cnic_number text not null,               -- format-validated at app layer, not unique
                                            -- (re-applications after rejection are allowed)
  phone text not null,
  email text,
  gender gender not null,
  date_of_birth date not null,
  city_id uuid not null references cities(id),
  desired_service_family service_family not null,
  expected_rate numeric(10,2),
  expected_rate_unit rate_unit,
  years_experience numeric(4,1),
  cover_note text,
  status application_status not null default 'pending_review',
  rejection_reason text,
  reviewed_by uuid references profiles(id),   -- admin/hr who last actioned it
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_worker_applications_status on worker_applications(status);
create index idx_worker_applications_cnic on worker_applications(cnic_number);

create table worker_application_subcategories (
  application_id uuid not null references worker_applications(id) on delete cascade,
  subcategory_id uuid not null references subcategories(id),
  primary key (application_id, subcategory_id)
);

create table application_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references worker_applications(id) on delete cascade,
  doc_type text not null check (doc_type in
    ('cnic_front', 'cnic_back', 'selfie', 'certificate', 'reference_letter')),
  storage_path text not null,      -- bucket application-docs, key application_id/...
  uploaded_at timestamptz not null default now()
);

create index idx_application_documents_app on application_documents(application_id);

create table verifications (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references worker_applications(id),
  method verification_method not null,
  result verification_result not null,
  nadra_reference text,                 -- e-Verisys transaction/reference id, nullable
  documents_checked text[],             -- doc_type values covered by this check
  credential_id uuid references credentials(id),  -- set only when method='credential': the specific
                                        -- named certificate + issuing body this check verified (catalog §3.3).
                                        -- Null for NADRA/SMS/reference/HR-interview checks. Surfaced
                                        -- public-safe via worker_public_credentials (§4.2b).
  note text not null,                   -- free-text audit note, required
  verified_by uuid not null references profiles(id),   -- admin/hr actor
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index idx_verifications_application on verifications(application_id);
create index idx_verifications_verified_by on verifications(verified_by);

-- Immutability: no UPDATE or DELETE policy exists for any role, and a
-- trigger rejects both regardless of caller (including definer-context
-- service-role calls), enforcing append-only at the database:

create function reject_verifications_mutation() returns trigger as $$
begin
  raise exception 'verifications is append-only';
end;
$$ language plpgsql;

create trigger trg_verifications_no_update
  before update or delete on verifications
  for each row execute function reject_verifications_mutation();

create table worker_profiles (
  id uuid primary key references profiles(id),   -- 1:1 with the worker's profile row
  application_id uuid not null references worker_applications(id),
  bio text,
  photo_url text,                    -- public bucket profile-photos
  years_experience numeric(4,1),
  rate numeric(10,2) not null,
  rate_unit rate_unit not null default 'hourly',
  gender gender not null,
  status worker_profile_status not null default 'unpublished',
  rating_avg numeric(3,2) not null default 0,     -- maintained by trigger, see reviews
  rating_count int not null default 0,
  is_featured boolean not null default false,      -- admin-curated homepage feature flag,
                                                    -- read by sync-featured-workers (interface-design §1.10)
  suspended_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_worker_profiles_status on worker_profiles(status);
create index idx_worker_profiles_rate on worker_profiles(rate);

create table worker_subcategories (
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  subcategory_id uuid not null references subcategories(id),
  primary key (worker_id, subcategory_id)
);

create table worker_service_areas (
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  city_id uuid not null references cities(id),
  area text not null,        -- neighborhood/area label, free text seeded from a city area list
  primary key (worker_id, city_id, area)
);

create table availability_windows (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  constraint chk_availability_window check (start_time < end_time)
);

create index idx_availability_worker on availability_windows(worker_id);

create view worker_public_profiles as
select
  wp.id,
  p.full_name as display_name,
  wp.photo_url,
  wp.bio,
  wp.years_experience,
  wp.rate,
  wp.rate_unit,
  wp.gender,
  wp.rating_avg,
  wp.rating_count,
  p.city_id,
  true as verified   -- always true for rows in this view: only approved workers exist here
from worker_profiles wp
join profiles p on p.id = wp.id
where wp.status = 'published';

grant select on worker_public_profiles to anon, authenticated;

create view worker_public_credentials as
select
  wp.id            as worker_id,
  c.id             as credential_id,
  c.name           as credential_name,
  c.issuing_body   as issuing_body,
  v.verified_at::date as verified_on   -- date only: recency signal without admin working-hour patterns
from verifications v
join credentials c          on c.id = v.credential_id
join worker_applications wa on wa.id = v.application_id
join worker_profiles wp     on wp.application_id = wa.id
where v.method = 'credential'
  and v.result = 'pass'
  and v.credential_id is not null
  and wp.status = 'published';

grant select on worker_public_credentials to anon, authenticated;

create table appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references profiles(id),
  worker_id uuid not null references worker_profiles(id),
  subcategory_id uuid not null references subcategories(id),

  -- patient/service snapshot — embedded, not a normalized `patients` table (see rationale)
  patient_name text not null,
  patient_age int,
  patient_gender gender,
  patient_notes text,
  service_address text not null,
  service_city_id uuid not null references cities(id),
  service_area text,

  requested_date date not null,
  requested_window_start time not null,
  requested_window_end time not null,
  accepted_start timestamptz,          -- set by worker on accept
  accepted_end timestamptz,

  status appointment_status not null default 'requested',
  rejection_reason text,
  cancellation_reason text,

  price_agreed numeric(10,2),
  rate_unit rate_unit not null default 'hourly',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_appointments_client on appointments(client_id);
create index idx_appointments_worker on appointments(worker_id);
create index idx_appointments_status on appointments(status);
create index idx_appointments_worker_status on appointments(worker_id, status);

create table shift_events (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id),
  event_type shift_event_type not null,
  lat numeric(9,6),
  lng numeric(9,6),
  recorded_at timestamptz not null default now(),
  recorded_by uuid not null references profiles(id)   -- always the worker, except cancellation events
);

create index idx_shift_events_appointment on shift_events(appointment_id, recorded_at);

create table permanent_staff_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references profiles(id),
  subcategory_id uuid not null references subcategories(id),
  patient_details text,             -- free text; same minimization stance as §5.1
  preferred_worker_id uuid references worker_profiles(id),
  salary_min numeric(10,2),
  salary_max numeric(10,2),
  start_date date,
  requirements text,
  status permanent_request_status not null default 'submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_permanent_requests_client on permanent_staff_requests(client_id);
create index idx_permanent_requests_status on permanent_staff_requests(status);

create table permanent_staff_candidates (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references permanent_staff_requests(id) on delete cascade,
  worker_id uuid not null references worker_profiles(id),
  proposed_by uuid not null references profiles(id),   -- admin/hr
  proposed_at timestamptz not null default now(),
  client_decision text check (client_decision in ('pending', 'interested', 'declined')) default 'pending',
  decided_at timestamptz,
  unique (request_id, worker_id)
);

create table special_job_applications (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references profiles(id),
  title text not null,
  description text not null,
  service_family service_family,
  budget_range text,
  status special_job_status not null default 'submitted',
  admin_notes text,
  matched_worker_id uuid references worker_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_special_jobs_status on special_job_applications(status);

create table interviews (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references profiles(id),
  worker_id uuid references worker_profiles(id),          -- null while context = hr_applicant pre-account
  application_id uuid references worker_applications(id), -- set when context = hr_applicant
  context interview_context not null default 'standalone',
  permanent_request_id uuid references permanent_staff_requests(id),
  special_job_id uuid references special_job_applications(id),

  requested_slot_start timestamptz,
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  status interview_status not null default 'requested',

  daily_room_name text,
  daily_room_url text,
  meeting_url text,           -- fallback external link if Daily room creation fails (ADR-07)

  recording_requested boolean not null default false,
  recording_url text,          -- nullable; only set post-consent, phase-2-capable in MVP already
  completed_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chk_interview_context check (
    (context = 'permanent_request' and permanent_request_id is not null) or
    (context = 'special_job' and special_job_id is not null) or
    (context = 'hr_applicant' and application_id is not null) or
    (context = 'standalone')
  )
);

create index idx_interviews_client on interviews(client_id);
create index idx_interviews_worker on interviews(worker_id);
create index idx_interviews_status on interviews(status);

create table consents (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references profiles(id),
  scope consent_scope not null,
  reference_type text,             -- 'interview' | 'shift_session' | null (account-level, e.g. marketing)
  reference_id uuid,                -- interviews.id, future recordings.session_id, etc.
  policy_version text not null,
  granted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_consents_subject on consents(subject_id);
create index idx_consents_reference on consents(reference_type, reference_id);

-- append-only, same immutability pattern as verifications:
create trigger trg_consents_no_update
  before update or delete on consents
  for each row execute function reject_verifications_mutation();
-- (revocation is a *new* row with revoked_at set at insert time referencing
--  the same reference_id, not an update of the original grant row —
--  keeps a full consent history rather than overwriting "did they consent")

create table reviews (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references appointments(id),
  client_id uuid not null references profiles(id),
  worker_id uuid not null references worker_profiles(id),
  rating int not null check (rating between 1 and 5),
  review_text text,
  tags text[] not null default '{}',   -- optional quick-tag chips (APP-19), drawn from a
                                        -- fixed client-side vocabulary (seed-data.md §review tags);
                                        -- text[] not a join table — small closed set, same pattern
                                        -- as notifications.channels, no per-tag rows to manage
  moderation_status review_moderation_status not null default 'visible',
  flagged_by uuid references profiles(id),
  flagged_reason text,
  moderated_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_reviews_worker on reviews(worker_id);
create index idx_reviews_moderation on reviews(moderation_status);

-- trigger: after insert/update of rating, recompute worker_profiles.rating_avg/count
-- (only counts moderation_status = 'visible' rows)

create table payments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id),
  permanent_request_id uuid references permanent_staff_requests(id),  -- placement fee, alternative scope
  amount numeric(10,2) not null,
  method payment_method not null,
  status payment_status not null default 'pending',
  proof_storage_path text,           -- payment-proofs bucket, nullable
  marked_paid_by uuid not null references profiles(id),   -- worker (appointment) or admin (placement)
  confirmed_by uuid references profiles(id),               -- client, on confirmation
  confirmed_at timestamptz,
  dispute_reason text,

  gateway text,                      -- phase-2, nullable: 'safepay' | 'payfast'
  gateway_ref text,                  -- phase-2, nullable
  gateway_status text,               -- phase-2, nullable

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chk_payment_scope check (
    (appointment_id is not null and permanent_request_id is null) or
    (appointment_id is null and permanent_request_id is not null)
  )
);

create index idx_payments_appointment on payments(appointment_id);
create index idx_payments_status on payments(status);

create table disputes (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id),
  payment_id uuid references payments(id),        -- set when the dispute is about a payment
  raised_by uuid not null references profiles(id), -- client or worker on that appointment
  reason_type dispute_reason_type not null,
  description text not null,
  status dispute_status not null default 'open',
  assigned_admin uuid references profiles(id),      -- admin/hr who owns the case
  resolution_note text,                              -- outcome text (APP-27 resolution form)
  resolved_by uuid references profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_disputes_status on disputes(status);
create index idx_disputes_appointment on disputes(appointment_id);

create table commission_rates (
  id uuid primary key default gen_random_uuid(),
  service_family service_family not null,
  rate_type text not null check (rate_type in ('hourly_booking', 'placement_fee')),
  percentage numeric(5,2) not null,     -- e.g. 17.50 for 17.5%
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

create table commission_ledger (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id),
  worker_id uuid not null references worker_profiles(id),
  commission_rate_id uuid not null references commission_rates(id),
  gross_amount numeric(10,2) not null,
  commission_amount numeric(10,2) not null,
  net_to_worker numeric(10,2) not null,
  invoiced boolean not null default false,     -- step 1: admin has billed the worker for commission
  invoiced_at timestamptz,
  collected boolean not null default false,    -- step 2: commission actually received from worker
  collected_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_ledger_worker on commission_ledger(worker_id);
create index idx_ledger_payment on commission_ledger(payment_id, invoiced);
create index idx_ledger_collection on commission_ledger(collected, invoiced_at);

-- Accounting facts (amounts, links) are immutable; only the collection-workflow
-- flags may change. Written by commission-calc (service role); invoiced/collected
-- flipped by admin PostgREST updates (business-layer-design.md §5).

create function guard_ledger_columns() returns trigger as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'commission_ledger rows cannot be deleted';
  end if;
  if new.payment_id          is distinct from old.payment_id
     or new.worker_id        is distinct from old.worker_id
     or new.commission_rate_id is distinct from old.commission_rate_id
     or new.gross_amount     is distinct from old.gross_amount
     or new.commission_amount is distinct from old.commission_amount
     or new.net_to_worker    is distinct from old.net_to_worker
     or new.created_at       is distinct from old.created_at then
    raise exception 'commission_ledger accounting columns are immutable; corrections are reversal rows, not edits';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger trg_ledger_guard
  before update or delete on commission_ledger
  for each row execute function guard_ledger_columns();

create table notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references profiles(id),
  type text not null,                 -- e.g. 'appointment_requested', 'application_approved', ...
  title text not null,
  body text not null,
  reference_type text,                -- 'appointment' | 'interview' | 'permanent_request' | ...
  reference_id uuid,
  channels notification_channel[] not null default '{in_app}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_notifications_recipient on notifications(recipient_id, read_at);

create table admin_actions (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references profiles(id),
  action text not null,               -- 'approve_worker' | 'reject_application' | 'suspend_worker' |
                                       -- 'hide_review' | 'terminate_worker' | 'create_category' | ...
  target_type text not null,          -- 'worker_application' | 'worker_profile' | 'review' | ...
  target_id uuid not null,
  reason text,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index idx_admin_actions_actor on admin_actions(actor_id);
create index idx_admin_actions_target on admin_actions(target_type, target_id);

create trigger trg_admin_actions_no_update
  before update or delete on admin_actions
  for each row execute function reject_verifications_mutation();

create function emit_admin_action() returns trigger as $$
declare v_action text; v_target uuid;
begin
  v_action := tg_argv[0];                    -- e.g. 'moderate_review', 'create_category'
  v_target := coalesce(new.id, old.id);
  insert into admin_actions(actor_id, action, target_type, target_id, metadata)
  values (auth.uid(), v_action, tg_argv[1], v_target,
          jsonb_build_object('op', tg_op));
  return coalesce(new, old);
end;
$$ language plpgsql security definer;

-- review moderation: only fire when the moderation column actually changes
create trigger trg_reviews_audit
  after update of moderation_status on reviews
  for each row when (new.moderation_status is distinct from old.moderation_status)
  execute function emit_admin_action('moderate_review', 'review');

create trigger trg_categories_audit
  after insert or update or delete on categories
  for each row execute function emit_admin_action('crud_category', 'category');

create trigger trg_subcategories_audit
  after insert or update or delete on subcategories
  for each row execute function emit_admin_action('crud_subcategory', 'subcategory');

create trigger trg_commission_rates_audit
  after insert or update on commission_rates
  for each row execute function emit_admin_action('change_commission_rate', 'commission_rate');

-- dispute resolution by an admin is a privileged action → audit it
create trigger trg_disputes_audit
  after update of status on disputes
  for each row when (new.status is distinct from old.status
                     and new.status in ('resolved','rejected'))
  execute function emit_admin_action('resolve_dispute', 'dispute');
