-- For a database where the event tables already exist, but not their access
-- rules. Run this, then all of event_functions.sql. New projects don't need it,
-- and running it twice is safe.
--
-- It all succeeds or fails together. No rows change, but it stops if an event
-- already breaks one of the rules, such as inviting someone outside its
-- production.

begin;

-- 1. The one new table: who can edit an event besides its creator and Exec. ----

create table if not exists production_manager.event_user_share (
  production_id bigint not null,
  event_id bigint not null,
  user_id bigint not null,
  permission text not null default 'view' constraint event_user_share_permission_check
    check (permission in ('view', 'edit')),
  primary key (production_id, event_id, user_id)
);

-- 2. Replace the foreign keys, so they check the production and have the right
-- delete rules. ----------------------------------------------------------------

do $$
declare c record;
begin
  for c in
    select conrelid::regclass as table_name, conname from pg_constraint
    where contype = 'f' and conrelid in (
      select format('production_manager.%I', t)::regclass
      from unnest(array['event', 'event_department', 'event_user_assigned_to', 'event_department_assigned_to', 'event_user_share']) t)
  loop
    execute format('alter table %s drop constraint %I', c.table_name, c.conname);
  end loop;
end $$;

alter table production_manager.event_user_assigned_to alter column production_id set not null;
alter table production_manager.event drop constraint if exists event_id_production_id_key;
alter table production_manager.event
  add constraint event_id_production_id_key unique (id, production_id);

alter table production_manager.event
  add constraint event_production_fkey foreign key (production_id)
    references production_manager.production (id) on delete cascade,
  add constraint event_creator_fkey foreign key (creator_id, production_id)
    references production_manager.production_member (user_id, production_id);

alter table production_manager.event_department
  add constraint event_department_event_fkey foreign key (event_id, production_id)
    references production_manager.event (id, production_id) on delete cascade,
  add constraint event_department_department_fkey foreign key (production_id, department_id)
    references production_manager.production_department (production_id, department_id) on delete cascade;

alter table production_manager.event_user_assigned_to
  add constraint event_user_assigned_to_event_fkey foreign key (event_id, production_id)
    references production_manager.event (id, production_id) on delete cascade,
  add constraint event_user_assigned_to_member_fkey foreign key (user_id, production_id)
    references production_manager.production_member (user_id, production_id) on delete cascade;

alter table production_manager.event_department_assigned_to
  add constraint event_department_assigned_to_event_fkey foreign key (event_id, production_id)
    references production_manager.event (id, production_id) on delete cascade,
  add constraint event_department_assigned_to_department_fkey foreign key (production_id, department_id)
    references production_manager.production_department (production_id, department_id) on delete cascade,
  add constraint event_department_assigned_to_rank_fkey foreign key (rank_id)
    references production_manager.rank (id) on delete cascade;

alter table production_manager.event_user_share
  add constraint event_user_share_event_fkey foreign key (event_id, production_id)
    references production_manager.event (id, production_id) on delete cascade,
  add constraint event_user_share_member_fkey foreign key (user_id, production_id)
    references production_manager.production_member (user_id, production_id) on delete cascade;

-- 3. Access --------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['event', 'event_department', 'event_user_assigned_to', 'event_department_assigned_to', 'event_user_share'] loop
    execute format('alter table production_manager.%I enable row level security', t);
    execute format('revoke all on production_manager.%I from anon, authenticated', t);
    execute format('grant select on production_manager.%I to authenticated', t);
  end loop;
end $$;

-- Events. As with documents, nobody can change who created one.
grant insert, delete on
  production_manager.event,
  production_manager.event_department,
  production_manager.event_user_assigned_to,
  production_manager.event_department_assigned_to,
  production_manager.event_user_share
to authenticated;
grant update (title, start_time, end_time, location, event_type)
  on production_manager.event to authenticated;
grant update (rank_id)
  on production_manager.event_department_assigned_to to authenticated;
grant update (permission)
  on production_manager.event_user_share to authenticated;

-- The creator and Exec can choose who else edits an event.
create or replace function private.can_manage_event(p_event_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from production_manager.event e
    join production_manager.production_member m
      on m.production_id = e.production_id
     and m.user_id = (select private.current_user_id())
     and not m.has_left
    where e.id = p_event_id
      and (
        e.creator_id = m.user_id
        or exists (
          select 1
          from production_manager."position" p
          join production_manager.role r on r.id = p.role_id
          join production_manager.department dep on dep.id = r.department_id
          where p.user_id = m.user_id
            and p.production_id = e.production_id
            and dep.department_name = 'Exec'
        )
      )
  )
