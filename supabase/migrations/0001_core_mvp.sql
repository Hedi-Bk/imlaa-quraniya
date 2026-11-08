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
