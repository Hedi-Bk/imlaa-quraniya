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
    select 1
    from public.q_evaluation_events x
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
  score := greatest(
    0,
    least(20, e.initial_score - warnings * 0.25 - errors * 0.50)
  );

  update public.q_evaluations
  set warning_count = warnings,
      error_count = errors,
      memorization_score = score,
      tajweed_score = tajweed,
      memorization_status = $7,
      status = case when e.status = 'draft' then 'approved' else 'amended' end,
      approved_at = case
        when e.status = 'draft' then now()
        else approved_at
      end,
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
    )
    on conflict (student_id, surah_number, evaluation_id) do nothing;
  end if;

  with notices as (
    insert into public.q_notifications (
      institution_id, recipient_id, title, message, student_id,
      category, data, created_by
    )
    select
      e.institution_id,
      gl.guardian_id,
      case
        when e.status = 'draft' then 'اعتماد تقييم جديد'
        else 'تعديل نتيجة التقييم'
      end,
      'تم اعتماد تقييم ' || s.full_name ||
        ' في الحفظ والتجويد بتاريخ ' ||
        to_char(e.session_date, 'YYYY-MM-DD') ||
        case
          when memorization_status = 'mastered'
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
