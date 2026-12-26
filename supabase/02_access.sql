-- Who can see and change what. Run this after 01_tables.sql.
--
-- Grants decide which actions are allowed at all, and policies decide which
-- rows. Someone who isn't logged in has neither, so they can't see anything.

-- 1. Turn on row level security -----------------------------------------------

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'production_manager' loop
    execute format('alter table production_manager.%I enable row level security', t.tablename);
  end loop;
end $$;

-- 2. Grants -------------------------------------------------------------------

grant usage on schema production_manager to authenticated;
grant select on all tables in schema production_manager to authenticated;

grant insert, update, delete on
  production_manager.document_cell,
  production_manager.document_row,
  production_manager.document_column,
  production_manager.document_department
to authenticated;

-- Only these columns can change, so nobody can make themselves the creator.
-- Triggers set last_edited (see 03_functions.sql).
grant insert, delete on production_manager.document to authenticated;
grant update (name, document_type, public_permission)
  on production_manager.document to authenticated;

-- 3. Helper functions ---------------------------------------------------------
-- The policies use these. They're in "private", which the API doesn't expose.
-- "security definer" lets them look things up that the person can't see.

create schema if not exists private;
grant usage on schema private to authenticated;

-- The person who is logged in, unless their account is marked as deleted.
create or replace function private.current_user_id()
returns bigint
language sql stable security definer
set search_path = ''
as $$
  select id from production_manager."user"
  where auth_id = (select auth.uid()) and not account_deleted
$$;

revoke execute on function private.current_user_id() from public;
grant execute on function private.current_user_id() to authenticated;

-- Whether they're in a production now. People who have left don't count.
create or replace function private.is_production_member(p_production_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from production_manager.production_member
    where production_id = p_production_id
      and user_id = (select private.current_user_id())
      and not has_left
  )
$$;

revoke execute on function private.is_production_member(bigint) from public;
grant execute on function private.is_production_member(bigint) to authenticated;

