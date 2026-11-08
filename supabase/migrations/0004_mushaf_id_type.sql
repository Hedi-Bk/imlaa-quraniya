alter table public.q_institutions
  alter column mushaf_edition_id type text
  using mushaf_edition_id::text;
