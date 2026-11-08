drop policy if exists q_memberships_update_own_imam on public.q_memberships;
create policy q_memberships_update_own_imam on public.q_memberships
for update using (
  user_id = auth.uid() and role = 'imam'
) with check (
  user_id = auth.uid() and role = 'imam'
);