-- Whether they can create documents: anyone in the production with a role, except
-- guests, whose rank_level is 0.
create or replace function private.can_create_documents(p_production_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.is_production_member(p_production_id) and exists (
    select 1
    from production_manager."position" p
    join production_manager.role r on r.id = p.role_id
    join production_manager.rank k on k.id = r.rank_id
    where p.production_id = p_production_id
      and p.user_id = (select private.current_user_id())
      and k.rank_level > 0
  )
$$;

revoke execute on function private.can_create_documents(bigint) from public;
grant execute on function private.can_create_documents(bigint) to authenticated;

create or replace function private.can_view_document(p_document_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from production_manager.document d
    join production_manager.production_member m
      on m.production_id = d.production_id
     and m.user_id = (select private.current_user_id())
     and not m.has_left
    where d.id = p_document_id
      and (
        d.public_permission <> 'none'
        or d.creator_id = m.user_id
        -- Shared with this person
        or exists (
          select 1
          from production_manager.document_user_share us
          where us.document_id = d.id and us.user_id = m.user_id
        )
        -- Through one of this person's roles
        or exists (
          select 1
          from production_manager."position" p
          join production_manager.role r on r.id = p.role_id
          join production_manager.rank k on k.id = r.rank_id
          join production_manager.department dep on dep.id = r.department_id
          where p.user_id = m.user_id
            and p.production_id = d.production_id
            and (
              dep.department_name = 'Exec'
              or exists (
                select 1 from production_manager.document_department dd
                where dd.document_id = d.id and dd.department_id = dep.id
              )
              -- Shared with the department, at this rank or above
              or exists (
                select 1
                from production_manager.document_department_share ds
                left join production_manager.rank min_rank on min_rank.id = ds.rank_id
                where ds.document_id = d.id
                  and ds.department_id = dep.id
                  and ds.permission <> 'none'
                  and (ds.rank_id is null or k.rank_level >= min_rank.rank_level)
              )
            )
        )
      )
  )
$$;

revoke execute on function private.can_view_document(bigint) from public;
grant execute on function private.can_view_document(bigint) to authenticated;

-- The same checks, but only counting "edit". The creator can always edit.
create or replace function private.can_edit_document(p_document_id bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from production_manager.document d
    join production_manager.production_member m
      on m.production_id = d.production_id
     and m.user_id = (select private.current_user_id())
     and not m.has_left
    where d.id = p_document_id
      and (
        d.public_permission = 'edit'
        or d.creator_id = m.user_id
        -- Shared with this person
        or exists (
          select 1
          from production_manager.document_user_share us
          where us.document_id = d.id and us.user_id = m.user_id
            and us.permission = 'edit'
        )
        -- Through one of this person's roles
        or exists (
          select 1
          from production_manager."position" p
          join production_manager.role r on r.id = p.role_id
          join production_manager.rank k on k.id = r.rank_id
          join production_manager.department dep on dep.id = r.department_id
          where p.user_id = m.user_id
            and p.production_id = d.production_id
            and (
              dep.department_name = 'Exec'
              or exists (
                select 1 from production_manager.document_department dd
                where dd.document_id = d.id and dd.department_id = dep.id
              )
              -- Shared with the department, at this rank or above
              or exists (
                select 1
                from production_manager.document_department_share ds
                left join production_manager.rank min_rank on min_rank.id = ds.rank_id
                where ds.document_id = d.id
                  and ds.department_id = dep.id
                  and ds.permission = 'edit'
                  and (ds.rank_id is null or k.rank_level >= min_rank.rank_level)
              )
            )
        )
      )
  )
$$;

revoke execute on function private.can_edit_document(bigint) from public;
grant execute on function private.can_edit_document(bigint) to authenticated;

-- 4. Policies: people, departments and roles ----------------------------------

create policy "Members can read productions"
on production_manager.production for select to authenticated
using (private.is_production_member(id));

create policy "Members can read production_members"
on production_manager.production_member for select to authenticated
using (private.is_production_member(production_id));

create policy "Members can read users in shared productions"
on production_manager."user" for select to authenticated
using (id in (select user_id from production_manager.production_member));

create policy "Members can read positions"
on production_manager."position" for select to authenticated
using (private.is_production_member(production_id));

create policy "Members can read production_roles"
on production_manager.production_role for select to authenticated
using (private.is_production_member(production_id));

create policy "Members can read production_department"
on production_manager.production_department for select to authenticated
using (private.is_production_member(production_id));

create policy "Signed-in users can read departments"
on production_manager.department for select to authenticated
using (true);

create policy "Signed-in users can read roles"
on production_manager.role for select to authenticated
using (true);

create policy "Signed-in users can read ranks"
on production_manager.rank for select to authenticated
using (true);

-- 5. Policies: reading documents ----------------------------------------------

-- The creator is checked separately because can_view_document can't see a
-- document that was only just created.
create policy "Read documents you can view"
on production_manager.document for select to authenticated
using (
  (creator_id = (select private.current_user_id()) and private.is_production_member(production_id))
  or private.can_view_document(id)
);

create policy "Read departments of documents you can view"
on production_manager.document_department for select to authenticated
using (private.can_view_document(document_id));

create policy "Read columns of documents you can view"
on production_manager.document_column for select to authenticated
using (private.can_view_document(document_id));

create policy "Read rows of documents you can view"
on production_manager.document_row for select to authenticated
using (private.can_view_document(document_id));

create policy "Read cells of documents you can view"
on production_manager.document_cell for select to authenticated
using (private.can_view_document(document_id));

create policy "Read department shares of documents you can view"
on production_manager.document_department_share for select to authenticated
using (private.can_view_document(document_id));

create policy "Read user shares of documents you can view"
on production_manager.document_user_share for select to authenticated
using (private.can_view_document(document_id));

-- 6. Policies: changing documents ---------------------------------------------

create policy "Create documents if you have a role"
on production_manager.document for insert to authenticated
with check (
  creator_id = (select private.current_user_id())
  and private.can_create_documents(production_id)
);

create policy "Edit documents you can edit"
on production_manager.document for update to authenticated
using (private.can_edit_document(id))
with check (private.can_edit_document(id));

create policy "Delete documents you can edit"
on production_manager.document for delete to authenticated
using (private.can_edit_document(id));

create policy "Edit departments of documents you can edit"
on production_manager.document_department for all to authenticated
using (private.can_edit_document(document_id))
with check (private.can_edit_document(document_id));

create policy "Edit columns of documents you can edit"
on production_manager.document_column for all to authenticated
using (private.can_edit_document(document_id))
with check (private.can_edit_document(document_id));

-- A row can link to one in another document, but only one you can open.
create policy "Add rows, linking only to documents you can view"
on production_manager.document_row for insert to authenticated
with check (
  private.can_edit_document(document_id)
  and (source_document_id is null or private.can_view_document(source_document_id))
);

create policy "Change rows, linking only to documents you can view"
on production_manager.document_row for update to authenticated
using (private.can_edit_document(document_id))
with check (
  private.can_edit_document(document_id)
  and (source_document_id is null or private.can_view_document(source_document_id))
);

create policy "Delete rows of documents you can edit"
on production_manager.document_row for delete to authenticated
using (private.can_edit_document(document_id));

create policy "Edit cells of documents you can edit"
on production_manager.document_cell for all to authenticated
using (private.can_edit_document(document_id))
with check (private.can_edit_document(document_id));
