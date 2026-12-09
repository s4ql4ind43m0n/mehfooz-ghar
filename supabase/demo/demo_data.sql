-- Local demo data: synthetic workers, bookings and reviews so the directory has content.
-- Never run against a real project. Apply after `supabase db reset`:
--   psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -f supabase/demo/demo_data.sql
-- Names, CNICs and phone numbers are placeholders. Accounts have no password until one is set locally (docs/SETUP.md).
do $$
declare
  lahore uuid := (select id from cities where name = 'Lahore');
  demo_client uuid := '00000000-0000-4000-8000-0000000000c1';
  w record;
  uid uuid;
  app uuid;
  appt uuid;
  r int;
  n int := 0;
begin
  if exists (select 1 from profiles where id = demo_client) then
    raise notice 'demo data already loaded';
    return;
  end if;

  insert into auth.users (instance_id, id, email, raw_user_meta_data, aud, role, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', demo_client, 'demo.client@example.test', '{"full_name":"Demo Client"}',
          'authenticated', 'authenticated', now(), now(), '', '', '', '');

  for w in select * from (values
      ('Ayesha (demo)', 'female', 'caregiver',      1500, 'hourly',    6.0, 'Elderly care and post-operative support.',      array[5,5,4]),
      ('Bilal (demo)',  'male',   'caregiver',      1300, 'hourly',    3.0, 'Mobility assistance and medication reminders.', array[4,4]),
      ('Sana (demo)',   'female', 'staff-nurse',        2500, 'per_shift', 8.0, 'Registered nurse; wound care and injections.',  array[5,5,5,4]),
      ('Hina (demo)',   'female', 'nanny',         45000, 'monthly',   5.0, 'Infant and toddler care, live-out.',            array[5,4]),
      ('Usman (demo)',  'male',   'office-assistant',       40000, 'monthly',   10.0,'Office errands, filing and reception.'  ,      array[4]),
      ('Rabia (demo)',  'female', 'housekeeper',       38000, 'monthly',   7.0, 'Housekeeping and home cooking.',            array[]::int[])
    ) as t(name, gender, service, rate, unit, years, bio, ratings)
  loop
    n := n + 1;
    uid := ('00000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid;
    -- Complete enough for Supabase Auth to load; no password, so nobody can log in until one is set
    -- through the Auth admin API (see docs/SETUP.md).
    insert into auth.users (instance_id, id, email, raw_user_meta_data, aud, role, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', uid, 'demo.worker' || n || '@example.test',
            jsonb_build_object('full_name', w.name), 'authenticated', 'authenticated', now(), now(), '', '', '', '');
    update profiles set role = 'worker', city_id = lahore where id = uid;

    insert into worker_applications (full_name, cnic_number, phone, gender, date_of_birth, city_id, desired_service_family, status)
    values (w.name, '00000-0000000-' || n, '0300000000' || n, w.gender::gender, '1990-01-01', lahore,
            (select c.family from subcategories s join categories c on c.id = s.category_id where s.slug = w.service), 'approved')
    returning id into app;

    insert into worker_profiles (id, application_id, bio, years_experience, rate, rate_unit, gender, status)
    values (uid, app, w.bio, w.years, w.rate, w.unit::rate_unit, w.gender::gender, 'published');
    insert into worker_subcategories (worker_id, subcategory_id)
    select uid, id from subcategories where slug = w.service;

    foreach r in array w.ratings loop
      insert into appointments (client_id, worker_id, subcategory_id, patient_name, service_address, service_city_id,
                                requested_date, requested_window_start, requested_window_end, status)
      values (demo_client, uid, (select id from subcategories where slug = w.service), 'Demo Patient',
              '1 Example Road', lahore, current_date - 7, '09:00', '13:00', 'rated')
      returning id into appt;
      insert into reviews (appointment_id, client_id, worker_id, rating, review_text)
      values (appt, demo_client, uid, r, case r when 5 then 'Punctual and careful. (demo review)' else 'Good work overall. (demo review)' end);
    end loop;

    update worker_profiles set
      rating_count = coalesce(array_length(w.ratings, 1), 0),
      rating_avg = coalesce((select avg(x) from unnest(w.ratings) x), 0)
    where id = uid;
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- More demo data: a worker for every service, applications in every state (with sample
-- documents), and bookings in every status. All names, numbers and files are synthetic.
-- Sample files are uploaded by supabase/demo/load.sh before this runs.
do $$
declare
  lahore uuid := (select id from cities where name = 'Lahore');
  demo_client uuid := '00000000-0000-4000-8000-0000000000c1';
  demo_hr uuid := '00000000-0000-4000-8000-0000000000d1';
  w record; a record;
  uid uuid; app uuid; doc text;
  n int := 10;
  m int := 0;
  folder text;
begin
  if exists (select 1 from profiles where id = demo_hr) then
    raise notice 'extra demo data already loaded';
    return;
  end if;

  insert into auth.users (instance_id, id, email, raw_user_meta_data, aud, role, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', demo_hr, 'demo.hr@example.test', '{"full_name":"Demo HR Officer"}',
          'authenticated', 'authenticated', now(), now(), '', '', '', '');
  update profiles set role = 'hr' where id = demo_hr;
  insert into auth.users (instance_id, id, email, raw_user_meta_data, aud, role, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000a1', 'demo.admin@example.test',
          '{"full_name":"Demo Admin"}', 'authenticated', 'authenticated', now(), now(), '', '', '', '');
  update profiles set role = 'admin' where id = '00000000-0000-4000-8000-0000000000a1';

  -- One published worker for each service that had none.
  for w in select * from (values
      ('Amna (demo)',    'female', 'icu-nurse',        3500, 'per_shift', 9.0,  'ICU experience; ventilator and post-surgery care.', array[5,5]),
      ('Kiran (demo)',   'female', 'midwife',          3000, 'per_shift', 12.0, 'Certified midwife; antenatal and postnatal visits.', array[5]),
      ('Rubina (demo)',  'female', 'pediatric-nurse',  2800, 'per_shift', 6.0,  'Newborn and child care at home.', array[4,5]),
      ('Faisal (demo)',  'male',   'physiotherapist',  2500, 'hourly',    7.0,  'Stroke and orthopaedic rehabilitation at home.', array[5,4,5]),
      ('Mehwish (demo)', 'female', 'speech-therapist', 2200, 'hourly',    4.0,  'Speech therapy for children and adults.', array[]::int[]),
      ('Saba (demo)',    'female', 'babysitter',        700, 'hourly',    2.0,  'Evening and weekend babysitting.', array[4]),
      ('Tariq (demo)',   'male',   'cleaner',         25000, 'monthly',   5.0,  'Deep cleaning for homes and small offices.', array[3,4]),
      ('Shazia (demo)',  'female', 'governess',       60000, 'monthly',   10.0, 'Homework support and early learning, English and Urdu.', array[5]),
      ('Nasreen (demo)', 'female', 'maid',            30000, 'monthly',   8.0,  'Daily household help, live-out.', array[4,4]),
      ('Asma (demo)',    'female', 'mothers-helper',  35000, 'monthly',   3.0,  'Support for new mothers: feeding, laundry, errands.', array[]::int[])
    ) as t(name, gender, service, rate, unit, years, bio, ratings)
  loop
    n := n + 1;
    uid := ('00000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid;
    insert into auth.users (instance_id, id, email, raw_user_meta_data, aud, role, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', uid, 'demo.worker' || n || '@example.test',
            jsonb_build_object('full_name', w.name), 'authenticated', 'authenticated', now(), now(), '', '', '', '');
    update profiles set role = 'worker', city_id = lahore where id = uid;
    insert into worker_applications (full_name, cnic_number, phone, gender, date_of_birth, city_id, desired_service_family, status)
    values (w.name, '00000-00000' || lpad(n::text, 2, '0') || '-0', '03000000' || lpad(n::text, 3, '0'), w.gender::gender, '1988-06-01', lahore,
            (select c.family from subcategories s join categories c on c.id = s.category_id where s.slug = w.service), 'approved')
    returning id into app;
    insert into worker_profiles (id, application_id, bio, years_experience, rate, rate_unit, gender, status)
    values (uid, app, w.bio, w.years, w.rate, w.unit::rate_unit, w.gender::gender, 'published');
    insert into worker_subcategories (worker_id, subcategory_id) select uid, id from subcategories where slug = w.service;
    foreach m in array w.ratings loop
      insert into appointments (client_id, worker_id, subcategory_id, patient_name, service_address, service_city_id,
                                requested_date, requested_window_start, requested_window_end, status)
      values (demo_client, uid, (select id from subcategories where slug = w.service), 'Demo Patient',
              '1 Example Road', lahore, current_date - 10, '10:00', '14:00', 'rated')
      returning id into app;
      insert into reviews (appointment_id, client_id, worker_id, rating, review_text)
      values (app, demo_client, uid, m, case when m >= 5 then 'Excellent and respectful. (demo review)'
                                             when m = 4 then 'Good, would book again. (demo review)'
                                             else 'Okay, arrived a little late. (demo review)' end);
    end loop;
    update worker_profiles set rating_count = coalesce(array_length(w.ratings, 1), 0),
           rating_avg = coalesce((select avg(x) from unnest(w.ratings) x), 0) where id = uid;
  end loop;

  -- Applications in every state, each with sample documents.
  m := 0;
  for a in select * from (values
      ('Farah (demo applicant)',  'female', 'healthcare',      'midwife',         'pending_review', null::text,                         array['cnic_front','cnic_back','selfie','certificate'], array[]::text[]),
      ('Imran (demo applicant)',  'male',   'domestic_office', 'cleaner',         'pending_review', null,                               array['cnic_front','cnic_back'],                         array[]::text[]),
      ('Zainab (demo applicant)', 'female', 'healthcare',      'physiotherapist', 'in_review',      null,                               array['cnic_front','cnic_back','certificate'],          array['manual_everisys:pass']),
      ('Kamran (demo applicant)', 'male',   'domestic_office', 'maid',            'approved',       null,                               array['cnic_front','cnic_back','selfie'],               array['manual_everisys:pass','hr_interview:pass']),
      ('Saima (demo applicant)',  'female', 'healthcare',      'staff-nurse',     'rejected',       'Nursing licence could not be confirmed with the council.', array['cnic_front','cnic_back','certificate'], array['manual_everisys:pass','credential:fail'])
    ) as t(name, gender, family, service, status, reason, docs, checks)
  loop
    m := m + 1;
    insert into worker_applications (full_name, cnic_number, phone, email, gender, date_of_birth, city_id, desired_service_family,
                                     years_experience, expected_rate, expected_rate_unit, cover_note, status, rejection_reason,
                                     reviewed_by, reviewed_at, created_at)
    values (a.name, '00000-00001' || m || '0-' || m, '0300-00001' || m || '0', 'applicant' || m || '.demo@example.test',
            a.gender::gender, ('1993-03-0' || m)::date, lahore, a.family::service_family, m + 1, 1500 + m * 250,
            case when a.family = 'healthcare' then 'hourly'::rate_unit else 'monthly'::rate_unit end,
            'Sample cover note for demo applicant ' || m || '.', a.status::application_status, a.reason,
            case when a.status = 'pending_review' then null else demo_hr end,
            case when a.status = 'pending_review' then null else now() - interval '1 day' end,
            now() - (m || ' days')::interval)
    returning id into app;
    insert into worker_application_subcategories (application_id, subcategory_id)
    select app, id from subcategories where slug = a.service;
    folder := '00000000-0000-4000-9000-0000000000' || lpad(m::text, 2, '0');
    foreach doc in array a.docs loop
      insert into application_documents (application_id, doc_type, storage_path)
      values (app, doc, 'pending/' || folder || '/' || doc || '.png');
    end loop;
    foreach doc in array a.checks loop
      insert into verifications (application_id, method, result, note, verified_by)
      values (app, split_part(doc, ':', 1)::verification_method, split_part(doc, ':', 2)::verification_result,
              'Demo check: ' || replace(doc, ':', ' ') || '.', demo_hr);
    end loop;
  end loop;

  -- Bookings for the demo client in the remaining statuses.
  insert into appointments (client_id, worker_id, subcategory_id, patient_name, patient_age, service_address, service_city_id,
                            requested_date, requested_window_start, requested_window_end, status, rejection_reason, cancellation_reason)
  values
    (demo_client, '00000000-0000-4000-8000-000000000003', (select id from subcategories where slug = 'staff-nurse'),
     'Demo Patient', 68, '1 Example Road', lahore, current_date + 2, '09:00', '13:00', 'requested', null, null),
    (demo_client, '00000000-0000-4000-8000-000000000004', (select id from subcategories where slug = 'nanny'),
     'Demo Child', 3, '1 Example Road', lahore, current_date + 4, '08:00', '16:00', 'accepted', null, null),
    (demo_client, '00000000-0000-4000-8000-000000000002', (select id from subcategories where slug = 'caregiver'),
     'Demo Patient', 68, '1 Example Road', lahore, current_date + 6, '14:00', '18:00', 'cancelled', null, 'Family member available that day.'),
    (demo_client, '00000000-0000-4000-8000-000000000005', (select id from subcategories where slug = 'office-assistant'),
     'Demo Office', null, '2 Example Plaza', lahore, current_date + 1, '09:00', '17:00', 'rejected', 'Already booked that day.', null);
end $$;
