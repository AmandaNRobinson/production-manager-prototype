-- Limits who can see a to-do to its creator, anyone it's assigned to, and Exec.
-- Before this, everyone in the production could see every to-do, guests included.
-- Running it twice is safe.
--
-- It all succeeds or fails together. It changes rules, not your data.

begin;

-- The same people who can edit it. Guests can't edit anything, but other policies
-- stop them.
create or replace function private.can_view_todo(p_todo_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$ select private.can_edit_todo(p_todo_id) $$;

revoke execute on function private.can_view_todo(bigint) from public;
grant execute on function private.can_view_todo(bigint) to authenticated;

-- While a to-do is being created, can_view_todo can't find it yet, so this checks
-- the creator separately.
drop policy if exists "Read to-dos in your productions" on production_manager.todo;
drop policy if exists "Read to-dos you can view" on production_manager.todo;
create policy "Read to-dos you can view"
on production_manager.todo for select to authenticated
using (
  (
    creator_id = (select private.current_user_id())
    and private.is_production_member(production_id)
  )
  or private.can_view_todo(id)
);

drop policy if exists "Read people assigned to to-dos" on production_manager.todo_user_assigned_to;
drop policy if exists "Read people assigned to to-dos you can view" on production_manager.todo_user_assigned_to;
create policy "Read people assigned to to-dos you can view"
on production_manager.todo_user_assigned_to for select to authenticated
using (private.can_view_todo(todo_id));

drop policy if exists "Read departments assigned to to-dos" on production_manager.todo_department_assigned_to;
drop policy if exists "Read departments assigned to to-dos you can view" on production_manager.todo_department_assigned_to;
create policy "Read departments assigned to to-dos you can view"
on production_manager.todo_department_assigned_to for select to authenticated
using (private.can_view_todo(todo_id));

commit;
