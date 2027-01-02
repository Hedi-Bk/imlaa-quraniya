alter table public.q_evaluations
  add column if not exists memorization_status text
  check (memorization_status in ('mastered', 'retry'));

create table if not exists public.q_student_memorized_surahs (
  institution_id uuid not null references public.q_institutions(id) on delete cascade,
  student_id uuid not null references public.q_students(id) on delete cascade,
  surah_number integer not null,
  evaluation_id uuid not null references public.q_evaluations(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_id, surah_number, evaluation_id)
);

create index if not exists q_student_memorized_surahs_student
  on public.q_student_memorized_surahs (student_id, surah_number);

alter table public.q_student_memorized_surahs enable row level security;

drop policy if exists q_student_memorized_surahs_read on public.q_student_memorized_surahs;
create policy q_student_memorized_surahs_read
  on public.q_student_memorized_surahs
  for select
  using (
    (select role from public.q_my_membership()) = 'imam'
    or (
      (select role from public.q_my_membership()) = 'assistant'
      and exists (
        select 1
        from public.q_students s
        where s.id = student_id
          and public.q_assistant_can('can_manage_evaluations', s.group_id)
      )
    )
    or (
      (select role from public.q_my_membership()) = 'guardian'
      and exists (
        select 1
        from public.q_guardian_links gl
        where gl.guardian_id = auth.uid()
          and gl.student_id = student_id
      )
    )
  );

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
  select * into s
  from public.q_students
  where id = sid and institution_id = m.institution_id and not archived;
  select * into g
  from public.q_groups
  where id = s.group_id and institution_id = m.institution_id and not archived;
  if s.id is null or g.id is null then
    raise exception 'التلميذ أو الحلقة غير متاح';
  end if;
  if m.role = 'assistant' then
    if not public.q_assistant_can('can_manage_evaluations', g.id) then
      raise exception 'لا تملك صلاحية التقييم لهذه الحلقة';
    end if;
  elsif m.role <> 'imam' then
    raise exception 'التقييم متاح للإمام أو الإمام المساعد فقط';
  end if;
  if mid <> (select mushaf_edition_id from public.q_institutions where id = m.institution_id)
    or not exists (select 1 from public.q_mushaf_editions where id = mid and ready) then
    raise exception 'إصدار المصحف غير معتمد';
  end if;
  if coalesce(array_length(surahs, 1), 0) <> 1
    or not (surahs <@ coalesce(g.selected_surah_numbers, array[]::integer[])) then
    raise exception 'اختبار اقرا وارتقي يتطلب سورة واحدة من برنامج الحلقة';
  end if;
  if not exists (
    select 1
    from public.q_quran_surahs
    where edition_id = mid and number = surahs[1]
  ) then
    raise exception 'السورة المختارة غير موجودة في إصدار المصحف';
  end if;
  if first_ayah is null or last_ayah is null then
    raise exception 'مادة التقييم مطلوبة';
  end if;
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

create or replace function public.q_commit_evaluation(
  eid uuid,
  expected_revision integer,
  tajweed numeric,
  reason text,
  added_events jsonb,
  undone_ids uuid[],
  memorization_status text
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
  if memorization_status not in ('mastered', 'retry') then
    raise exception 'اختر حالة الحفظ: حافظ متقن أو المرة القادمة';
  end if;
  if coalesce(array_length(e.selected_surah_numbers, 1), 0) <> 1 then
    raise exception 'يجب أن يحتوي الاختبار على سورة واحدة';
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
      memorization_status = memorization_status,
      status = 'approved',
      approved_at = now(),
      revision = revision + 1,
      updated_by = auth.uid(),
      updated_by_name = m.display_name,
      evaluator_name = m.display_name,
      updated_at = now(),
      change_reason = nullif(trim(reason), '')
  where id = eid;

  delete from public.q_student_memorized_surahs
  where evaluation_id = eid;
  if memorization_status = 'mastered' then
    insert into public.q_student_memorized_surahs (
      institution_id, student_id, surah_number, evaluation_id
    )
    values (
      e.institution_id, e.student_id, e.selected_surah_numbers[1], eid
    );
  end if;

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
        to_char(e.session_date, 'YYYY-MM-DD') ||
        case when memorization_status = 'mastered'
          then '. تم اعتبار السورة حافظًا متقنًا.'
          else '. حُددت المرة القادمة لإعادة السورة.'
        end,
      s.id,
      'evaluation',
      jsonb_build_object(
        'type', 'evaluation',
        'evaluationId', e.id,
        'studentId', s.id,
        'memorizationStatus', memorization_status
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

grant execute on function public.q_commit_evaluation(
  uuid, integer, numeric, text, jsonb, uuid[], text
) to authenticated;

create or replace function public.q_memorized_progress()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'student_id', s.id,
        'student_name', s.full_name,
        'surahs', (
          select jsonb_agg(
            jsonb_build_object(
              'number', qs.number,
              'name', qs.name,
              'versesCount', qs.ayah_count,
              'memorized', exists (
                select 1
                from public.q_student_memorized_surahs ms
                where ms.student_id = s.id
                  and ms.surah_number = qs.number
                  and exists (
                    select 1
                    from public.q_evaluations ev
                    where ev.id = ms.evaluation_id
                      and ev.memorization_status = 'mastered'
                      and ev.status in ('approved', 'amended')
                  )
              )
            )
            order by qs.number
          )
          from public.q_quran_surahs qs
          where qs.edition_id = s_in.mushaf_edition_id
        )
      )
      order by s.full_name
    ),
    '[]'::jsonb
  )
  from public.q_students s
  join public.q_guardian_links gl on gl.student_id = s.id
  join public.q_institutions s_in on s_in.id = s.institution_id
  where (select role from public.q_my_membership()) = 'guardian'
    and gl.guardian_id = auth.uid()
    and not s.archived;
$$;

grant execute on function public.q_memorized_progress() to authenticated;
