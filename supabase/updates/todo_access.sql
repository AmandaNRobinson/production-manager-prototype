-- For a database where the to-do tables were made before December 29, 2026. Run
-- this, then all of todo_functions.sql. New projects don't need it, and running
-- it twice is safe.
--
-- It all succeeds or fails together. No rows change, but it stops if a to-do
-- already breaks one of the rules, such as being assigned to someone outside its
-- production.

begin;

-- 1. Replace the foreign keys, so they check the production and have the right
-- delete rules. ----------------------------------------------------------------

do $$
declare c record;
begin
  for c in
    select conrelid::regclass as table_name, conname from pg_constraint
    where contype = 'f' and conrelid in (
      select format('production_manager.%I', t)::regclass
      from unnest(array['todo', 'todo_user_assigned_to', 'todo_department_assigned_to', 'todo_link_to_todo', 'todo_link_to_document']) t)
  loop
    execute format('alter table %s drop constraint %I', c.table_name, c.conname);
  end loop;
end $$;

alter table production_manager.todo alter column production_id set not null;
alter table production_manager.todo drop constraint if exists todo_id_production_id_key;
alter table production_manager.todo
  add constraint todo_id_production_id_key unique (id, production_id);

-- The same choices as TODO_STATUSES in lib/state.tsx.
alter table production_manager.todo drop constraint if exists todo_status_check;
alter table production_manager.todo
  add constraint todo_status_check check (status in ('To do', 'In progress', 'Done'));

-- It numbered itself, so you couldn't choose which to-do to link.
alter table production_manager.todo_link_to_document
  alter column todo_id drop identity if exists;

alter table production_manager.todo
  add constraint todo_production_fkey foreign key (production_id)
    references production_manager.production (id) on delete cascade,
  add constraint todo_creator_fkey foreign key (creator_id, production_id)
    references production_manager.production_member (user_id, production_id),
  add constraint todo_creator_role_fkey foreign key (creator_id, production_id, creator_role_id)
    references production_manager."position" (user_id, production_id, role_id)
    on delete set null (creator_role_id);

alter table production_manager.todo_user_assigned_to
  add constraint todo_user_assigned_to_todo_fkey foreign key (todo_id, production_id)
    references production_manager.todo (id, production_id) on delete cascade,
  add constraint todo_user_assigned_to_member_fkey foreign key (user_id, production_id)
    references production_manager.production_member (user_id, production_id) on delete cascade,
  add constraint todo_user_assigned_to_role_fkey foreign key (user_id, production_id, assignee_role_id)
    references production_manager."position" (user_id, production_id, role_id)
    on delete set null (assignee_role_id);

alter table production_manager.todo_department_assigned_to
  add constraint todo_department_assigned_to_todo_fkey foreign key (todo_id, production_id)
    references production_manager.todo (id, production_id) on delete cascade,
  add constraint todo_department_assigned_to_department_fkey foreign key (production_id, department_id)
    references production_manager.production_department (production_id, department_id) on delete cascade,
  add constraint todo_department_assigned_to_rank_fkey foreign key (rank_id)
    references production_manager.rank (id) on delete cascade;

alter table production_manager.todo_link_to_todo
  add constraint todo_link_to_todo_todo_fkey foreign key (todo_id)
    references production_manager.todo (id) on delete cascade,
  add constraint todo_link_to_todo_linked_todo_fkey foreign key (linked_todo_id)
    references production_manager.todo (id) on delete cascade;

alter table production_manager.todo_link_to_document
  add constraint todo_link_to_document_todo_fkey foreign key (todo_id)
    references production_manager.todo (id) on delete cascade,
  add constraint todo_link_to_document_document_fkey foreign key (linked_document_id)
    references production_manager.document (id) on delete cascade;

-- 2. Access --------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['todo', 'todo_user_assigned_to', 'todo_department_assigned_to', 'todo_link_to_todo', 'todo_link_to_document'] loop
    execute format('alter table production_manager.%I enable row level security', t);
    execute format('revoke all on production_manager.%I from anon, authenticated', t);
    execute format('grant select on production_manager.%I to authenticated', t);
  end loop;
