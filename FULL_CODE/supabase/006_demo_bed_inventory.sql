-- DEMO inventory: create 25 selectable beds for Emergency Ward and Wards A, B, C.
-- Run after schema.sql in the Supabase SQL Editor. Existing occupied/held rows are preserved.
insert into public.beds (ward, row_label, label, care_level, equipment, enabled, status)
select ward_name,
       chr(65 + ((bed_no - 1) / 5))::text,
       bed_prefix || '-' || lpad(bed_no::text, 2, '0'),
       case
         when ward_name = 'Emergency Ward' and bed_no <= 5 then 'resuscitation'
         when ward_name = 'Ward A' and bed_no <= 5 then 'icu'
         when ward_name = 'Ward B' and bed_no <= 5 then 'hdu'
         when ward_no = 4 then 'emergency'
         else 'general'
       end,
       case
         when ward_name = 'Emergency Ward' and bed_no <= 5 then array['oxygen','monitor']::text[]
         else '{}'::text[]
       end,
       true,
       'free'
  from (values
    (1, 'Emergency Ward', 'EW'),
    (2, 'Ward A', 'A'),
    (3, 'Ward B', 'B'),
    (4, 'Ward C', 'C')
  ) as wards(ward_no, ward_name, bed_prefix)
 cross join generate_series(1, 25) as numbers(bed_no)
on conflict (ward, label) do nothing;
