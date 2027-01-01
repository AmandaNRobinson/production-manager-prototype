-- For a database set up before preferences were saved to people's accounts. Run
-- this once. New projects don't need it, and running it twice is safe.
--
-- It all succeeds or fails together. It only adds a table, so nothing you
-- already have changes.

begin;

-- 1. The table. ---------------------------------------------------------------

create table if not exists production_manager.user_preference (
  user_id bigint not null,
  -- Such as "theme", or "view:1:borrowing:status" for a page in production 1.
  name text not null,
  value jsonb not null,
  primary key (user_id, name),
  constraint user_preference_user_fkey foreign key (user_id)
    references production_manager."user" (id) on delete cascade
);

-- 2. Who can use it: only the person the preferences belong to. ---------------

alter table production_manager.user_preference enable row level security;

grant select, insert, update, delete
  on production_manager.user_preference to authenticated;

drop policy if exists "Manage your own preferences" on production_manager.user_preference;
create policy "Manage your own preferences"
on production_manager.user_preference for all to authenticated
using (user_id = (select private.current_user_id()))
with check (user_id = (select private.current_user_id()));

-- 3. If 04_demo.sql was run, give this table its rules for guests too. ---------

do $$
begin
  if to_regprocedure('private.is_guest()') is null then return; end if;

  drop policy if exists "Guests cannot add" on production_manager.user_preference;
  drop policy if exists "Guests cannot change" on production_manager.user_preference;
  drop policy if exists "Guests cannot delete" on production_manager.user_preference;

  create policy "Guests cannot add" on production_manager.user_preference
    as restrictive for insert to authenticated
    with check (not (select private.is_guest()));
  create policy "Guests cannot change" on production_manager.user_preference
    as restrictive for update to authenticated
    using (not (select private.is_guest()));
  create policy "Guests cannot delete" on production_manager.user_preference
    as restrictive for delete to authenticated
    using (not (select private.is_guest()));
end $$;

commit;
