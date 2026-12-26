-- Functions the app calls, then triggers. Run this after 02_access.sql.
--
-- Each one changes several tables, and saves everything or nothing (can_edit
-- only reads). They're "security invoker", so the policies still apply to the
-- person calling them.

-- Creates a document with its department and columns. The department can be null.
-- p_columns is a list in order:
--   [{"title": "Location", "field_key": "location", "type": "dropdown",
--     "options": ["Palace", "Upstage"]}, ...]
-- A column without a type is text.
create or replace function production_manager.create_document(
  p_production_id bigint,
  p_name text,
  p_document_type text,
  p_public_permission text,
  p_department text,
  p_columns jsonb
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_document_id bigint;
begin
  insert into production_manager.document
    (production_id, creator_id, name, document_type, public_permission)
  values (
    p_production_id, private.current_user_id(), p_name, p_document_type, p_public_permission
  )
  returning id into v_document_id;

  if p_department is not null then
    insert into production_manager.document_department (production_id, document_id, department_id)
    select p_production_id, v_document_id, pd.department_id
    from production_manager.production_department pd
    join production_manager.department d on d.id = pd.department_id
    where pd.production_id = p_production_id and d.department_name = p_department;
    if not found then
      raise exception 'No department called % in this production', p_department;
    end if;
  end if;

  insert into production_manager.document_column
    (production_id, document_id, column_title, field_key, column_type, options, position)
  select
    p_production_id, v_document_id, c.value ->> 'title', c.value ->> 'field_key',
    coalesce(c.value ->> 'type', 'text'), coalesce(c.value -> 'options', '[]'), c.position
  from jsonb_array_elements(p_columns) with ordinality as c (value, position);

  return v_document_id;
end;
$$;

revoke execute on function
  production_manager.create_document(bigint, text, text, text, text, jsonb)
from public;
grant execute on function
  production_manager.create_document(bigint, text, text, text, text, jsonb)
to authenticated;

-- Saves everything changed while editing a document, or nothing if any part
-- fails. p_changes has only what changed, and every part is optional:
--   {"name": "Props", "public_permission": "view",
--    "department": {"from": "Props", "to": "Scenic"}, (null means no department)
--    "deleted_rows": ["4"],
--    "new_columns": [{"id": "new-1", "title": "Notes", "type": "text", "options": []}],
--    "changed_columns": [{"id": "7", "type": "dropdown", "options": ["Palace"]}],
--    "new_rows": ["new-2"],
--    "linked_rows": [{"id": "new-3", "source_document": "1", "source_row": "2"}],
--    "cells": [{"row": "new-2", "column": "new-1", "value": "Fragile"}]}
create or replace function production_manager.save_document(p_document_id bigint, p_changes jsonb)
returns void
language plpgsql
security invoker -- run as the person calling it, so the policies still apply
set search_path = ''
as $$
declare
  v_production_id bigint;
  v_item jsonb;
  v_id bigint;
  v_real_ids jsonb := '{}'; -- temporary id -> real id, for new rows and columns
  v_updated int;
begin
  -- The policies would block the changes anyway, but some of them silently.
  if private.can_edit_document(p_document_id) is not true then
    raise exception 'You can''t edit this document' using errcode = '42501';
  end if;

  select production_id into v_production_id
  from production_manager.document
  where id = p_document_id;

  delete from production_manager.document_row
  where document_id = p_document_id
    and id in (select value::bigint from jsonb_array_elements_text(p_changes -> 'deleted_rows'));

  for v_item in select value from jsonb_array_elements(p_changes -> 'new_columns') loop
    insert into production_manager.document_column
      (production_id, document_id, column_title, column_type, options, position)
    values (
      v_production_id, p_document_id, v_item ->> 'title',
      coalesce(v_item ->> 'type', 'text'), coalesce(v_item -> 'options', '[]'),
      (select coalesce(max(position), 0) + 1
       from production_manager.document_column where document_id = p_document_id)
    )
    returning id into v_id;
    v_real_ids := v_real_ids || jsonb_build_object(v_item ->> 'id', v_id);
  end loop;

  for v_item in select value from jsonb_array_elements(p_changes -> 'changed_columns') loop
    update production_manager.document_column
    set column_type = v_item ->> 'type',
        options = v_item -> 'options'
    where id = (v_item ->> 'id')::bigint
      and document_id = p_document_id;
    if not found then
      raise exception 'That column no longer exists' using errcode = '23503';
    end if;
  end loop;

  for v_item in select value from jsonb_array_elements(p_changes -> 'new_rows') loop
    insert into production_manager.document_row (production_id, document_id, position)
    values (
      v_production_id, p_document_id,
      (select coalesce(max(position), 0) + 1
       from production_manager.document_row where document_id = p_document_id)
    )
    returning id into v_id;
    v_real_ids := v_real_ids || jsonb_build_object(v_item #>> '{}', v_id);
  end loop;

  -- Rows that link to a row in another document. That row keeps the values.
  for v_item in select value from jsonb_array_elements(p_changes -> 'linked_rows') loop
    insert into production_manager.document_row
      (production_id, document_id, position, source_document_id, source_row_id)
    values (
      v_production_id, p_document_id,
      (select coalesce(max(position), 0) + 1
       from production_manager.document_row where document_id = p_document_id),
      (v_item ->> 'source_document')::bigint,
      (v_item ->> 'source_row')::bigint
    )
    returning id into v_id;
    v_real_ids := v_real_ids || jsonb_build_object(v_item ->> 'id', v_id);
  end loop;

  insert into production_manager.document_cell
    (production_id, document_id, row_id, column_id, value)
  select
    v_production_id,
    p_document_id,
    coalesce(v_real_ids ->> (c ->> 'row'), c ->> 'row')::bigint,
    coalesce(v_real_ids ->> (c ->> 'column'), c ->> 'column')::bigint,
    c ->> 'value'
  from jsonb_array_elements(p_changes -> 'cells') as c
  on conflict (production_id, document_id, column_id, row_id)
    do update set value = excluded.value;

  -- Access changes go last, because they can take away this person's own access.
  if p_changes -> 'department' ->> 'to' is not null then
    insert into production_manager.document_department (production_id, document_id, department_id)
    select v_production_id, p_document_id, pd.department_id
    from production_manager.production_department pd
    join production_manager.department d on d.id = pd.department_id
    where pd.production_id = v_production_id
      and d.department_name = p_changes -> 'department' ->> 'to'
    on conflict do nothing;
    if not exists (
      select 1
      from production_manager.document_department dd
      join production_manager.department d on d.id = dd.department_id
      where dd.document_id = p_document_id
        and d.department_name = p_changes -> 'department' ->> 'to'
    ) then
      raise exception 'No department called % in this production', p_changes -> 'department' ->> 'to';
    end if;
  end if;

  -- One statement, so both parts are checked against the access they had before.
  with moved as (
    delete from production_manager.document_department dd
    using production_manager.department d
    where dd.document_id = p_document_id
      and d.id = dd.department_id
      and d.department_name = p_changes -> 'department' ->> 'from'
      and d.department_name is distinct from p_changes -> 'department' ->> 'to'
  ),
  updated as (
    update production_manager.document
    set name = coalesce(p_changes ->> 'name', name),
        public_permission = coalesce(p_changes ->> 'public_permission', public_permission)
    where id = p_document_id
    returning 1
  )
  select count(*) into v_updated from updated;

  if v_updated = 0 then
    raise exception 'You can''t edit this document' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function production_manager.save_document(bigint, jsonb) from public;
grant execute on function production_manager.save_document(bigint, jsonb) to authenticated;

-- Adds "can_edit" to documents, for the person asking. Because it takes a
-- document as its input, the API lets you select it like a column.
create or replace function production_manager.can_edit(production_manager.document)
returns boolean
language sql stable
security invoker
set search_path = ''
as $$
  select private.can_edit_document($1.id)
$$;

revoke execute on function production_manager.can_edit(production_manager.document) from public;
grant execute on function production_manager.can_edit(production_manager.document) to authenticated;

-- How many rows link to one row, or to anything in a document if no row is
-- given. It counts links in documents the person can't open too, but returns
-- only the number.
create or replace function production_manager.count_links(p_document_id bigint, p_row_id bigint default null)
returns bigint
language sql stable security definer
set search_path = ''
as $$
  select count(*)
  from production_manager.document_row l
  where l.source_document_id = p_document_id
    and private.can_view_document(p_document_id)
    and case
      when p_row_id is null then l.document_id <> p_document_id -- deleting the whole document
      else l.source_row_id = p_row_id                           -- deleting one row
    end
$$;

revoke execute on function production_manager.count_links(bigint, bigint) from public;
grant execute on function production_manager.count_links(bigint, bigint) to authenticated;

-- For each row in a document, how many links to it are in documents the person
-- can't open. It returns only the numbers, never which documents they are.
create or replace function production_manager.hidden_links(p_document_id bigint)
returns table (row_id bigint, links bigint)
language sql stable security definer
set search_path = ''
as $$
  select l.source_row_id, count(*)
  from production_manager.document_row l
  where l.source_document_id = p_document_id
    and private.can_view_document(p_document_id)
    and not private.can_view_document(l.document_id)
  group by l.source_row_id
$$;

revoke execute on function production_manager.hidden_links(bigint) from public;
grant execute on function production_manager.hidden_links(bigint) to authenticated;

-- Triggers: the database runs these by itself -------------------------------

-- Marks someone's account as deleted when their login is deleted, which clears
-- auth_id. Linking them to a login again undoes it.
create or replace function private.track_account()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.account_deleted := new.auth_id is null;
  return new;
end;
$$;

create or replace trigger track_account
before update of auth_id on production_manager."user"
for each row when (old.auth_id is distinct from new.auth_id)
execute function private.track_account();

-- Updates last_edited when a document's own details change.
create or replace function private.set_last_edited()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.last_edited := now();
  return new;
end;
$$;

create or replace trigger set_last_edited
before update on production_manager.document
for each row when (
  (old.name, old.document_type, old.public_permission)
  is distinct from (new.name, new.document_type, new.public_permission)
)
execute function private.set_last_edited();

-- Updates it when anything inside the document changes. "security definer" lets
-- it set last_edited, which people can't change themselves.
create or replace function private.touch_document()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old is not distinct from new then
    return null; -- saved again without a change
  end if;
  update production_manager.document
  set last_edited = now()
  where id = coalesce(new.document_id, old.document_id)
    and last_edited < now(); -- once is enough for each save
  return null;
end;
$$;

revoke execute on function private.touch_document() from public;

do $$
declare t text;
begin
  foreach t in array array['document_row', 'document_column', 'document_cell', 'document_department'] loop
    execute format(
      'create or replace trigger touch_document
       after insert or update or delete on production_manager.%I
       for each row execute function private.touch_document()', t);
  end loop;
end $$;
