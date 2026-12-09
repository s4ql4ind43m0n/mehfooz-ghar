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
