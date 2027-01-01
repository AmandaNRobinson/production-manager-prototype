-- Makes guests view-only however they log in, along with members who don't have a
-- position yet. Before this, both could change documents that everyone can edit
-- if they logged in with an email and password. Running it twice is safe.
--
-- It all succeeds or fails together. It changes rules, not your data.

begin;

-- 1. Who counts as a guest. ---------------------------------------------------

-- Who can only look around: anyone who clicked "Continue as guest", and anyone
-- without a role above Guest (rank_level 0). That includes members who haven't
-- been given a position yet.
create or replace function private.is_guest()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select is_anonymous from auth.users where id = (select auth.uid())),
    true -- if in doubt, treat them as a guest
  )
  or not exists (
    select 1
    from production_manager."position" p
    join production_manager.role r on r.id = p.role_id
    join production_manager.rank k on k.id = r.rank_id
    where p.user_id = (select private.current_user_id())
      and k.rank_level > 0
  )
$$;

revoke execute on function private.is_guest() from public;
grant execute on function private.is_guest() to authenticated;

-- 2. Guests can't add, change or delete anything, in any table. ---------------

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'production_manager' loop
    execute format('drop policy if exists "Guests cannot add" on production_manager.%I', t.tablename);
    execute format('drop policy if exists "Guests cannot change" on production_manager.%I', t.tablename);
    execute format('drop policy if exists "Guests cannot delete" on production_manager.%I', t.tablename);
    execute format('create policy "Guests cannot add" on production_manager.%I
      as restrictive for insert to authenticated
      with check (not (select private.is_guest()))', t.tablename);
    execute format('create policy "Guests cannot change" on production_manager.%I
      as restrictive for update to authenticated
      using (not (select private.is_guest()))', t.tablename);
    execute format('create policy "Guests cannot delete" on production_manager.%I
      as restrictive for delete to authenticated
      using (not (select private.is_guest()))', t.tablename);
  end loop;
end $$;

commit;
