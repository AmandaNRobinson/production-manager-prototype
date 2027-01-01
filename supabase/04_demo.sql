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

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'production_manager' loop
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


-- 0 also stops guests creating documents (see private.can_create_documents).
insert into production_manager.rank (rank_name, rank_level) values ('Guest', 0);

insert into production_manager.role (role_title, rank_id, department_id)
select 'Guest', id, null from production_manager.rank where rank_name = 'Guest';

insert into production_manager.production_role (production_id, role_id)
select p.id, r.id
from production_manager.production p, production_manager.role r
where p.production_name = 'Antigone' and r.role_title = 'Guest';

create function private.handle_new_account()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_guest      boolean := coalesce(new.is_anonymous, false);
  v_production bigint;
  v_user       bigint;
begin
  select id into strict v_production
  from production_manager.production where production_name = 'Antigone';

  insert into production_manager."user" (auth_id, user_name, first_name, last_name)
  values (
    new.id,
    'account-' || new.id,
    case when v_guest then 'Guest'
      else coalesce(nullif(trim(left(new.raw_user_meta_data ->> 'display_name', 40)), ''), 'New member')
    end,
    ''
  )
  returning id into v_user;

  insert into production_manager.production_member (user_id, production_id)
  values (v_user, v_production);

  insert into production_manager."position" (user_id, production_id, role_id)
  select v_user, v_production, id
  from production_manager.role
  where role_title = case when v_guest then 'Guest' else 'Costume Coordinator' end;

  return new;
end
$$;

create trigger on_account_created
after insert on auth.users
for each row execute function private.handle_new_account();
