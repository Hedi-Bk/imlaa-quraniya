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
