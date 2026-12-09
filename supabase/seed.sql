-- Reference data for local development and tests. No personal data.
-- Categories follow the service list in docs/product/prd-phase-1.md.

insert into cities (name, is_launched) values
  ('Lahore', true), ('Karachi', false), ('Islamabad', false)
on conflict (name) do nothing;

insert into categories (slug, name, family, display_order) values
  ('healthcare', 'Healthcare', 'healthcare', 1),
  ('childcare', 'Childcare', 'domestic_office', 2),
  ('home-services', 'Home services', 'domestic_office', 3),
  ('professional-support', 'Professional support', 'domestic_office', 4)
on conflict (slug) do nothing;

insert into subcategories (category_id, slug, name, display_order)
select c.id, v.slug, v.name, v.ord
from (values
  ('healthcare', 'staff-nurse', 'Staff nurse', 1),
  ('healthcare', 'icu-nurse', 'ICU nurse', 2),
  ('healthcare', 'caregiver', 'Caregiver', 3),
  ('healthcare', 'physiotherapist', 'Physiotherapist', 4),
  ('healthcare', 'speech-therapist', 'Speech therapist', 5),
  ('healthcare', 'midwife', 'Midwife', 6),
  ('healthcare', 'pediatric-nurse', 'Paediatric nurse', 7),
  ('childcare', 'babysitter', 'Babysitter', 1),
  ('childcare', 'nanny', 'Nanny', 2),
  ('childcare', 'mothers-helper', 'Mother''s helper', 3),
  ('childcare', 'governess', 'Governess', 4),
  ('home-services', 'housekeeper', 'Housekeeper', 1),
  ('home-services', 'maid', 'Maid', 2),
  ('home-services', 'cleaner', 'Cleaner', 3),
  ('professional-support', 'office-assistant', 'Office assistant', 1)
) as v(cat, slug, name, ord)
join categories c on c.slug = v.cat
on conflict (slug) do nothing;
