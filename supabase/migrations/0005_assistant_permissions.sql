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
