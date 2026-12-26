-- For a database set up before December 27, 2026. Run this, then all of
-- 03_functions.sql, which lets documents have no department. New projects don't
-- need it, and running it twice is safe.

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

drop policy if exists "Create documents in your productions" on production_manager.document;
drop policy if exists "Create documents if you have a role" on production_manager.document;
create policy "Create documents if you have a role"
on production_manager.document for insert to authenticated
with check (
  creator_id = (select private.current_user_id())
  and private.can_create_documents(production_id)
);
