-- Functions for to-dos. Run this after 03_functions.sql.

-- Creates a to-do and assigns it to people, departments, or both. Like the
-- functions in 03_functions.sql, it saves everything or nothing.
--
-- p_creator_role_id is the role the creator is assigning it as. It can be null.
-- p_people is who it's assigned to, and the role it's for (optional):
--   [{"user_id": 4, "role_id": 7}, {"user_id": 5}]
-- p_departments is for assigning whole departments. rank_id is the lowest rank
-- it's for, and leaving it out means everyone:
--   [{"name": "Costumes"}, {"name": "Scenic", "rank_id": 2}]
create or replace function production_manager.create_todo(
  p_production_id bigint,
  p_title text,
  p_status text,
  p_priority text,
  p_due_date date,
  p_creator_role_id bigint default null,
  p_people jsonb default '[]',
  p_departments jsonb default '[]'
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_todo_id bigint;
  v_item jsonb;
begin
  insert into production_manager.todo
    (production_id, creator_id, creator_role_id, title, status, priority, due_date)
  values (
    p_production_id, private.current_user_id(), p_creator_role_id,
    p_title, p_status, p_priority, p_due_date
  )
  returning id into v_todo_id;

  -- The foreign keys reject anyone outside the production, and any role the
  -- person doesn't hold.
  insert into production_manager.todo_user_assigned_to
    (production_id, todo_id, user_id, assignee_role_id)
  select
    p_production_id, v_todo_id,
    (p.value ->> 'user_id')::bigint, (p.value ->> 'role_id')::bigint
  from jsonb_array_elements(p_people) as p;

  for v_item in select value from jsonb_array_elements(p_departments) loop
    insert into production_manager.todo_department_assigned_to
      (production_id, todo_id, department_id, rank_id)
    select p_production_id, v_todo_id, pd.department_id, (v_item ->> 'rank_id')::bigint
    from production_manager.production_department pd
    join production_manager.department d on d.id = pd.department_id
    where pd.production_id = p_production_id and d.department_name = v_item ->> 'name';
    if not found then
      raise exception 'No department called % in this production', v_item ->> 'name';
    end if;
  end loop;

  return v_todo_id;
end;
$$;

revoke execute on function
  production_manager.create_todo(bigint, text, text, text, date, bigint, jsonb, jsonb)
from public;
grant execute on function
  production_manager.create_todo(bigint, text, text, text, date, bigint, jsonb, jsonb)
to authenticated;

-- Saves everything on the to-do form, or nothing if any part fails. It takes the
-- same details as create_todo, and the people and departments replace the ones
-- the to-do had. The status isn't included, because it's changed on its own.
create or replace function production_manager.update_todo(
  p_todo_id bigint,
  p_title text,
  p_priority text,
  p_due_date date,
  p_creator_role_id bigint default null,
  p_people jsonb default '[]',
  p_departments jsonb default '[]'
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_production_id bigint;
  v_item jsonb;
begin
  -- The policies would block the changes anyway, but some of them silently.
  if private.can_edit_todo(p_todo_id) is not true then
    raise exception 'You can''t edit this to-do' using errcode = '42501';
  end if;

  update production_manager.todo
  set title = p_title,
      priority = p_priority,
      due_date = p_due_date,
      creator_role_id = p_creator_role_id
  where id = p_todo_id
  returning production_id into v_production_id;

  -- Add the new people and departments before removing the old ones. Someone may
  -- only be able to edit this because it's assigned to them.
  insert into production_manager.todo_user_assigned_to as a
    (production_id, todo_id, user_id, assignee_role_id)
  select
    v_production_id, p_todo_id,
    (p.value ->> 'user_id')::bigint, (p.value ->> 'role_id')::bigint
  from jsonb_array_elements(p_people) as p
  on conflict (todo_id, user_id)
    do update set assignee_role_id = excluded.assignee_role_id
    where a.assignee_role_id is distinct from excluded.assignee_role_id;

  for v_item in select value from jsonb_array_elements(p_departments) loop
    -- Checked first, because nothing is inserted if it's already assigned.
    if not exists (
      select 1
      from production_manager.production_department pd
      join production_manager.department d on d.id = pd.department_id
      where pd.production_id = v_production_id and d.department_name = v_item ->> 'name'
    ) then
      raise exception 'No department called % in this production', v_item ->> 'name';
    end if;

    insert into production_manager.todo_department_assigned_to as a
      (production_id, todo_id, department_id, rank_id)
    select v_production_id, p_todo_id, pd.department_id, (v_item ->> 'rank_id')::bigint
    from production_manager.production_department pd
    join production_manager.department d on d.id = pd.department_id
    where pd.production_id = v_production_id and d.department_name = v_item ->> 'name'
    on conflict (todo_id, department_id)
      do update set rank_id = excluded.rank_id
      where a.rank_id is distinct from excluded.rank_id;
  end loop;

  -- One statement, so both parts are checked against the access they had before.
  with removed_people as (
    delete from production_manager.todo_user_assigned_to
    where todo_id = p_todo_id
      and user_id not in (
        select (value ->> 'user_id')::bigint from jsonb_array_elements(p_people)
      )
  )
  delete from production_manager.todo_department_assigned_to
  where todo_id = p_todo_id
    and department_id not in (
      select d.id
      from production_manager.department d
      join jsonb_array_elements(p_departments) as p on p.value ->> 'name' = d.department_name
    );
end;
$$;

revoke execute on function
  production_manager.update_todo(bigint, text, text, date, bigint, jsonb, jsonb)
from public;
grant execute on function
  production_manager.update_todo(bigint, text, text, date, bigint, jsonb, jsonb)
to authenticated;

-- Triggers: the database runs these by itself -------------------------------

-- Updates last_edited when a to-do's own details change. set_last_edited is in
-- 03_functions.sql, because documents use it too.
create or replace trigger set_last_edited
before update on production_manager.todo
for each row when (
  (old.title, old.status, old.priority, old.due_date, old.creator_role_id)
  is distinct from (new.title, new.status, new.priority, new.due_date, new.creator_role_id)
)
execute function private.set_last_edited();

-- Updates it when who it's assigned to or what it links to changes. "security
-- definer" lets it set last_edited, which people can't change themselves.
create or replace function private.touch_todo()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old is not distinct from new then
    return null; -- saved again without a change
  end if;
  update production_manager.todo
  set last_edited = now()
  where id = coalesce(new.todo_id, old.todo_id)
    and last_edited < now(); -- once is enough for each save
  return null;
end;
$$;

revoke execute on function private.touch_todo() from public;

do $$
declare t text;
begin
  foreach t in array array['todo_user_assigned_to', 'todo_department_assigned_to',
                           'todo_link_to_todo', 'todo_link_to_document'] loop
    execute format(
      'create or replace trigger touch_todo
       after insert or update or delete on production_manager.%I
       for each row execute function private.touch_todo()', t);
  end loop;
end $$;


create or replace function production_manager.can_edit(production_manager.todo)
returns boolean
language sql stable security invoker
set search_path = ''
as $$ select private.can_edit_todo($1.id) $$;

revoke execute on function production_manager.can_edit(production_manager.todo) from public;
grant execute on function production_manager.can_edit(production_manager.todo) to authenticated;