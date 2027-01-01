alter table public.q_notifications
  add column if not exists student_id uuid references public.q_students(id) on delete set null,
  add column if not exists category text not null default 'general'
    check (category in ('attendance', 'evaluation', 'program', 'general')),
  add column if not exists data jsonb not null default '{}'::jsonb,
  add column if not exists created_by uuid references auth.users(id),
  add column if not exists read_at timestamptz;

create table if not exists public.q_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expo_push_token text not null unique,
  platform text not null check (platform in ('android', 'ios')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists q_push_tokens_user_id_idx
  on public.q_push_tokens(user_id);

create table if not exists public.q_push_outbox (
  notification_id uuid primary key references public.q_notifications(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'sending', 'no_token', 'retry', 'sent', 'failed')),
  attempts integer not null default 0,
  sent_push_tokens text[] not null default array[]::text[],
  last_error text,
  next_attempt_at timestamptz,
  last_attempt_at timestamptz,
  sent_at timestamptz
);

alter table public.q_push_tokens enable row level security;
alter table public.q_push_outbox enable row level security;

create or replace function public.q_register_push_token(
  push_token text,
  device_platform text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null
    or coalesce((select role from public.q_my_membership()), '') <> 'guardian' then
    raise exception 'تسجيل إشعارات الهاتف متاح لحسابات الأولياء فقط';
  end if;
  if device_platform is null
    or device_platform not in ('android', 'ios')
    or push_token is null
    or push_token !~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$' then
    raise exception 'بيانات جهاز الإشعارات غير صالحة';
  end if;

  insert into public.q_push_tokens (user_id, expo_push_token, platform)
  values (auth.uid(), push_token, device_platform)
  on conflict (expo_push_token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        updated_at = now();
end;
$$;

create or replace function public.q_unregister_push_token(push_token text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.q_push_tokens
  where user_id = auth.uid()
    and expo_push_token = push_token;
$$;

create or replace function public.q_set_notification_read(
  notification_id uuid,
  is_read boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if is_read is null then
    raise exception 'حالة قراءة الإشعار غير صالحة';
  end if;
  update public.q_notifications
  set read_at = case when is_read then coalesce(read_at, now()) else null end
  where id = notification_id
    and recipient_id = auth.uid();
  if not found then
    raise exception 'الإشعار غير متاح لهذا الحساب';
  end if;
end;
$$;

create or replace function public.q_claim_push_delivery(p_notification_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'غير مصرح';
  end if;

  update public.q_push_outbox
  set status = 'sending',
      attempts = attempts + 1,
      last_attempt_at = now(),
      last_error = null
  where q_push_outbox.notification_id = p_notification_id
    and (
      status in ('pending', 'no_token', 'retry')
      or (
        status = 'sending'
        and last_attempt_at < now() - interval '10 minutes'
      )
    )
    and (next_attempt_at is null or next_attempt_at <= now());
  return found;
end;
$$;

revoke all on function public.q_claim_push_delivery(uuid) from public, anon, authenticated;
grant execute on function public.q_claim_push_delivery(uuid) to service_role;
grant execute on function public.q_register_push_token(text, text) to authenticated;
grant execute on function public.q_unregister_push_token(text) to authenticated;
grant execute on function public.q_set_notification_read(uuid, boolean) to authenticated;

drop function if exists public.q_approve_attendance(uuid, date, uuid[]);

create or replace function public.q_approve_attendance(
  gid uuid,
  day date,
  absent_ids uuid[]
)
returns uuid[]
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.q_memberships;
  sid uuid;
  notice_ids uuid[];
begin
  select * into m from public.q_my_membership();
  if not public.q_assistant_can('can_manage_attendance', gid) then
    raise exception 'غير مصرح بتسجيل حضور هذه الحلقة';
  end if;

  insert into public.q_sessions (
    institution_id, group_id, session_date, status, approved_at
  )
  values (m.institution_id, gid, day, 'approved', now())
  on conflict (group_id, session_date) do update
    set status = 'approved', approved_at = now()
  returning id into sid;

  insert into public.q_attendance (session_id, student_id, absent)
  select sid, s.id, s.id = any(coalesce(absent_ids, array[]::uuid[]))
  from public.q_students s
  where s.group_id = gid
    and s.institution_id = m.institution_id
    and not s.archived
  on conflict (session_id, student_id) do update
    set absent = excluded.absent;

  with notices as (
    insert into public.q_notifications (
      institution_id, recipient_id, title, message, student_id,
      category, data, created_by
    )
    select
      m.institution_id,
      gl.guardian_id,
      'تسجيل حضور الحلقة',
      'تم تسجيل ' || s.full_name ||
        case when a.absent then ' غائبًا' else ' حاضرًا' end ||
        ' في حلقة ' || g.name || ' بتاريخ ' || to_char(day, 'YYYY-MM-DD') || '.',
      s.id,
      'attendance',
      jsonb_build_object(
        'type', 'attendance',
        'sessionId', sid,
        'studentId', s.id,
        'date', to_char(day, 'YYYY-MM-DD')
      ),
      auth.uid()
    from public.q_students s
    join public.q_attendance a
      on a.student_id = s.id and a.session_id = sid
    join public.q_groups g
      on g.id = s.group_id and g.institution_id = m.institution_id
    join public.q_guardian_links gl on gl.student_id = s.id
    where s.group_id = gid
      and s.institution_id = m.institution_id
      and not s.archived
    returning id
  ),
  queued as (
    insert into public.q_push_outbox (notification_id)
    select id from notices
    returning notification_id
  )
  select coalesce(array_agg(notification_id), array[]::uuid[])
  into notice_ids
  from queued;

  return notice_ids;
end;
$$;

grant execute on function public.q_approve_attendance(uuid, date, uuid[]) to authenticated;

create or replace function public.q_commit_evaluation(
  eid uuid,
  expected_revision integer,
  tajweed numeric,
  reason text,
  added_events jsonb,
  undone_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.q_evaluations;
  m public.q_memberships;
  warnings integer;
  errors integer;
  score numeric;
  notice_ids uuid[];
begin
  select * into m from public.q_my_membership();
  select * into e from public.q_evaluations where id = eid for update;
  if e.id is null or e.revision <> expected_revision then
    raise exception 'تغير التقييم؛ أعد تحميله';
  end if;
  if not public.q_assistant_can('can_manage_evaluations', e.group_id) then
    raise exception 'غير مصرح';
  end if;
  if tajweed < 0 or tajweed > 20 then
    raise exception 'درجة التجويد خارج النطاق';
  end if;

  insert into public.q_evaluation_events (id, evaluation_id, ayah_id, kind, actor_id)
  select (item->>'id')::uuid, eid, (item->>'ayah_id')::integer,
    item->>'kind', auth.uid()
  from jsonb_array_elements(coalesce(added_events, '[]'::jsonb)) item
  where not exists (
    select 1 from public.q_evaluation_events x
    where x.id = (item->>'id')::uuid
  );
  update public.q_evaluation_events
  set undone_at = coalesce(undone_at, now()), undone_by = auth.uid()
  where evaluation_id = eid
    and id = any(coalesce(undone_ids, array[]::uuid[]));

  select count(*) filter (where kind = 'warning' and undone_at is null),
    count(*) filter (where kind = 'error' and undone_at is null)
  into warnings, errors
  from public.q_evaluation_events
  where evaluation_id = eid;
  score := greatest(0, least(20, e.initial_score - warnings * 0.25 - errors * 0.50));

  update public.q_evaluations
  set warning_count = warnings,
      error_count = errors,
      memorization_score = score,
      tajweed_score = tajweed,
      status = 'approved',
      approved_at = now(),
      revision = revision + 1,
      updated_by = auth.uid(),
      updated_by_name = m.display_name,
      evaluator_name = m.display_name,
      updated_at = now(),
      change_reason = nullif(trim(reason), '')
  where id = eid;

  with notices as (
    insert into public.q_notifications (
      institution_id, recipient_id, title, message, student_id,
      category, data, created_by
    )
    select
      e.institution_id,
      gl.guardian_id,
      case when e.status = 'draft'
        then 'اعتماد تقييم جديد'
        else 'تعديل نتيجة التقييم'
      end,
      'تم اعتماد تقييم ' || s.full_name ||
        ' في الحفظ والتجويد بتاريخ ' ||
        to_char(e.session_date, 'YYYY-MM-DD') || '.',
      s.id,
      'evaluation',
      jsonb_build_object(
        'type', 'evaluation',
        'evaluationId', e.id,
        'studentId', s.id
      ),
      auth.uid()
    from public.q_students s
    join public.q_guardian_links gl on gl.student_id = s.id
    where s.id = e.student_id
      and s.institution_id = e.institution_id
    returning id
  ),
  queued as (
    insert into public.q_push_outbox (notification_id)
    select id from notices
    returning notification_id
  )
  select coalesce(array_agg(notification_id), array[]::uuid[])
  into notice_ids
  from queued;

  return public.q_evaluation_bundle(eid)
    || jsonb_build_object('notification_ids', to_jsonb(notice_ids));
end;
$$;

grant execute on function public.q_commit_evaluation(uuid, integer, numeric, text, jsonb, uuid[]) to authenticated;
