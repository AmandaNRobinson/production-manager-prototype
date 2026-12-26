-- For a database set up before December 26, 2026. Run this once, then all of
-- 03_functions.sql. New projects don't need it, and running it twice is safe.

-- 1. Mark people instead of deleting them.
alter table production_manager."user"
  add column if not exists account_deleted boolean not null default false;
alter table production_manager.production_member
  add column if not exists has_left boolean not null default false;

-- 2. Stop someone being deleted while they have documents. This replaces the
-- rule that deleted the documents too.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'production_manager.document'::regclass
      and confrelid = 'production_manager.production_member'::regclass
      and contype = 'f'
  loop
    execute format('alter table production_manager.document drop constraint %I', c.conname);
  end loop;
end $$;

alter table production_manager.document
  add constraint document_creator_fkey foreign key (creator_id, production_id)
  references production_manager.production_member (user_id, production_id);

-- 3. People who have left lose access. The rest of each function is the same.
create or replace function private.current_user_id()
returns bigint
language sql stable security definer
set search_path = ''
as $$
  select id from production_manager."user"
  where auth_id = (select auth.uid()) and not account_deleted
$$;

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

drop policy if exists "Read documents you can view" on production_manager.document;
create policy "Read documents you can view"
on production_manager.document for select to authenticated
using (
  (creator_id = (select private.current_user_id()) and private.is_production_member(production_id))
  or private.can_view_document(id)
);

-- 4. Only the triggers in 03_functions.sql set last_edited.
revoke update (last_edited) on production_manager.document from authenticated;