$$;

revoke execute on function private.can_manage_event(bigint) from public;
grant execute on function private.can_manage_event(bigint) to authenticated;

-- They can also change or delete it, and so can anyone they share it with.
create or replace function private.can_edit_event(p_event_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.can_manage_event(p_event_id) or exists (
    select 1
    from production_manager.event_user_share us
    where us.event_id = p_event_id
      and us.user_id = (select private.current_user_id())
      and us.permission = 'edit'
      and private.is_production_member(us.production_id)
  )
$$;

revoke execute on function private.can_edit_event(bigint) from public;
grant execute on function private.can_edit_event(bigint) to authenticated;

drop policy if exists "Read events in your productions" on production_manager.event;
create policy "Read events in your productions"
on production_manager.event for select to authenticated
using (private.is_production_member(production_id));

-- The same people who can create documents: anyone with a role, except guests.
drop policy if exists "Create events if you have a role" on production_manager.event;
create policy "Create events if you have a role"
on production_manager.event for insert to authenticated
with check (
  creator_id = (select private.current_user_id())
  and private.can_create_documents(production_id)
);

drop policy if exists "Edit events you can edit" on production_manager.event;
create policy "Edit events you can edit"
on production_manager.event for update to authenticated
using (private.can_edit_event(id))
with check (private.can_edit_event(id));

drop policy if exists "Delete events you can edit" on production_manager.event;
create policy "Delete events you can edit"
on production_manager.event for delete to authenticated
using (private.can_edit_event(id));

drop policy if exists "Read departments of events" on production_manager.event_department;
create policy "Read departments of events"
on production_manager.event_department for select to authenticated
using (private.is_production_member(production_id));

drop policy if exists "Edit departments of events you can edit" on production_manager.event_department;
create policy "Edit departments of events you can edit"
on production_manager.event_department for all to authenticated
using (private.can_edit_event(event_id))
with check (private.can_edit_event(event_id));

drop policy if exists "Read people invited to events" on production_manager.event_user_assigned_to;
create policy "Read people invited to events"
on production_manager.event_user_assigned_to for select to authenticated
using (private.is_production_member(production_id));

drop policy if exists "Edit people invited to events you can edit" on production_manager.event_user_assigned_to;
create policy "Edit people invited to events you can edit"
on production_manager.event_user_assigned_to for all to authenticated
using (private.can_edit_event(event_id))
with check (private.can_edit_event(event_id));

drop policy if exists "Read departments invited to events" on production_manager.event_department_assigned_to;
create policy "Read departments invited to events"
on production_manager.event_department_assigned_to for select to authenticated
using (private.is_production_member(production_id));

drop policy if exists "Edit departments invited to events you can edit" on production_manager.event_department_assigned_to;
create policy "Edit departments invited to events you can edit"
on production_manager.event_department_assigned_to for all to authenticated
using (private.can_edit_event(event_id))
with check (private.can_edit_event(event_id));

drop policy if exists "Read who can edit events" on production_manager.event_user_share;
create policy "Read who can edit events"
on production_manager.event_user_share for select to authenticated
using (private.is_production_member(production_id));

drop policy if exists "Choose who can edit events you manage" on production_manager.event_user_share;
create policy "Choose who can edit events you manage"
on production_manager.event_user_share for all to authenticated
using (private.can_manage_event(event_id))
with check (private.can_manage_event(event_id));

-- The demo's guest rules (04_demo.sql) only cover tables that existed when it ran.
do $$
declare t text;
begin
  if to_regprocedure('private.is_guest()') is null then
    return; -- 04_demo.sql hasn't been run
  end if;
  foreach t in array array['event', 'event_department', 'event_user_assigned_to', 'event_department_assigned_to', 'event_user_share'] loop
    execute format('drop policy if exists "Guests cannot add" on production_manager.%I', t);
    execute format('drop policy if exists "Guests cannot change" on production_manager.%I', t);
    execute format('drop policy if exists "Guests cannot delete" on production_manager.%I', t);
    execute format('create policy "Guests cannot add" on production_manager.%I
      as restrictive for insert to authenticated
      with check (not (select private.is_guest()))', t);
    execute format('create policy "Guests cannot change" on production_manager.%I
      as restrictive for update to authenticated
      using (not (select private.is_guest()))', t);
    execute format('create policy "Guests cannot delete" on production_manager.%I
      as restrictive for delete to authenticated
      using (not (select private.is_guest()))', t);
  end loop;
end $$;

commit;

-- Tells the Supabase API to look at the tables again.
notify pgrst, 'reload schema';
