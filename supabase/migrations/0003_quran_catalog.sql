create table if not exists public.q_mushaf_editions (
  id text primary key,
  source_id integer not null,
  source_url text not null,
  name text not null,
  description text not null,
  font_url text not null,
  font_storage_path text not null,
  font_sha256 text not null,
  bismillah text not null,
  page_count integer not null,
  ayah_count integer not null,
  surah_count integer not null,
  imported_at timestamptz not null default now(),
  ready boolean not null default false
);

create table if not exists public.q_quran_ayahs (
  edition_id text not null references public.q_mushaf_editions(id) on delete cascade,
  source_id integer not null,
  surah_number integer not null,
  number integer not null,
  ordinal integer not null,
  page integer not null,
  juz integer not null,
  hizb integer not null,
  text text not null,
  primary key (edition_id, source_id)
);

alter table public.q_quran_surahs
  add column if not exists edition_id text references public.q_mushaf_editions(id) on delete cascade;

create unique index if not exists q_quran_surahs_edition_number
  on public.q_quran_surahs (edition_id, number);

alter table public.q_mushaf_editions enable row level security;
alter table public.q_quran_surahs enable row level security;
alter table public.q_quran_ayahs enable row level security;

create policy q_mushaf_editions_ready_read on public.q_mushaf_editions
  for select using (ready = true);
create policy q_quran_ayahs_ready_read on public.q_quran_ayahs
  for select using (
    exists (
      select 1 from public.q_mushaf_editions e
      where e.id = edition_id and e.ready = true
    )
  );

insert into storage.buckets (id, name, public)
values ('quran-fonts', 'quran-fonts', true)
on conflict (id) do nothing;

create or replace function public.q_finalize_mushaf(mid text, inst uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.q_mushaf_editions set ready = true where id = mid;
  update public.q_institutions set mushaf_edition_id = mid where id = inst;
end;
$$;

grant execute on function public.q_finalize_mushaf(text, uuid) to service_role;
grant select on public.q_mushaf_editions, public.q_quran_surahs, public.q_quran_ayahs to authenticated;
