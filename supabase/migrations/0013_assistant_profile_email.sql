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
    'email', u.email,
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
  left join auth.users u on u.id = m.user_id
  where m.institution_id = (select institution_id from public.q_my_membership())
    and m.role = 'assistant'
    and (select role from public.q_my_membership()) = 'imam'
$$;

grant execute on function public.q_list_assistants() to authenticated;
