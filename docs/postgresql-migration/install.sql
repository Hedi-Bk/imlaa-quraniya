-- Standalone PostgreSQL schema installer derived from this project's Supabase migrations.
-- Run with psql -v ON_ERROR_STOP=1 -f docs/postgresql-migration/install.sql
-- This provisions a compatibility identity context, not a password/JWT authentication service.

create extension if not exists pgcrypto;

-- Supabase's auth schema is represented here only to preserve user foreign keys and auth.uid().
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key,
  email text unique,
  created_at timestamptz not null default now()
);

-- These NOLOGIN roles are policy/grant targets. Your backend login role must be granted
-- membership in the appropriate role and set the verified user ID transaction-locally.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'create role anon nologin';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'create role authenticated nologin';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'create role service_role nologin bypassrls';
  end if;
end
$$;

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), '')::uuid,
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
  )
$$;

grant usage on schema auth to authenticated, service_role;
grant execute on function auth.uid() to authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- Minimal stand-in for the Supabase bucket registry. File bytes must live in object storage.
create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false
);
grant usage on schema storage to service_role;
grant select, insert, update, delete on storage.buckets to service_role;


-- ===== Source migration: 0001_core_mvp.sql =====
create extension if not exists pgcrypto;

create table if not exists public.q_institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null default '',
  session_time text not null default 'بين صلاة المغرب وصلاة العشاء',
  weekly_days integer[] not null default array[6, 0],
  summer_start date,
  summer_end date,
  consolidation_start date,
  consolidation_end date,
  mushaf_edition_id uuid,
  evaluation_initial_score numeric(4,2) not null default 20 check (evaluation_initial_score between 0 and 20),
  created_at timestamptz not null default now()
);

create table if not exists public.q_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  role text not null check (role in ('imam', 'assistant', 'guardian')),
  display_name text not null,
  phone text,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.q_groups (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  name text not null,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (institution_id, name)
);

