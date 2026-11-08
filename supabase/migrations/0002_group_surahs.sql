create table if not exists public.q_quran_surahs (
  number integer primary key,
  name text not null,
  ayah_count integer not null default 0,
  first_page integer,
  last_page integer
);

alter table public.q_quran_surahs enable row level security;

alter table public.q_groups
  add column if not exists selected_surah_numbers integer[] not null default '{}';

grant select on public.q_quran_surahs to authenticated;

drop policy if exists q_quran_surahs_read_ready on public.q_quran_surahs;
create policy q_quran_surahs_read_ready on public.q_quran_surahs
  for select using (true);
