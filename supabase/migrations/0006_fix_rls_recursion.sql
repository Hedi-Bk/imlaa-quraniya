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
