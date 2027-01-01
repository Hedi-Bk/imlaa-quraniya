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

grant execute on function public.q_visible_evaluations() to authenticated;
grant execute on function public.q_evaluation_visible(uuid) to authenticated;
