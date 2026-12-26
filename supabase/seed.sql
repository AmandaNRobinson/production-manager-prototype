-- Sample data for the production_manager schema, taken from lib/state.js.
-- Run it once in the Supabase SQL Editor, after files 01 to 03. The whole block succeeds or fails
-- together, and it stops without changing anything if Antigone already exists.

do $seed$
declare
  v_production bigint;
  v_document   bigint;
  v_row        bigint;
  v_columns    bigint[];
  v_column     bigint;
  doc          jsonb;
  item         jsonb;
  c            int;
  r            int;
begin
  if exists (select 1 from production_manager.production where production_name = 'Antigone') then
    raise exception 'Antigone already exists, so nothing was added.';
  end if;

  insert into production_manager.production (production_name, end_date)
  values ('Antigone', '2026-12-12')
  returning id into v_production;

  insert into production_manager.department (department_name)
  values ('Exec'), ('Costumes'), ('Lighting'), ('Scenic'), ('Props'), ('House');

  insert into production_manager.production_department (production_id, department_id)
  select v_production, id from production_manager.department;

  -- A higher rank_level means more senior.
  insert into production_manager.rank (rank_name, rank_level)
  values ('Coordinator', 1), ('Designer', 2), ('Executive', 3);

  insert into production_manager.role (role_title, rank_id, department_id)
  select v.title, k.id, d.id
  from (values
    ('Stage Manager',       'Executive',   'Exec'),
    ('Producer',            'Executive',   'Exec'),
    ('Costume Designer',    'Designer',    'Costumes'),
    ('Costume Coordinator', 'Coordinator', 'Costumes'),
    ('Lighting Designer',   'Designer',    'Lighting'),
    ('Scenic Coordinator',  'Coordinator', 'Scenic')
  ) as v (title, rank_name, department_name)
  join production_manager.rank k on k.rank_name = v.rank_name
  join production_manager.department d on d.department_name = v.department_name;

  insert into production_manager.production_role (production_id, role_id)
  select v_production, id from production_manager.role;

  insert into production_manager."user" (user_name, first_name, last_name)
  values
    ('scarlet', 'Miss',      'Scarlet'),
    ('green',   'Mr.',       'Green'),
    ('peacock', 'Mrs.',      'Peacock'),
    ('plum',    'Professor', 'Plum'),
    ('white',   'Mrs.',      'White'),
    ('mustard', 'Colonel',   'Mustard');

  insert into production_manager.production_member (user_id, production_id)
  select id, v_production from production_manager."user";

  insert into production_manager."position" (user_id, production_id, role_id)
  select u.id, v_production, r2.id
  from (values
    ('scarlet', 'Stage Manager'),
    ('green',   'Producer'),
    ('peacock', 'Costume Designer'),
    ('plum',    'Costume Coordinator'),
    ('white',   'Lighting Designer'),
    ('mustard', 'Scenic Coordinator')
  ) as v (user_name, role_title)
  join production_manager."user" u on u.user_name = v.user_name
  join production_manager.role r2 on r2.role_title = v.role_title;

  -- Each document lists its column titles, then its rows in the same order.
  for doc in select value from jsonb_array_elements($docs$[
    {"name": "Costume piece list", "department": "Costumes", "type": "Piece list", "creator": "peacock", "permission": "edit",
     "columns": ["Piece", "Quantity", "Character", "Source", "Return by", "Status"],
     "rows": [
       ["Linen tunic", "1", "Antigone", "Costume stock", "", "In progress"],
       ["Wool coat", "1", "Creon", "Props Co-op", "2026-12-14", "Confirmed"],
       ["Leather belt", "2", "Haemon", "Costume stock", "", "In hand"]]},
    {"name": "Scenic build list", "department": "Scenic", "type": "Build list", "creator": "mustard", "permission": "edit",
     "columns": ["Piece", "Quantity", "Location", "Source", "Status"],
     "rows": [
       ["Wooden bench", "1", "Palace", "Props Co-op", "Confirmed"],
       ["Stone columns", "2", "Upstage", "Scene Shop", "In progress"],
       ["Velvet drape", "1", "Upstage", "Scene Shop", "In hand"]]},
    {"name": "Rehearsal notes", "department": "Exec", "type": "Notes", "creator": "green", "permission": "edit",
     "columns": ["Scene", "Note", "Owner"],
     "rows": [["Prologue", "Check entrance timing", "Mr. Green"]]},
    {"name": "Props list", "department": "Props", "type": "Piece list", "creator": "scarlet", "permission": "edit",
     "columns": ["Piece", "Quantity", "Source", "Status"],
     "rows": [
       ["Brass lantern", "2", "Props Co-op", "In hand"],
       ["Ceramic urn", "1", "Theatre stock", "Returned"]]},
    {"name": "House inventory", "department": "House", "type": "Piece list", "creator": "green", "permission": "edit",
     "columns": ["Piece", "Quantity", "Source", "Status"],
     "rows": [["Stanchions", "6", "Props Co-op", "Confirmed"]]},
    {"name": "Costume measurements", "department": "Costumes", "type": "Notes", "creator": "peacock", "permission": "none",
     "columns": ["Character", "Measurements", "Taken by"],
     "rows": [
       ["Antigone", "Bust 34, waist 27, height 5'6\"", "Mrs. Peacock"],
       ["Creon", "Chest 42, waist 36, height 6'0\"", "Mrs. Peacock"]]},
    {"name": "Audition notes", "department": "Exec", "type": "Notes", "creator": "green", "permission": "none",
     "columns": ["Role", "Note", "Reviewer"],
     "rows": [["Antigone", "Strong contender, callback scheduled", "Mr. Green"]]}
  ]$docs$::jsonb)
  loop
    insert into production_manager.document
      (production_id, creator_id, name, public_permission, document_type)
    select v_production, u.id, doc->>'name', doc->>'permission', doc->>'type'
    from production_manager."user" u
    where u.user_name = doc->>'creator'
    returning id into strict v_document;

    insert into production_manager.document_department (production_id, document_id, department_id)
    select v_production, v_document, d.id
    from production_manager.department d
    where d.department_name = doc->>'department';

    v_columns := '{}';
    for c in 0 .. jsonb_array_length(doc->'columns') - 1 loop
      insert into production_manager.document_column
        (document_id, production_id, column_title, position)
      values (v_document, v_production, doc->'columns'->>c, c + 1)
      returning id into v_column;
      v_columns := v_columns || v_column;
    end loop;

    for r in 0 .. jsonb_array_length(doc->'rows') - 1 loop
      item := doc->'rows'->r;
      insert into production_manager.document_row (production_id, document_id, position)
      values (v_production, v_document, r + 1)
      returning id into v_row;

      for c in 0 .. jsonb_array_length(item) - 1 loop
        insert into production_manager.document_cell
          (production_id, document_id, column_id, row_id, value)
        values (v_production, v_document, v_columns[c + 1], v_row, item->>c);
      end loop;
    end loop;
  end loop;

  -- Name the special columns, so the app recognizes them.
  update production_manager.document_column c
  set field_key = case c.column_title
    when 'Piece' then 'piece'
    when 'Quantity' then 'quantity'
    when 'Character' then 'character'
    when 'Location' then 'location'
    when 'Source' then 'source'
    when 'Return by' then 'returnBy'
    when 'Status' then 'status'
  end
  from production_manager.document d
  where d.id = c.document_id
    and d.production_id = v_production
    and d.document_type in ('Piece list', 'Build list');

  -- Piece lists also track when things were returned.
  insert into production_manager.document_column
    (document_id, production_id, column_title, position, field_key)
  select d.id, d.production_id, 'Date returned', max(c.position) + 1, 'returnedOn'
  from production_manager.document d
  join production_manager.document_column c on c.document_id = d.id
  where d.production_id = v_production and d.document_type = 'Piece list'
  group by d.id, d.production_id;

  insert into production_manager.document_cell
    (production_id, document_id, column_id, row_id, value)
  select piece.production_id, piece.document_id, returned.id, piece.row_id, '2026-11-20'
  from production_manager.document_cell piece
  join production_manager.document_column returned
    on returned.document_id = piece.document_id and returned.field_key = 'returnedOn'
  where piece.production_id = v_production and piece.value = 'Ceramic urn';

  -- Give each column its type.
  update production_manager.document_column
  set column_type = case coalesce(field_key, lower(trim(column_title)))
    when 'quantity' then 'number'
    when 'returnBy' then 'date'
    when 'returnedOn' then 'date'
    when 'status' then 'dropdown'
    when 'character' then 'dropdown'
    when 'source' then 'dropdown'
    when 'location' then 'dropdown'
    when 'scene' then 'dropdown'
    when 'owner' then 'person'
    else 'text'
  end
  where production_id = v_production;

  update production_manager.document_column
  set options = '["Draft", "In progress", "Confirmed", "In hand", "Returned"]'
  where production_id = v_production and field_key = 'status';

  -- The other dropdowns start with the values already used for the same field, in
  -- this document or in any that isn't private. Private values stay private.
  update production_manager.document_column c
  set options = (
    select coalesce(jsonb_agg(v.value order by v.value), '[]')
    from (
      select distinct trim(cell.value) as value
      from production_manager.document_column other
      join production_manager.document d on d.id = other.document_id
      join production_manager.document_cell cell
        on cell.column_id = other.id and cell.document_id = other.document_id
      where other.production_id = c.production_id
        and other.column_type = 'dropdown'
        and coalesce(other.field_key, lower(trim(other.column_title)))
          = coalesce(c.field_key, lower(trim(c.column_title)))
        and (other.document_id = c.document_id or d.public_permission <> 'none')
        and trim(cell.value) <> ''
    ) v
  )
  where c.production_id = v_production
    and c.column_type = 'dropdown'
    and c.field_key is distinct from 'status';
end
$seed$;

-- Row counts. Expected: 1, 6, 6, 6, 7, 31, 13, 58.
select
  (select count(*) from production_manager.production)      as productions,
  (select count(*) from production_manager.department)      as departments,
  (select count(*) from production_manager.role)            as roles,
  (select count(*) from production_manager."user")          as users,
  (select count(*) from production_manager.document)        as documents,
  (select count(*) from production_manager.document_column) as columns,
  (select count(*) from production_manager.document_row)    as rows,
  (select count(*) from production_manager.document_cell)   as cells;