create table if not exists public.q_students (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  group_id uuid not null references public.q_groups(id),
  full_name text not null,
  guardian_name text not null,
  guardian_phone text not null,
  age integer check (age between 3 and 100),
  archived boolean not null default false,
  registered_on date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.q_guardian_links (
  guardian_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references public.q_students(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (guardian_id, student_id)
);

create table if not exists public.q_sessions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  group_id uuid not null references public.q_groups(id),
  session_date date not null,
  status text not null default 'approved' check (status in ('not_started', 'recording', 'approved')),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (group_id, session_date)
);

create table if not exists public.q_attendance (
  session_id uuid not null references public.q_sessions(id) on delete cascade,
  student_id uuid not null references public.q_students(id) on delete cascade,
  absent boolean not null default false,
  primary key (session_id, student_id)
);

create table if not exists public.q_programs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  group_id uuid not null references public.q_groups(id),
  session_date date not null,
  material text not null,
  notes text not null default '',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.q_notifications (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  recipient_id uuid references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.q_competitions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  title text not null,
  season text not null,
  test_date date not null,
  location text not null,
  material text not null,
  conditions text not null default '',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.q_notes (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  student_id uuid not null references public.q_students(id) on delete cascade,
  body text not null,
  category text not null,
  visible_to_guardian boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.q_audit (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  actor_id uuid not null references auth.users(id),
  action text not null,
  entity_id uuid,
  created_at timestamptz not null default now()
);

create or replace function public.q_my_membership()
returns public.q_memberships
language sql
stable
security definer
set search_path = public
as $$
  select m from public.q_memberships m where m.user_id = auth.uid() limit 1
$$;

create or replace function public.q_setup_available()
returns boolean
language sql
security definer
set search_path = public
as $$
  select not exists (select 1 from public.q_institutions)
$$;

create or replace function public.q_setup(display_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  institution_id uuid;
begin
  if auth.uid() is null then raise exception 'يجب تسجيل الدخول'; end if;
  if exists (select 1 from public.q_institutions) then
    raise exception 'تم إعداد المؤسسة مسبقًا';
  end if;
  insert into public.q_institutions (name) values ('جامع الاستقامة بمساكن')
  returning id into institution_id;
  insert into public.q_memberships (user_id, institution_id, role, display_name)
  values (auth.uid(), institution_id, 'imam', coalesce(nullif(trim(display_name), ''), 'الإمام الرئيسي'));
end;
$$;

create or replace function public.q_password_changed()
returns void
language sql
security definer
set search_path = public
as $$
  update public.q_memberships set must_change_password = false where user_id = auth.uid()
$$;

create or replace function public.q_approve_attendance(gid uuid, day date, absent_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.q_memberships;
  sid uuid;
begin
  select * into m from public.q_my_membership();
  if m.role is null or m.role not in ('imam', 'assistant') then raise exception 'غير مصرح'; end if;
  insert into public.q_sessions (institution_id, group_id, session_date, status, approved_at)
  values (m.institution_id, gid, day, 'approved', now())
  on conflict (group_id, session_date) do update set status = 'approved', approved_at = now()
  returning id into sid;
  insert into public.q_attendance (session_id, student_id, absent)
  select sid, s.id, s.id = any(coalesce(absent_ids, array[]::uuid[]))
  from public.q_students s
  where s.group_id = gid and not s.archived
  on conflict (session_id, student_id) do update set absent = excluded.absent;
end;
$$;

create or replace function public.q_publish_program(gid uuid, day date, content text, remark text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare m public.q_memberships;
begin
  select * into m from public.q_my_membership();
  if m.role is null or m.role not in ('imam', 'assistant') then raise exception 'غير مصرح'; end if;
  insert into public.q_programs (institution_id, group_id, session_date, material, notes, created_by)
  values (m.institution_id, gid, day, trim(content), coalesce(remark, ''), auth.uid());
end;
$$;

alter table public.q_institutions enable row level security;
alter table public.q_memberships enable row level security;
alter table public.q_groups enable row level security;
alter table public.q_students enable row level security;
alter table public.q_guardian_links enable row level security;
alter table public.q_sessions enable row level security;
alter table public.q_attendance enable row level security;
alter table public.q_programs enable row level security;
alter table public.q_notifications enable row level security;
alter table public.q_competitions enable row level security;
alter table public.q_notes enable row level security;
alter table public.q_audit enable row level security;

create policy q_memberships_read_own on public.q_memberships for select using (
  user_id = auth.uid() or institution_id = (select institution_id from public.q_my_membership())
);
create policy q_institutions_read_member on public.q_institutions for select using (
  id = (select institution_id from public.q_my_membership())
);
create policy q_institutions_update_imam on public.q_institutions for update using (
  id = (select institution_id from public.q_my_membership()) and (select role from public.q_my_membership()) = 'imam'
);
create policy q_groups_member on public.q_groups for all using (
  institution_id = (select institution_id from public.q_my_membership())
) with check (institution_id = (select institution_id from public.q_my_membership()));
create policy q_students_member on public.q_students for all using (
  institution_id = (select institution_id from public.q_my_membership())
) with check (institution_id = (select institution_id from public.q_my_membership()));
create policy q_guardian_links_member on public.q_guardian_links for select using (
  guardian_id = auth.uid() or student_id in (
    select id from public.q_students where institution_id = (select institution_id from public.q_my_membership())
  )
);
create policy q_sessions_member on public.q_sessions for all using (
  institution_id = (select institution_id from public.q_my_membership())
) with check (institution_id = (select institution_id from public.q_my_membership()));
create policy q_attendance_member on public.q_attendance for all using (
  session_id in (select id from public.q_sessions where institution_id = (select institution_id from public.q_my_membership()))
);
create policy q_programs_member on public.q_programs for all using (
  institution_id = (select institution_id from public.q_my_membership())
) with check (institution_id = (select institution_id from public.q_my_membership()));
create policy q_notifications_member on public.q_notifications for select using (
  institution_id = (select institution_id from public.q_my_membership()) and (recipient_id = auth.uid() or recipient_id is null)
);
create policy q_competitions_member on public.q_competitions for all using (
  institution_id = (select institution_id from public.q_my_membership())
) with check (institution_id = (select institution_id from public.q_my_membership()));
create policy q_notes_member on public.q_notes for all using (
  institution_id = (select institution_id from public.q_my_membership())
) with check (institution_id = (select institution_id from public.q_my_membership()));
create policy q_audit_member on public.q_audit for select using (
  institution_id = (select institution_id from public.q_my_membership())
);

grant execute on function public.q_setup_available() to anon, authenticated;
grant execute on function public.q_setup(text) to authenticated;
grant execute on function public.q_password_changed() to authenticated;
grant execute on function public.q_approve_attendance(uuid, date, uuid[]) to authenticated;
grant execute on function public.q_publish_program(uuid, date, text, text) to authenticated;


-- ===== Source migration: 0002_group_surahs.sql =====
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


-- ===== Source migration: 0003_quran_catalog.sql =====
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


-- ===== Source migration: 0004_mushaf_id_type.sql =====
alter table public.q_institutions
  alter column mushaf_edition_id type text
  using mushaf_edition_id::text;


-- ===== Source migration: 0005_assistant_permissions.sql =====
create table if not exists public.q_assistant_permissions (
  user_id uuid primary key references public.q_memberships(user_id) on delete cascade,
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  can_manage_students boolean not null default false,
  can_manage_attendance boolean not null default false,
  can_manage_evaluations boolean not null default false,
  can_add_notes boolean not null default false,
  can_track_memorization boolean not null default false,
  can_view_reports boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.q_assistant_groups (
  user_id uuid not null references public.q_assistant_permissions(user_id) on delete cascade,
  group_id uuid not null references public.q_groups(id) on delete cascade,
  primary key (user_id, group_id)
);

create or replace function public.q_assistant_can(permission_name text, requested_group uuid default null)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  m public.q_memberships;
  allowed boolean;
begin
  select * into m from public.q_my_membership();
  if m.role = 'imam' then return true; end if;
  if m.role <> 'assistant' then return false; end if;
  if requested_group is not null and not exists (
    select 1 from public.q_assistant_groups ag
    where ag.user_id = auth.uid() and ag.group_id = requested_group
  ) then return false; end if;
  execute format(
    'select %I from public.q_assistant_permissions where user_id = $1 and institution_id = $2',
    permission_name
  ) into allowed using auth.uid(), m.institution_id;
  return coalesce(allowed, false);
end;
$$;

create or replace function public.q_list_assistants()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', m.user_id,
    'display_name', m.display_name,
    'phone', m.phone,
    'permissions', jsonb_build_object(
      'can_manage_students', coalesce(p.can_manage_students, false),
      'can_manage_attendance', coalesce(p.can_manage_attendance, false),
      'can_manage_evaluations', coalesce(p.can_manage_evaluations, false),
      'can_add_notes', coalesce(p.can_add_notes, false),
      'can_track_memorization', coalesce(p.can_track_memorization, false),
      'can_view_reports', coalesce(p.can_view_reports, false)
    ),
    'group_ids', coalesce((
      select jsonb_agg(ag.group_id) from public.q_assistant_groups ag
      where ag.user_id = m.user_id
    ), '[]'::jsonb)
  ) order by m.display_name), '[]'::jsonb)
  from public.q_memberships m
  left join public.q_assistant_permissions p on p.user_id = m.user_id
  where m.institution_id = (select institution_id from public.q_my_membership())
    and m.role = 'assistant'
    and (select role from public.q_my_membership()) = 'imam'
$$;

create or replace function public.q_set_assistant_permissions(
  target_user uuid,
  permissions jsonb,
  group_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.q_memberships;
begin
  select * into m from public.q_my_membership();
  if m.role <> 'imam' then raise exception 'هذه العملية للإمام الرئيسي فقط'; end if;
  if not exists (
    select 1 from public.q_memberships
    where user_id = target_user and institution_id = m.institution_id and role = 'assistant'
  ) then raise exception 'حساب الإمام المساعد غير متاح'; end if;
  insert into public.q_assistant_permissions (
    user_id, institution_id, can_manage_students, can_manage_attendance,
    can_manage_evaluations, can_add_notes, can_track_memorization, can_view_reports
  ) values (
    target_user, m.institution_id,
    coalesce((permissions->>'can_manage_students')::boolean, false),
    coalesce((permissions->>'can_manage_attendance')::boolean, false),
    coalesce((permissions->>'can_manage_evaluations')::boolean, false),
    coalesce((permissions->>'can_add_notes')::boolean, false),
    coalesce((permissions->>'can_track_memorization')::boolean, false),
    coalesce((permissions->>'can_view_reports')::boolean, false)
  )
  on conflict (user_id) do update set
    can_manage_students = excluded.can_manage_students,
    can_manage_attendance = excluded.can_manage_attendance,
    can_manage_evaluations = excluded.can_manage_evaluations,
    can_add_notes = excluded.can_add_notes,
    can_track_memorization = excluded.can_track_memorization,
    can_view_reports = excluded.can_view_reports;
  delete from public.q_assistant_groups where user_id = target_user;
  insert into public.q_assistant_groups (user_id, group_id)
  select target_user, g.id
  from public.q_groups g
  where g.institution_id = m.institution_id
    and g.id = any(coalesce(group_ids, array[]::uuid[]));
  insert into public.q_audit (institution_id, actor_id, action, entity_id)
  values (m.institution_id, auth.uid(), 'تعديل صلاحيات إمام مساعد', target_user);
end;
$$;

alter table public.q_assistant_permissions enable row level security;
alter table public.q_assistant_groups enable row level security;

drop policy if exists q_assistant_permissions_read on public.q_assistant_permissions;
create policy q_assistant_permissions_read on public.q_assistant_permissions for select using (
  user_id = auth.uid() or (
    institution_id = (select institution_id from public.q_my_membership())
    and (select role from public.q_my_membership()) = 'imam'
  )
);
drop policy if exists q_assistant_groups_read on public.q_assistant_groups;
create policy q_assistant_groups_read on public.q_assistant_groups for select using (
  user_id = auth.uid() or (
    user_id in (
      select user_id from public.q_assistant_permissions
      where institution_id = (select institution_id from public.q_my_membership())
    ) and (select role from public.q_my_membership()) = 'imam'
  )
);

drop policy if exists q_groups_member on public.q_groups;
create policy q_groups_member on public.q_groups for select using (
  institution_id = (select institution_id from public.q_my_membership())
  and (
    (select role from public.q_my_membership()) = 'imam'
    or id in (select group_id from public.q_assistant_groups where user_id = auth.uid())
    or id in (select group_id from public.q_students where institution_id = (select institution_id from public.q_my_membership()))
  )
);
create policy q_groups_imam_write on public.q_groups for all using (
  institution_id = (select institution_id from public.q_my_membership())
  and (select role from public.q_my_membership()) = 'imam'
) with check (institution_id = (select institution_id from public.q_my_membership()));

drop policy if exists q_students_member on public.q_students;
create policy q_students_member on public.q_students for select using (
  institution_id = (select institution_id from public.q_my_membership())
  and (
    (select role from public.q_my_membership()) = 'imam'
    or group_id in (select group_id from public.q_assistant_groups where user_id = auth.uid())
    or id in (select student_id from public.q_guardian_links where guardian_id = auth.uid())
  )
);
create policy q_students_write_assigned on public.q_students for insert with check (
  institution_id = (select institution_id from public.q_my_membership())
  and public.q_assistant_can('can_manage_students', group_id)
);
create policy q_students_update_assigned on public.q_students for update using (
  institution_id = (select institution_id from public.q_my_membership())
  and public.q_assistant_can('can_manage_students', group_id)
) with check (institution_id = (select institution_id from public.q_my_membership()));

grant execute on function public.q_assistant_can(text, uuid) to authenticated;
grant execute on function public.q_list_assistants() to authenticated;
grant execute on function public.q_set_assistant_permissions(uuid, jsonb, uuid[]) to authenticated;

create or replace function public.q_approve_attendance(gid uuid, day date, absent_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.q_memberships;
  sid uuid;
begin
  select * into m from public.q_my_membership();
  if not public.q_assistant_can('can_manage_attendance', gid)
    then raise exception 'غير مصرح بتسجيل حضور هذه الحلقة'; end if;
  insert into public.q_sessions (institution_id, group_id, session_date, status, approved_at)
  values (m.institution_id, gid, day, 'approved', now())
  on conflict (group_id, session_date) do update set status = 'approved', approved_at = now()
  returning id into sid;
  insert into public.q_attendance (session_id, student_id, absent)
  select sid, s.id, s.id = any(coalesce(absent_ids, array[]::uuid[]))
  from public.q_students s
  where s.group_id = gid and not s.archived
  on conflict (session_id, student_id) do update set absent = excluded.absent;
end;
$$;

create or replace function public.q_publish_program(gid uuid, day date, content text, remark text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare m public.q_memberships;
begin
  select * into m from public.q_my_membership();
  if not public.q_assistant_can('can_manage_students', gid)
    then raise exception 'غير مصرح بإدارة برنامج هذه الحلقة'; end if;
  insert into public.q_programs (institution_id, group_id, session_date, material, notes, created_by)
  values (m.institution_id, gid, day, trim(content), coalesce(remark, ''), auth.uid());
end;
$$;


-- ===== Source migration: 0006_fix_rls_recursion.sql =====
create or replace function public.q_guardian_has_student(target_student uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.q_guardian_links gl
    where gl.guardian_id = auth.uid()
      and gl.student_id = target_student
  )
$$;

create or replace function public.q_student_in_my_institution(target_student uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.q_students s
    where s.id = target_student
      and s.institution_id = (select institution_id from public.q_my_membership())
  )
$$;

drop policy if exists q_groups_member on public.q_groups;
drop policy if exists q_groups_imam_write on public.q_groups;
create policy q_groups_member on public.q_groups for select using (
  institution_id = (select institution_id from public.q_my_membership())
  and (
    (select role from public.q_my_membership()) = 'imam'
    or id in (
      select group_id from public.q_assistant_groups where user_id = auth.uid()
    )
  )
);
create policy q_groups_imam_write on public.q_groups for all using (
  institution_id = (select institution_id from public.q_my_membership())
  and (select role from public.q_my_membership()) = 'imam'
) with check (institution_id = (select institution_id from public.q_my_membership()));

drop policy if exists q_students_member on public.q_students;
drop policy if exists q_students_write_assigned on public.q_students;
drop policy if exists q_students_update_assigned on public.q_students;
create policy q_students_member on public.q_students for select using (
  institution_id = (select institution_id from public.q_my_membership())
  and (
    (select role from public.q_my_membership()) = 'imam'
    or group_id in (
      select group_id from public.q_assistant_groups where user_id = auth.uid()
    )
    or public.q_guardian_has_student(id)
  )
);
create policy q_students_write_assigned on public.q_students for insert with check (
  institution_id = (select institution_id from public.q_my_membership())
  and public.q_assistant_can('can_manage_students', group_id)
);
create policy q_students_update_assigned on public.q_students for update using (
  institution_id = (select institution_id from public.q_my_membership())
  and public.q_assistant_can('can_manage_students', group_id)
) with check (institution_id = (select institution_id from public.q_my_membership()));

drop policy if exists q_guardian_links_member on public.q_guardian_links;
create policy q_guardian_links_member on public.q_guardian_links for select using (
  guardian_id = auth.uid()
  or public.q_student_in_my_institution(student_id)
);

grant execute on function public.q_guardian_has_student(uuid) to authenticated;
grant execute on function public.q_student_in_my_institution(uuid) to authenticated;


-- ===== Source migration: 0007_custom_dashboard_settings.sql =====
drop policy if exists q_memberships_update_own_imam on public.q_memberships;
create policy q_memberships_update_own_imam on public.q_memberships
for update using (
  user_id = auth.uid() and role = 'imam'
) with check (
  user_id = auth.uid() and role = 'imam'
);


-- ===== Source migration: 0007_guardian_group_visibility.sql =====
create or replace function public.q_guardian_has_group(target_group uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.q_students s
    join public.q_guardian_links gl on gl.student_id = s.id
    where s.group_id = target_group
      and s.institution_id = (select institution_id from public.q_my_membership())
      and gl.guardian_id = auth.uid()
  )
$$;

drop policy if exists q_groups_member on public.q_groups;
create policy q_groups_member on public.q_groups for select using (
  institution_id = (select institution_id from public.q_my_membership())
  and (
    (select role from public.q_my_membership()) = 'imam'
    or id in (
      select group_id from public.q_assistant_groups where user_id = auth.uid()
    )
    or public.q_guardian_has_group(id)
  )
);

grant execute on function public.q_guardian_has_group(uuid) to authenticated;


-- ===== Source migration: 0008_default_institution_phone.sql =====
update public.q_institutions
set phone = '28614006'
where phone is null or btrim(phone) = '';


-- ===== Source migration: 0009_evaluations.sql =====
create table if not exists public.q_evaluations (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  student_id uuid not null references public.q_students(id),
  group_id uuid not null references public.q_groups(id),
  edition_id text not null references public.q_mushaf_editions(id),
  start_ayah_id integer not null,
  end_ayah_id integer not null,
  selected_surah_numbers integer[] not null,
  session_date date not null,
  initial_score numeric(5,2) not null check (initial_score between 0 and 20),
  warning_deduction numeric(5,2) not null default 0.25,
  error_deduction numeric(5,2) not null default 0.50,
  memorization_score numeric(5,2),
  tajweed_score numeric(5,2),
  warning_count integer not null default 0,
  error_count integer not null default 0,
  status text not null default 'draft' check (status in ('draft', 'approved', 'amended')),
  revision integer not null default 0,
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  updated_by_name text not null default '',
  evaluator_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz,
  change_reason text,
  unique (institution_id, created_by, session_date, id)
);

create table if not exists public.q_evaluation_events (
  id uuid primary key,
  evaluation_id uuid not null references public.q_evaluations(id) on delete cascade,
  ayah_id integer not null,
  kind text not null check (kind in ('warning', 'error')),
  actor_id uuid not null references auth.users(id),
  occurred_at timestamptz not null default now(),
  undone_at timestamptz,
  undone_by uuid references auth.users(id)
);

create table if not exists public.q_evaluation_revisions (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.q_evaluations(id) on delete cascade,
  revision integer not null,
  actor_id uuid not null references auth.users(id),
  actor_name text not null,
  reason text not null,
  previous_result jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.q_evaluations enable row level security;
alter table public.q_evaluation_events enable row level security;
alter table public.q_evaluation_revisions enable row level security;

create or replace function public.q_evaluation_visible(target uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.q_evaluations e
    where e.id = target
      and (
        e.created_by = auth.uid()
        or (select role from public.q_my_membership()) = 'imam'
        or (
          (select role from public.q_my_membership()) = 'assistant'
          and public.q_assistant_can('can_manage_evaluations', e.group_id)
        )
        or (
          (select role from public.q_my_membership()) = 'guardian'
          and e.status in ('approved', 'amended')
          and public.q_guardian_has_student(e.student_id)
        )
      )
  )
$$;

drop policy if exists q_evaluations_read on public.q_evaluations;
create policy q_evaluations_read on public.q_evaluations for select using (
  public.q_evaluation_visible(id)
);
drop policy if exists q_evaluation_events_read on public.q_evaluation_events;
create policy q_evaluation_events_read on public.q_evaluation_events for select using (
  public.q_evaluation_visible(evaluation_id)
);
drop policy if exists q_evaluation_revisions_read on public.q_evaluation_revisions;
create policy q_evaluation_revisions_read on public.q_evaluation_revisions for select using (
  public.q_evaluation_visible(evaluation_id)
);

create or replace function public.q_evaluation_bundle(eid uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare e public.q_evaluations;
begin
  select * into e from public.q_evaluations where id = eid;
  if e.id is null or not public.q_evaluation_visible(eid) then
    raise exception 'التقييم غير متاح';
  end if;
  return jsonb_build_object(
    'evaluation', to_jsonb(e),
    'events', coalesce((select jsonb_agg(to_jsonb(x) order by x.occurred_at)
      from public.q_evaluation_events x where x.evaluation_id = eid), '[]'::jsonb)
  );
end;
$$;

create or replace function public.q_create_evaluation(
  sid uuid, mid text, first_ayah integer, last_ayah integer,
  surahs integer[], day date, key text
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  m public.q_memberships;
  s public.q_students;
  g public.q_groups;
  e public.q_evaluations;
begin
  select * into m from public.q_my_membership();
  select * into s from public.q_students where id = sid and institution_id = m.institution_id and not archived;
  select * into g from public.q_groups where id = s.group_id and institution_id = m.institution_id and not archived;
  if s.id is null or g.id is null then raise exception 'التلميذ أو الحلقة غير متاح'; end if;
  if m.role = 'assistant' then
    if not public.q_assistant_can('can_manage_evaluations', g.id) then raise exception 'لا تملك صلاحية التقييم لهذه الحلقة'; end if;
  elsif m.role <> 'imam' then
    raise exception 'التقييم متاح للإمام أو الإمام المساعد فقط';
  end if;
  if mid <> (select mushaf_edition_id from public.q_institutions where id = m.institution_id)
    or not exists (select 1 from public.q_mushaf_editions where id = mid and ready) then
    raise exception 'إصدار المصحف غير معتمد';
  end if;
  if coalesce(array_length(surahs, 1), 0) < 1
    or not (surahs <@ coalesce(g.selected_surah_numbers, array[]::integer[])) then
    raise exception 'اختر سورًا من برنامج الحلقة فقط';
  end if;
  if exists (
    select 1 from unnest(surahs) selected
    where not exists (
      select 1 from public.q_quran_surahs
      where edition_id = mid and number = selected
    )
  ) then
    raise exception 'إحدى السور المختارة غير موجودة في إصدار المصحف';
  end if;
  if first_ayah is null or last_ayah is null then raise exception 'مادة التقييم مطلوبة'; end if;
  insert into public.q_evaluations (
    institution_id, student_id, group_id, edition_id, start_ayah_id, end_ayah_id,
    selected_surah_numbers, session_date, initial_score, created_by, updated_by,
    updated_by_name, evaluator_name
  )
  values (
    m.institution_id, s.id, g.id, mid, first_ayah, last_ayah, surahs, day,
    (select evaluation_initial_score from public.q_institutions where id = m.institution_id),
    auth.uid(), auth.uid(), m.display_name, m.display_name
  )
  returning * into e;
  return public.q_evaluation_bundle(e.id);
end;
$$;

create or replace function public.q_add_evaluation_event(
  eid uuid, event_key uuid, ayah integer, event_kind text, expected_revision integer
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare e public.q_evaluations; m public.q_memberships;
begin
  select * into m from public.q_my_membership();
  select * into e from public.q_evaluations where id = eid for update;
  if e.id is null or e.revision <> expected_revision then raise exception 'تغير التقييم؛ أعد تحميله'; end if;
  if not public.q_assistant_can('can_manage_evaluations', e.group_id) then raise exception 'غير مصرح'; end if;
  if not exists (select 1 from public.q_quran_ayahs where edition_id = e.edition_id and source_id = ayah
    and surah_number = any(e.selected_surah_numbers)) then raise exception 'الآية خارج سور التقييم'; end if;
  insert into public.q_evaluation_events (id, evaluation_id, ayah_id, kind, actor_id)
  values (event_key, eid, ayah, event_kind, auth.uid());
  update public.q_evaluations set revision = revision + 1, updated_at = now(), updated_by = auth.uid()
  where id = eid;
  return public.q_evaluation_bundle(eid);
end;
$$;

create or replace function public.q_undo_evaluation_event(
  eid uuid, event_key uuid, expected_revision integer
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.q_evaluations e
    where e.id = eid and e.revision = expected_revision
      and public.q_assistant_can('can_manage_evaluations', e.group_id)) then
    raise exception 'التقييم غير متاح أو تغير';
  end if;
  update public.q_evaluation_events set undone_at = now(), undone_by = auth.uid()
  where id = event_key and evaluation_id = eid and undone_at is null;
  update public.q_evaluations set revision = revision + 1, updated_at = now(), updated_by = auth.uid()
  where id = eid;
  return public.q_evaluation_bundle(eid);
end;
$$;

grant execute on function public.q_evaluation_bundle(uuid) to authenticated;
grant execute on function public.q_create_evaluation(uuid, text, integer, integer, integer[], date, text) to authenticated;
grant execute on function public.q_add_evaluation_event(uuid, uuid, integer, text, integer) to authenticated;
grant execute on function public.q_undo_evaluation_event(uuid, uuid, integer) to authenticated;

create or replace function public.q_commit_evaluation(
  eid uuid, expected_revision integer, tajweed numeric, reason text,
  added_events jsonb, undone_ids uuid[]
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  e public.q_evaluations;
  m public.q_memberships;
  warnings integer;
  errors integer;
  score numeric;
begin
  select * into m from public.q_my_membership();
  select * into e from public.q_evaluations where id = eid for update;
  if e.id is null or e.revision <> expected_revision then
    raise exception 'تغير التقييم؛ أعد تحميله';
  end if;
  if not public.q_assistant_can('can_manage_evaluations', e.group_id) then
    raise exception 'غير مصرح';
  end if;
  if tajweed < 0 or tajweed > 20 then raise exception 'درجة التجويد خارج النطاق'; end if;
  insert into public.q_evaluation_events (id, evaluation_id, ayah_id, kind, actor_id)
  select (item->>'id')::uuid, eid, (item->>'ayah_id')::integer,
    item->>'kind', auth.uid()
  from jsonb_array_elements(coalesce(added_events, '[]'::jsonb)) item
  where not exists (
    select 1 from public.q_evaluation_events x where x.id = (item->>'id')::uuid
  );
  update public.q_evaluation_events
  set undone_at = coalesce(undone_at, now()), undone_by = auth.uid()
  where evaluation_id = eid and id = any(coalesce(undone_ids, array[]::uuid[]));
  select count(*) filter (where kind = 'warning' and undone_at is null),
    count(*) filter (where kind = 'error' and undone_at is null)
  into warnings, errors
  from public.q_evaluation_events where evaluation_id = eid;
  score := greatest(0, least(20, e.initial_score - warnings * 0.25 - errors * 0.50));
  update public.q_evaluations
  set warning_count = warnings, error_count = errors,
    memorization_score = score, tajweed_score = tajweed,
    status = 'approved', approved_at = now(), revision = revision + 1,
    updated_by = auth.uid(), updated_by_name = m.display_name,
    evaluator_name = m.display_name, updated_at = now(),
    change_reason = nullif(trim(reason), '')
  where id = eid;
  return public.q_evaluation_bundle(eid);
end;
$$;

grant execute on function public.q_commit_evaluation(uuid, integer, numeric, text, jsonb, uuid[]) to authenticated;


-- ===== Source migration: 0010_guardian_evaluation_archive.sql =====
create or replace function public.q_visible_evaluations()
returns setof public.q_evaluations
language sql
stable
security definer
set search_path = public
as $$
  select e
  from public.q_evaluations e
  where (
    e.created_by = auth.uid()
    or (select role from public.q_my_membership()) = 'imam'
    or (
      (select role from public.q_my_membership()) = 'assistant'
      and public.q_assistant_can('can_manage_evaluations', e.group_id)
    )
    or (
      (select role from public.q_my_membership()) = 'guardian'
      and e.status in ('approved', 'amended')
      and exists (
        select 1
        from public.q_guardian_links gl
        where gl.guardian_id = auth.uid()
          and gl.student_id = e.student_id
      )
    )
  )
  order by e.session_date desc, e.id;
$$;

grant execute on function public.q_visible_evaluations() to authenticated;


-- ===== Source migration: 0011_fix_guardian_evaluation_visibility.sql =====
create or replace function public.q_evaluation_visible(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.q_evaluations e
    where e.id = target
      and (
        e.created_by = auth.uid()
        or (select role from public.q_my_membership()) = 'imam'
        or (
          (select role from public.q_my_membership()) = 'assistant'
          and public.q_assistant_can('can_manage_evaluations', e.group_id)
        )
        or (
          (select role from public.q_my_membership()) = 'guardian'
          and e.status in ('approved', 'amended')
          and exists (
            select 1
            from public.q_guardian_links gl
            where gl.guardian_id = auth.uid()
              and gl.student_id = e.student_id
          )
        )
      )
  );
$$;

grant execute on function public.q_evaluation_visible(uuid) to authenticated;


-- PostgreSQL does not inherit Supabase's default API table grants; grant the application
-- role table access and let the included RLS policies enforce row-level authorization.
do $$
declare
  item record;
begin
  for item in
    select schemaname, tablename
    from pg_tables
    where schemaname = 'public' and tablename like 'q_%'
  loop
    execute format('grant select, insert, update, delete on table %I.%I to authenticated', item.schemaname, item.tablename);
    execute format('grant all privileges on table %I.%I to service_role', item.schemaname, item.tablename);
  end loop;
end
$$;