end $$;

-- To-dos. As with documents, nobody can change who created one.
grant insert, delete on
  production_manager.todo,
  production_manager.todo_user_assigned_to,
  production_manager.todo_department_assigned_to,
  production_manager.todo_link_to_todo,
  production_manager.todo_link_to_document
to authenticated;
grant update (title, status, priority, due_date, creator_role_id)
  on production_manager.todo to authenticated;
grant update (assignee_role_id)
  on production_manager.todo_user_assigned_to to authenticated;
grant update (rank_id)
  on production_manager.todo_department_assigned_to to authenticated;

-- Everyone in the production can see its to-dos.
create or replace function private.can_view_todo(p_todo_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from production_manager.todo t
    where t.id = p_todo_id and private.is_production_member(t.production_id)
  )
$$;

revoke execute on function private.can_view_todo(bigint) from public;
grant execute on function private.can_view_todo(bigint) to authenticated;

-- The creator, anyone it's assigned to, and Exec can change or delete a to-do.
create or replace function private.can_edit_todo(p_todo_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from production_manager.todo t
    join production_manager.production_member m
      on m.production_id = t.production_id
     and m.user_id = (select private.current_user_id())
     and not m.has_left
    where t.id = p_todo_id
      and (
        t.creator_id = m.user_id
        or exists (
          select 1
          from production_manager.todo_user_assigned_to ua
          where ua.todo_id = t.id and ua.user_id = m.user_id
        )
        -- Through one of this person's roles
        or exists (
          select 1
          from production_manager."position" p
          join production_manager.role r on r.id = p.role_id
          join production_manager.rank k on k.id = r.rank_id
          join production_manager.department dep on dep.id = r.department_id
          where p.user_id = m.user_id
            and p.production_id = t.production_id
            and (
              dep.department_name = 'Exec'
              -- Assigned to the department, at this rank or above
              or exists (
                select 1
                from production_manager.todo_department_assigned_to da
                left join production_manager.rank min_rank on min_rank.id = da.rank_id
                where da.todo_id = t.id
                  and da.department_id = dep.id
                  and (da.rank_id is null or k.rank_level >= min_rank.rank_level)
              )
            )
        )
      )
  )
$$;

revoke execute on function private.can_edit_todo(bigint) from public;
grant execute on function private.can_edit_todo(bigint) to authenticated;

drop policy if exists "Read to-dos in your productions" on production_manager.todo;
create policy "Read to-dos in your productions"
on production_manager.todo for select to authenticated
using (private.is_production_member(production_id));

-- The same people who can create documents: anyone with a role, except guests.
drop policy if exists "Create to-dos if you have a role" on production_manager.todo;
create policy "Create to-dos if you have a role"
on production_manager.todo for insert to authenticated
with check (
  creator_id = (select private.current_user_id())
  and private.can_create_documents(production_id)
);

drop policy if exists "Edit to-dos you can edit" on production_manager.todo;
create policy "Edit to-dos you can edit"
on production_manager.todo for update to authenticated
using (private.can_edit_todo(id))
with check (private.can_edit_todo(id));

drop policy if exists "Delete to-dos you can edit" on production_manager.todo;
create policy "Delete to-dos you can edit"
on production_manager.todo for delete to authenticated
using (private.can_edit_todo(id));

drop policy if exists "Read people assigned to to-dos" on production_manager.todo_user_assigned_to;
create policy "Read people assigned to to-dos"
on production_manager.todo_user_assigned_to for select to authenticated
using (private.is_production_member(production_id));

drop policy if exists "Edit people assigned to to-dos you can edit" on production_manager.todo_user_assigned_to;
create policy "Edit people assigned to to-dos you can edit"
on production_manager.todo_user_assigned_to for all to authenticated
using (private.can_edit_todo(todo_id))
with check (private.can_edit_todo(todo_id));

