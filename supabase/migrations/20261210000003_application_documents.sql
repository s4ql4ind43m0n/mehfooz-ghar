-- Application documents (report 4.1.2: "submit all valid documents online"; BR-020, BR-024).
--
-- Applicants have no account, so uploads go to a private bucket under pending/<random id>/ and are
-- write-only for them: no one but HR/admin can list or read them. submit_worker_application() then
-- claims the uploaded files for the new application; a file can be claimed once.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('application-docs', 'application-docs', false, 5 * 1024 * 1024,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
                               allowed_mime_types = excluded.allowed_mime_types;

create policy application_docs_upload on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'application-docs'
    and name ~ '^pending/[0-9a-f-]{36}/(cnic_front|cnic_back|selfie|certificate|reference_letter)(-[1-5])?\.(jpg|jpeg|png|webp|pdf)$'
  );
create policy application_docs_hr_read on storage.objects for select to authenticated
  using (bucket_id = 'application-docs' and public.is_admin_or_hr());

grant select on public.application_documents to authenticated;
create policy application_documents_hr_read on public.application_documents
  for select to authenticated using (public.is_admin_or_hr());
create unique index if not exists uq_application_documents_path on public.application_documents(storage_path);

-- New signature: documents are part of the application. CNIC front and back are required.
drop function if exists public.submit_worker_application(text, text, text, text, public.gender, date, uuid,
  public.service_family, uuid[], numeric, numeric, public.rate_unit, text);

create or replace function public.submit_worker_application(
  p_full_name text, p_cnic text, p_phone text, p_email text, p_gender public.gender, p_date_of_birth date,
  p_city uuid, p_family public.service_family, p_subcategories uuid[], p_documents jsonb,
  p_years_experience numeric default null, p_expected_rate numeric default null,
  p_expected_rate_unit public.rate_unit default null, p_cover_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  app uuid;
  n int;
  d jsonb;
  doc_type text;
  doc_path text;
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

  -- Documents: each must be an uploaded, unclaimed file whose name matches its type.
  if jsonb_typeof(p_documents) is distinct from 'array' or jsonb_array_length(p_documents) > 10 then
    raise exception 'documents must be a list of at most 10 files' using errcode = '22023';
  end if;
  for d in select * from jsonb_array_elements(p_documents) loop
    doc_type := d ->> 'doc_type';
    doc_path := d ->> 'path';
    if doc_type not in ('cnic_front', 'cnic_back', 'selfie', 'certificate', 'reference_letter')
       or doc_path !~ ('^pending/[0-9a-f-]{36}/' || doc_type || '(-[1-5])?\.[a-z]+$') then
      raise exception 'document % does not match its type', coalesce(doc_type, '?') using errcode = '22023';
    end if;
    if not exists (select 1 from storage.objects where bucket_id = 'application-docs' and name = doc_path) then
      raise exception 'document % was not uploaded', doc_type using errcode = '22023';
    end if;
    if exists (select 1 from public.application_documents where storage_path = doc_path) then
      raise exception 'document % is already attached to an application', doc_type using errcode = '22023';
    end if;
  end loop;
  if not (p_documents @> '[{"doc_type":"cnic_front"}]' and p_documents @> '[{"doc_type":"cnic_back"}]') then
    raise exception 'photos of both sides of the CNIC are required' using errcode = '22023';
  end if;

  insert into public.worker_applications (full_name, cnic_number, phone, email, gender, date_of_birth, city_id,
         desired_service_family, years_experience, expected_rate, expected_rate_unit, cover_note)
  values (trim(p_full_name), p_cnic, p_phone, lower(nullif(trim(p_email), '')), p_gender, p_date_of_birth, p_city,
          p_family, p_years_experience, p_expected_rate, p_expected_rate_unit, nullif(trim(p_cover_note), ''))
  returning id into app;
  insert into public.worker_application_subcategories (application_id, subcategory_id)
  select app, unnest(p_subcategories);
  insert into public.application_documents (application_id, doc_type, storage_path)
  select app, e ->> 'doc_type', e ->> 'path' from jsonb_array_elements(p_documents) e;
end $$;
grant execute on function public.submit_worker_application(text, text, text, text, public.gender, date, uuid,
  public.service_family, uuid[], jsonb, numeric, numeric, public.rate_unit, text) to anon, authenticated;
