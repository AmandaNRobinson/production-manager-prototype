-- For a database set up before December 28, 2026. Makes a document's id its whole
-- primary key, so production_id is just a foreign key. New projects don't need it.
--
-- Other tables have foreign keys that rely on the old primary key, so this removes
-- them, changes the key, then puts them back exactly as they were. No rows change.
-- It all succeeds or fails together, and running it twice is safe.

do $$
declare
  v_keys jsonb;
  v_key jsonb;
begin
  -- Makes Postgres write full table names in the definitions saved below.
  perform set_config('search_path', '', true);

  if exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'production_manager.document'::regclass
      and contype = 'p' and cardinality(conkey) = 1
  ) then
    raise notice 'Already done.';
    return;
  end if;

  -- Remember every foreign key that points to document.
  select jsonb_agg(jsonb_build_object(
    'table', conrelid::regclass::text,
    'name', conname,
    'definition', pg_get_constraintdef(oid)))
  into v_keys
  from pg_catalog.pg_constraint
  where contype = 'f' and confrelid = 'production_manager.document'::regclass;

  for v_key in select * from jsonb_array_elements(coalesce(v_keys, '[]')) loop
    execute format('alter table %s drop constraint %I', v_key->>'table', v_key->>'name');
  end loop;

  -- The foreign keys use both columns, so the pair needs its own unique constraint.
  alter table production_manager.document
    drop constraint document_pkey,
    add constraint document_pkey primary key (id),
    add constraint document_id_production_id_key unique (id, production_id);

  for v_key in select * from jsonb_array_elements(coalesce(v_keys, '[]')) loop
    execute format('alter table %s add constraint %I %s',
      v_key->>'table', v_key->>'name', v_key->>'definition');
  end loop;
end $$;

-- Tells the Supabase API to look at the tables again.
notify pgrst, 'reload schema';