drop policy if exists "Read departments assigned to to-dos" on production_manager.todo_department_assigned_to;
create policy "Read departments assigned to to-dos"
on production_manager.todo_department_assigned_to for select to authenticated
using (private.is_production_member(production_id));

drop policy if exists "Edit departments assigned to to-dos you can edit" on production_manager.todo_department_assigned_to;
create policy "Edit departments assigned to to-dos you can edit"
on production_manager.todo_department_assigned_to for all to authenticated
using (private.can_edit_todo(todo_id))
with check (private.can_edit_todo(todo_id));

drop policy if exists "Read links between to-dos you can view" on production_manager.todo_link_to_todo;
create policy "Read links between to-dos you can view"
on production_manager.todo_link_to_todo for select to authenticated
using (private.can_view_todo(todo_id) and private.can_view_todo(linked_todo_id));

drop policy if exists "Add links from to-dos you can edit" on production_manager.todo_link_to_todo;
create policy "Add links from to-dos you can edit"
on production_manager.todo_link_to_todo for insert to authenticated
with check (private.can_edit_todo(todo_id) and private.can_view_todo(linked_todo_id));

drop policy if exists "Delete links from to-dos you can edit" on production_manager.todo_link_to_todo;
create policy "Delete links from to-dos you can edit"
on production_manager.todo_link_to_todo for delete to authenticated
using (private.can_edit_todo(todo_id));

-- Links to a private document stay hidden from people who can't open it.
drop policy if exists "Read links to documents you can view" on production_manager.todo_link_to_document;
create policy "Read links to documents you can view"
on production_manager.todo_link_to_document for select to authenticated
using (private.can_view_todo(todo_id) and private.can_view_document(linked_document_id));

drop policy if exists "Add links to documents you can view" on production_manager.todo_link_to_document;
create policy "Add links to documents you can view"
on production_manager.todo_link_to_document for insert to authenticated
with check (private.can_edit_todo(todo_id) and private.can_view_document(linked_document_id));

drop policy if exists "Delete document links from to-dos you can edit" on production_manager.todo_link_to_document;
create policy "Delete document links from to-dos you can edit"
on production_manager.todo_link_to_document for delete to authenticated
using (private.can_edit_todo(todo_id));

-- The demo's guest rules (04_demo.sql) only cover tables that existed when it ran.
do $$
declare t text;
begin
  if to_regprocedure('private.is_guest()') is null then
    return; -- 04_demo.sql hasn't been run
  end if;
  foreach t in array array['todo', 'todo_user_assigned_to', 'todo_department_assigned_to', 'todo_link_to_todo', 'todo_link_to_document'] loop
    execute format('drop policy if exists "Guests cannot add" on production_manager.%I', t);
    execute format('drop policy if exists "Guests cannot change" on production_manager.%I', t);
    execute format('drop policy if exists "Guests cannot delete" on production_manager.%I', t);
    execute format('create policy "Guests cannot add" on production_manager.%I
      as restrictive for insert to authenticated
      with check (not (select private.is_guest()))', t);
    execute format('create policy "Guests cannot change" on production_manager.%I
      as restrictive for update to authenticated
      using (not (select private.is_guest()))', t);
    execute format('create policy "Guests cannot delete" on production_manager.%I
      as restrictive for delete to authenticated
      using (not (select private.is_guest()))', t);
  end loop;
end $$;

-- 3. Remove every earlier version of create_todo. Postgres keeps versions with
-- different parameters side by side, and the API can't tell which one to call. --

do $$
declare f record;
begin
  for f in
    select oid::regprocedure as signature from pg_proc
    where pronamespace = 'production_manager'::regnamespace and proname = 'create_todo'
  loop
    execute format('drop function %s', f.signature);
  end loop;
end $$;

commit;

-- Tells the Supabase API to look at the tables again.
notify pgrst, 'reload schema';
