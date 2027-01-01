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
