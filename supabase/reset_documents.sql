-- Puts Antigone's documents back to the samples, for tidying up the demo.
--
-- THIS DELETES EVERY DOCUMENT IN ANTIGONE, including your own and anything
-- visitors made, and it can't be undone. People, roles and logins stay. The
-- whole block succeeds or fails together.
--
-- The sample documents are the same as in seed.sql, so change both together.

do $reset$
declare
  v_production bigint;
  v_document   bigint;
  v_row        bigint;
  v_columns    bigint[];
  v_column     bigint;
  v_source_document bigint;
  v_source_row bigint;
  link         record;
  doc          jsonb;
  item         jsonb;
  c            int;
  r            int;
begin
  select id into strict v_production
  from production_manager.production where production_name = 'Antigone';

  -- Their departments, columns, rows, cells and shares go too ("on delete cascade").
  delete from production_manager.document where production_id = v_production;

  -- House inventory was made by Mr. Boddy, who has left. Databases set up before he
  -- was added to the samples don't have him yet.
  insert into production_manager."user" (user_name, first_name, last_name)
  values ('boddy', 'Mr.', 'Boddy')
  on conflict (user_name) do nothing;

  insert into production_manager.production_member (user_id, production_id, has_left)
  select id, v_production, true from production_manager."user" where user_name = 'boddy'
  on conflict do nothing;

  -- Each document lists its column titles, then its rows in the same order.
  -- "links" makes a row (counted from 1) show an item from an earlier document,
  -- so the cells they share are left blank. "shares" gives extra access to
  -- departments and people.
  for doc in select value from jsonb_array_elements($docs$[
    {"name": "Costume piece list", "department": "Costumes", "type": "Piece list", "creator": "peacock", "permission": "edit",
     "columns": ["Piece", "Quantity", "Character", "Source", "Return by", "Status"],
     "rows": [
       ["Linen tunic", "1", "Antigone", "Costume stock", "", "In progress"],
       ["Wool coat", "1", "Creon", "Props Co-op", "2026-12-14", "Confirmed"],
       ["Leather belt", "2", "Haemon", "Costume stock", "", "In hand"],
       ["Velvet cloak", "1", "Eurydice", "", "", "Draft"]]},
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
       ["Ceramic urn", "1", "Theatre stock", "Returned"],
       ["", "", "", ""]],
     "links": {"3": ["Scenic build list", "Wooden bench"]}},
    {"name": "House inventory", "department": "House", "type": "Piece list", "creator": "boddy", "permission": "edit",
     "columns": ["Piece", "Quantity", "Source", "Status"],
     "rows": [["Stanchions", "6", "Props Co-op", "Confirmed"]]},
    {"name": "Costume measurements", "department": "Costumes", "type": "Notes", "creator": "peacock", "permission": "none",
     "columns": ["Character", "Measurements", "Taken by"],
     "rows": [
       ["Antigone", "Bust 34, waist 27, height 5'6\"", "Mrs. Peacock"],
       ["Creon", "Chest 42, waist 36, height 6'0\"", "Mrs. Peacock"]]},
    {"name": "Audition notes", "department": "Exec", "type": "Notes", "creator": "green", "permission": "none",
     "columns": ["Role", "Note", "Reviewer"],
     "rows": [["Antigone", "Strong contender, callback scheduled", "Mr. Green"]]},
    {"name": "Fitting schedule", "department": "Costumes", "type": "Notes", "creator": "plum", "permission": "view",
     "columns": ["Character", "Fitting date", "Fitted by", "Ready", "Notes"],
     "rows": [
       ["", "2026-12-07", "Mrs. Peacock", "Done", "Hem is pinned. Bring the shoes to the next fitting."],
       ["", "2026-12-08", "Professor Plum", "In progress", "Sleeves need taking in before dress rehearsal."],
       ["Haemon", "2026-12-09", "Mrs. Peacock", "", ""]],
     "links": {"1": ["Costume measurements", "Antigone"], "2": ["Costume measurements", "Creon"]}},
    {"name": "Strike checklist", "department": null, "type": "Notes", "creator": "scarlet", "permission": "view",
     "columns": ["Piece", "Source", "Assigned to", "Packed", "Notes"],
     "rows": [
       ["", "", "Colonel Mustard", "", "Needs two people to carry."],
       ["", "", "Professor Plum", "Done", ""],
       ["", "", "Mrs. White", "", "Take the batteries out first."],
       ["Stage floor", "", "Colonel Mustard", "", "Sweep and mop once the set is out."]],
     "links": {"1": ["Scenic build list", "Wooden bench"], "2": ["Costume piece list", "Wool coat"], "3": ["Props list", "Brass lantern"]},
     "shares": {"departments": {"Scenic": "edit"}, "people": {"white": "edit"}}}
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

    for link in select * from jsonb_each(coalesce(doc->'links', '{}')) loop
      -- "strict" stops everything if the item isn't there.
      select r2.document_id, r2.id into strict v_source_document, v_source_row
      from production_manager.document d
      join production_manager.document_row r2 on r2.document_id = d.id
      join production_manager.document_column first on first.document_id = d.id and first.position = 1
      join production_manager.document_cell cell on cell.row_id = r2.id and cell.column_id = first.id
      where d.production_id = v_production and d.name = link.value->>0 and cell.value = link.value->>1;

      update production_manager.document_row
      set source_document_id = v_source_document, source_row_id = v_source_row
      where document_id = v_document and position = link.key::int;
    end loop;

    insert into production_manager.document_department_share
      (production_id, document_id, department_id, permission)
    select v_production, v_document, d.id, s.value
    from jsonb_each_text(coalesce(doc->'shares'->'departments', '{}')) s
    join production_manager.department d on d.department_name = s.key;

    insert into production_manager.document_user_share
      (production_id, document_id, user_id, permission)
    select v_production, v_document, u.id, s.value
    from jsonb_each_text(coalesce(doc->'shares'->'people', '{}')) s
    join production_manager."user" u on u.user_name = s.key;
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
    and (d.document_type in ('Piece list', 'Build list')
      -- Links only share columns that have a key.
      or d.name in ('Costume measurements', 'Fitting schedule', 'Strike checklist'));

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
    when 'assigned to' then 'person'
    when 'fitted by' then 'person'
    when 'fitting date' then 'date'
    when 'packed' then 'checkbox'
    when 'ready' then 'checkbox_progress'
    when 'notes' then 'long_text'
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
$reset$;

-- Expected: 9 documents, 41 columns, 22 rows, 103 cells.
select count(*) as documents,
  sum((select count(*) from production_manager.document_column c where c.document_id = d.id)) as columns,
  sum((select count(*) from production_manager.document_row r where r.document_id = d.id)) as rows,
  sum((select count(*) from production_manager.document_cell x where x.document_id = d.id)) as cells
from production_manager.document d
join production_manager.production p on p.id = d.production_id
where p.production_name = 'Antigone';
