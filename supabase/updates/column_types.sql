-- Gives every column a type, such as number or dropdown. Run this once on a
-- database that was set up before column types existed, then run
-- 03_functions.sql again. New projects don't need it.
--
-- It all succeeds or fails together. Running it twice stops with an "already
-- exists" error and changes nothing.

begin;

alter table production_manager.document_column
  add column column_type text not null default 'text'
    constraint document_column_type_check
    check (column_type in ('text', 'long_text', 'number', 'date', 'dropdown',
                           'checkbox', 'checkbox_progress', 'person')),
  -- The choices in a dropdown, in order: ["Palace", "Upstage"]
  add column options jsonb not null default '[]'
    constraint document_column_options_check
    check (jsonb_typeof(options) = 'array');

-- Until now, the app worked out the type from field_key, or from the title of
-- columns without one. Save what it would have picked.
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
where field_key is not null
  or lower(trim(column_title)) in ('character', 'source', 'location', 'scene', 'owner');

update production_manager.document_column
set options = '["Draft", "In progress", "Confirmed", "In hand", "Returned"]'
where field_key = 'status';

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
where c.column_type = 'dropdown'
  and c.field_key is distinct from 'status';

commit;

-- Tells the API about the new columns right away.
notify pgrst, 'reload schema';
