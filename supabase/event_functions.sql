-- Functions for events. Run this after 03_functions.sql.

-- Creates an event with its departments, invitees and extra editors. Like the
-- functions in 03_functions.sql, it saves everything or nothing.
--
-- p_departments is what the event belongs to. An empty list means the full
-- production: ["Costumes", "Scenic"]
-- p_people is who is invited, by user id: [4, 5]
-- p_invited_departments is for inviting whole departments. rank_id is the lowest
-- rank it's for, and leaving it out means everyone:
--   [{"name": "Costumes"}, {"name": "Scenic", "rank_id": 2}]
-- p_editors is who can edit it besides the creator and Exec, by user id: [6]
create or replace function production_manager.create_event(
  p_production_id bigint,
  p_title text,
  p_start_time timestamptz,
  p_end_time timestamptz,
  p_location text,
  p_event_type text,
  p_departments jsonb default '[]',
  p_people jsonb default '[]',
  p_invited_departments jsonb default '[]',
  p_editors jsonb default '[]'
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_event_id bigint;
begin
  insert into production_manager.event
    (production_id, creator_id, title, start_time, end_time, location, event_type)
  values (
    p_production_id, private.current_user_id(),
    p_title, p_start_time, p_end_time, p_location, p_event_type
  )
  returning id into v_event_id;

  -- Everything else is saved the same way for a new event as for an old one.
  perform production_manager.update_event(
    v_event_id, p_title, p_start_time, p_end_time, p_location, p_event_type,
    p_departments, p_people, p_invited_departments, p_editors
  );

  return v_event_id;
end;
$$;

revoke execute on function production_manager.create_event(
  bigint, text, timestamptz, timestamptz, text, text, jsonb, jsonb, jsonb, jsonb
) from public;
grant execute on function production_manager.create_event(
  bigint, text, timestamptz, timestamptz, text, text, jsonb, jsonb, jsonb, jsonb
) to authenticated;

-- Saves everything on the event form, or nothing if any part fails. It takes the
-- same details as create_event, and each list replaces the one the event had.
-- p_editors is ignored unless the person is the creator or in Exec, because
-- nobody else can choose who edits an event.
create or replace function production_manager.update_event(
  p_event_id bigint,
  p_title text,
  p_start_time timestamptz,
  p_end_time timestamptz,
  p_location text,
  p_event_type text,
  p_departments jsonb default '[]',
  p_people jsonb default '[]',
  p_invited_departments jsonb default '[]',
  p_editors jsonb default '[]'
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_production_id bigint;
  v_missing text;
begin
  -- The policies would block the changes anyway, but some of them silently.
  if private.can_edit_event(p_event_id) is not true then
    raise exception 'You can''t edit this event' using errcode = '42501';
  end if;

  update production_manager.event
  set title = p_title,
      start_time = p_start_time,
      end_time = p_end_time,
      location = p_location,
      event_type = p_event_type
  where id = p_event_id
  returning production_id into v_production_id;

  select wanted.name into v_missing
  from (
    select value as name from jsonb_array_elements_text(p_departments)
    union
    select value ->> 'name' from jsonb_array_elements(p_invited_departments)
  ) wanted
  where not exists (
    select 1
    from production_manager.production_department pd
    join production_manager.department d on d.id = pd.department_id
    where pd.production_id = v_production_id and d.department_name = wanted.name
  )
  limit 1;
  if found then
    raise exception 'No department called % in this production', v_missing using errcode = '23503';
  end if;

  -- The departments it belongs to.
  delete from production_manager.event_department ed
  using production_manager.department d
  where ed.event_id = p_event_id
    and d.id = ed.department_id
    and d.department_name not in (select value from jsonb_array_elements_text(p_departments));

  insert into production_manager.event_department (production_id, event_id, department_id)
  select v_production_id, p_event_id, pd.department_id
  from production_manager.production_department pd
  join production_manager.department d on d.id = pd.department_id
  where pd.production_id = v_production_id
    and d.department_name in (select value from jsonb_array_elements_text(p_departments))
  on conflict do nothing;

  -- The people invited. The foreign keys reject anyone outside the production.
  -- Whoever was already invited isn't touched, so date_assigned stays the same.
  delete from production_manager.event_user_assigned_to
  where event_id = p_event_id
    and user_id not in (select value::bigint from jsonb_array_elements_text(p_people));

  insert into production_manager.event_user_assigned_to (production_id, event_id, user_id)
  select v_production_id, p_event_id, value::bigint
  from jsonb_array_elements_text(p_people)
  on conflict do nothing;

  -- The departments invited.
  delete from production_manager.event_department_assigned_to a
  using production_manager.department d
  where a.event_id = p_event_id
    and d.id = a.department_id
    and d.department_name not in (
      select value ->> 'name' from jsonb_array_elements(p_invited_departments)
    );

  insert into production_manager.event_department_assigned_to as a
    (production_id, event_id, department_id, rank_id)
  select v_production_id, p_event_id, pd.department_id, (i.value ->> 'rank_id')::bigint
  from jsonb_array_elements(p_invited_departments) as i
  join production_manager.department d on d.department_name = i.value ->> 'name'
  join production_manager.production_department pd
    on pd.department_id = d.id and pd.production_id = v_production_id
  on conflict (event_id, department_id)
    do update set rank_id = excluded.rank_id
    where a.rank_id is distinct from excluded.rank_id;

  if private.can_manage_event(p_event_id) then
    delete from production_manager.event_user_share
    where event_id = p_event_id
      and permission = 'edit'
      and user_id not in (select value::bigint from jsonb_array_elements_text(p_editors));

    insert into production_manager.event_user_share as s
      (production_id, event_id, user_id, permission)
    select v_production_id, p_event_id, value::bigint, 'edit'
    from jsonb_array_elements_text(p_editors)
    on conflict (production_id, event_id, user_id)
      do update set permission = 'edit'
      where s.permission <> 'edit';
  end if;
end;
$$;

revoke execute on function production_manager.update_event(
  bigint, text, timestamptz, timestamptz, text, text, jsonb, jsonb, jsonb, jsonb
) from public;
grant execute on function production_manager.update_event(
  bigint, text, timestamptz, timestamptz, text, text, jsonb, jsonb, jsonb, jsonb
) to authenticated;

-- Add "can_edit" and "can_manage" to events, for the person asking. As with
-- documents, the API lets you select them like columns.
create or replace function production_manager.can_edit(production_manager.event)
returns boolean
language sql stable security invoker
set search_path = ''
as $$ select private.can_edit_event($1.id) $$;

revoke execute on function production_manager.can_edit(production_manager.event) from public;
grant execute on function production_manager.can_edit(production_manager.event) to authenticated;

create or replace function production_manager.can_manage(production_manager.event)
returns boolean
language sql stable security invoker
set search_path = ''
as $$ select private.can_manage_event($1.id) $$;

revoke execute on function production_manager.can_manage(production_manager.event) from public;
grant execute on function production_manager.can_manage(production_manager.event) to authenticated;

-- Tells the Supabase API to look at the functions again.
notify pgrst, 'reload schema';
