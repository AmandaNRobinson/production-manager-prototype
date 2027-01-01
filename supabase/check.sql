-- Compares your database with the files in this folder. It only reads, so it's
-- safe to run at any time. "No rows returned" means everything matches by name.
--   missing: in these files, but not in your database
--   extra:   a policy in your database that isn't in these files
-- It doesn't compare what's inside functions and policies.

with expected (kind, name) as (values
  ('table', 'user'),
  ('table', 'production'),
  ('table', 'production_member'),
  ('table', 'department'),
  ('table', 'rank'),
  ('table', 'role'),
  ('table', 'production_department'),
  ('table', 'production_role'),
  ('table', 'position'),
  ('table', 'document'),
  ('table', 'document_department'),
  ('table', 'document_column'),
  ('table', 'document_row'),
  ('table', 'document_cell'),
  ('table', 'document_department_share'),
  ('table', 'document_user_share'),
  ('table', 'todo'),
  ('table', 'todo_user_assigned_to'),
  ('table', 'todo_department_assigned_to'),
  ('table', 'todo_link_to_todo'),
  ('table', 'todo_link_to_document'),
  ('table', 'event'),
  ('table', 'event_department'),
  ('table', 'event_user_assigned_to'),
  ('table', 'event_department_assigned_to'),
  ('table', 'event_user_share'),
  ('table', 'user_preference'),
  ('function', 'private.current_user_id'),
  ('function', 'private.is_production_member'),
  ('function', 'private.can_create_documents'),
  ('function', 'private.can_view_document'),
  ('function', 'private.can_edit_document'),
  ('function', 'private.can_view_todo'),
  ('function', 'private.can_edit_todo'),
  ('function', 'private.can_manage_event'),
  ('function', 'private.can_edit_event'),
  ('function', 'production_manager.create_document'),
  ('function', 'production_manager.save_document'),
  ('function', 'production_manager.can_edit'),
  ('function', 'production_manager.count_links'),
  ('function', 'production_manager.hidden_links'),
  ('function', 'production_manager.create_todo'),
  ('function', 'production_manager.update_todo'),
  ('function', 'production_manager.create_event'),
  ('function', 'production_manager.update_event'),
  ('function', 'production_manager.can_manage'),
  ('policy', 'production: Members can read productions (select)'),
  ('policy', 'production_member: Members can read production_members (select)'),
  ('policy', 'user: Members can read users in shared productions (select)'),
  ('policy', 'position: Members can read positions (select)'),
  ('policy', 'production_role: Members can read production_roles (select)'),
  ('policy', 'production_department: Members can read production_department (select)'),
  ('policy', 'department: Signed-in users can read departments (select)'),
  ('policy', 'role: Signed-in users can read roles (select)'),
  ('policy', 'rank: Signed-in users can read ranks (select)'),
  ('policy', 'document: Read documents you can view (select)'),
  ('policy', 'document_department: Read departments of documents you can view (select)'),
  ('policy', 'document_column: Read columns of documents you can view (select)'),
  ('policy', 'document_row: Read rows of documents you can view (select)'),
  ('policy', 'document_cell: Read cells of documents you can view (select)'),
  ('policy', 'document_department_share: Read department shares of documents you can view (select)'),
  ('policy', 'document_user_share: Read user shares of documents you can view (select)'),
  ('policy', 'document: Create documents if you have a role (insert)'),
  ('policy', 'document: Edit documents you can edit (update)'),
  ('policy', 'document: Delete documents you can edit (delete)'),
  ('policy', 'document_department: Edit departments of documents you can edit (all)'),
  ('policy', 'document_column: Edit columns of documents you can edit (all)'),
  ('policy', 'document_row: Add rows, linking only to documents you can view (insert)'),
  ('policy', 'document_row: Change rows, linking only to documents you can view (update)'),
  ('policy', 'document_row: Delete rows of documents you can edit (delete)'),
  ('policy', 'document_cell: Edit cells of documents you can edit (all)'),
  ('policy', 'todo: Read to-dos you can view (select)'),
  ('policy', 'todo: Create to-dos if you have a role (insert)'),
  ('policy', 'todo: Edit to-dos you can edit (update)'),
  ('policy', 'todo: Delete to-dos you can edit (delete)'),
  ('policy', 'todo_user_assigned_to: Read people assigned to to-dos you can view (select)'),
  ('policy', 'todo_user_assigned_to: Edit people assigned to to-dos you can edit (all)'),
  ('policy', 'todo_department_assigned_to: Read departments assigned to to-dos you can view (select)'),
  ('policy', 'todo_department_assigned_to: Edit departments assigned to to-dos you can edit (all)'),
  ('policy', 'todo_link_to_todo: Read links between to-dos you can view (select)'),
  ('policy', 'todo_link_to_todo: Add links from to-dos you can edit (insert)'),
  ('policy', 'todo_link_to_todo: Delete links from to-dos you can edit (delete)'),
  ('policy', 'todo_link_to_document: Read links to documents you can view (select)'),
  ('policy', 'todo_link_to_document: Add links to documents you can view (insert)'),
  ('policy', 'todo_link_to_document: Delete document links from to-dos you can edit (delete)'),
  ('policy', 'event: Read events in your productions (select)'),
  ('policy', 'event: Create events if you have a role (insert)'),
  ('policy', 'event: Edit events you can edit (update)'),
  ('policy', 'event: Delete events you can edit (delete)'),
  ('policy', 'event_department: Read departments of events (select)'),
  ('policy', 'event_department: Edit departments of events you can edit (all)'),
  ('policy', 'event_user_assigned_to: Read people invited to events (select)'),
  ('policy', 'event_user_assigned_to: Edit people invited to events you can edit (all)'),
  ('policy', 'event_department_assigned_to: Read departments invited to events (select)'),
  ('policy', 'event_department_assigned_to: Edit departments invited to events you can edit (all)'),
  ('policy', 'event_user_share: Read who can edit events (select)'),
  ('policy', 'event_user_share: Choose who can edit events you manage (all)'),
  ('policy', 'user_preference: Manage your own preferences (all)'),
  ('column', 'user.auth_id'),
  ('column', 'user.account_deleted'),
  ('column', 'production_member.has_left'),
  ('column', 'document_column.field_key'),
  ('column', 'document_column.column_type'),
  ('column', 'document_column.options'),
  ('column', 'document_row.source_document_id'),
  ('column', 'document_row.source_row_id'),
  ('column', 'document_user_share.permission'),
  ('constraint', 'document_public_permission_check'),
  ('constraint', 'document_id_production_id_key'),
  ('constraint', 'todo_id_production_id_key'),
  ('constraint', 'todo_status_check'),
  ('constraint', 'todo_production_fkey'),
  ('constraint', 'todo_creator_fkey'),
  ('constraint', 'todo_creator_role_fkey'),
  ('constraint', 'todo_user_assigned_to_todo_fkey'),
  ('constraint', 'todo_user_assigned_to_member_fkey'),
  ('constraint', 'todo_user_assigned_to_role_fkey'),
  ('constraint', 'todo_department_assigned_to_todo_fkey'),
  ('constraint', 'todo_department_assigned_to_department_fkey'),
  ('constraint', 'todo_department_assigned_to_rank_fkey'),
  ('constraint', 'todo_link_to_todo_todo_fkey'),
  ('constraint', 'todo_link_to_todo_linked_todo_fkey'),
  ('constraint', 'todo_link_to_document_todo_fkey'),
  ('constraint', 'todo_link_to_document_document_fkey'),
  ('constraint', 'event_id_production_id_key'),
  ('constraint', 'event_user_share_permission_check'),
  ('constraint', 'event_production_fkey'),
  ('constraint', 'event_creator_fkey'),
  ('constraint', 'event_department_event_fkey'),
  ('constraint', 'event_department_department_fkey'),
  ('constraint', 'event_user_assigned_to_event_fkey'),
  ('constraint', 'event_user_assigned_to_member_fkey'),
  ('constraint', 'event_department_assigned_to_event_fkey'),
  ('constraint', 'event_department_assigned_to_department_fkey'),
  ('constraint', 'event_department_assigned_to_rank_fkey'),
  ('constraint', 'event_user_share_event_fkey'),
  ('constraint', 'event_user_share_member_fkey'),
  ('constraint', 'user_preference_user_fkey'),
  ('delete rule', 'deleting a login keeps the person'),
  ('delete rule', 'people with documents can''t be deleted'),
  ('trigger', 'user: track_account'),
  ('trigger', 'document: set_last_edited'),
  ('trigger', 'document_cell: touch_document'),
  ('trigger', 'document_column: touch_document'),
  ('trigger', 'document_department: touch_document'),
  ('trigger', 'document_row: touch_document'),
  ('trigger', 'todo: set_last_edited'),
  ('trigger', 'todo_user_assigned_to: touch_todo'),
  ('trigger', 'todo_department_assigned_to: touch_todo'),
  ('trigger', 'todo_link_to_todo: touch_todo'),
  ('trigger', 'todo_link_to_document: touch_todo'),
  ('constraint', 'document_column_type_check'),
  ('constraint', 'document_column_options_check'),
  ('grant', 'document_cell: DELETE'),
  ('grant', 'document_cell: INSERT'),
  ('grant', 'document_cell: SELECT'),
  ('grant', 'document_cell: UPDATE'),
  ('grant', 'document_column: DELETE'),
  ('grant', 'document_column: INSERT'),
  ('grant', 'document_column: SELECT'),
  ('grant', 'document_column: UPDATE'),
  ('grant', 'document_department: DELETE'),
  ('grant', 'document_department: INSERT'),
  ('grant', 'document_department: SELECT'),
  ('grant', 'document_department: UPDATE'),
  ('grant', 'document_row: DELETE'),
  ('grant', 'document_row: INSERT'),
  ('grant', 'document_row: SELECT'),
  ('grant', 'document_row: UPDATE'),
  ('grant', 'document: DELETE'),
  ('grant', 'document: INSERT'),
  ('grant', 'document: SELECT'),
  ('grant', 'document.name: UPDATE'),
  ('grant', 'todo: DELETE'),
  ('grant', 'todo: INSERT'),
  ('grant', 'todo: SELECT'),
  ('grant', 'todo_user_assigned_to: DELETE'),
  ('grant', 'todo_user_assigned_to: INSERT'),
  ('grant', 'todo_user_assigned_to: SELECT'),
  ('grant', 'todo_department_assigned_to: DELETE'),
  ('grant', 'todo_department_assigned_to: INSERT'),
  ('grant', 'todo_department_assigned_to: SELECT'),
  ('grant', 'todo_link_to_todo: DELETE'),
  ('grant', 'todo_link_to_todo: INSERT'),
  ('grant', 'todo_link_to_todo: SELECT'),
  ('grant', 'todo_link_to_document: DELETE'),
  ('grant', 'todo_link_to_document: INSERT'),
  ('grant', 'todo_link_to_document: SELECT'),
  ('grant', 'todo.title: UPDATE'),
  ('grant', 'todo.status: UPDATE'),
  ('grant', 'todo.priority: UPDATE'),
  ('grant', 'todo.due_date: UPDATE'),
  ('grant', 'todo.creator_role_id: UPDATE'),
  ('grant', 'todo_user_assigned_to.assignee_role_id: UPDATE'),
  ('grant', 'todo_department_assigned_to.rank_id: UPDATE'),
  ('grant', 'event: DELETE'),
  ('grant', 'event: INSERT'),
  ('grant', 'event: SELECT'),
  ('grant', 'event_department: DELETE'),
  ('grant', 'event_department: INSERT'),
  ('grant', 'event_department: SELECT'),
  ('grant', 'event_user_assigned_to: DELETE'),
  ('grant', 'event_user_assigned_to: INSERT'),
  ('grant', 'event_user_assigned_to: SELECT'),
  ('grant', 'event_department_assigned_to: DELETE'),
  ('grant', 'event_department_assigned_to: INSERT'),
  ('grant', 'event_department_assigned_to: SELECT'),
  ('grant', 'event_user_share: DELETE'),
  ('grant', 'event_user_share: INSERT'),
  ('grant', 'event_user_share: SELECT'),
  ('grant', 'event.title: UPDATE'),
  ('grant', 'event.start_time: UPDATE'),
  ('grant', 'event.end_time: UPDATE'),
  ('grant', 'event.location: UPDATE'),
  ('grant', 'event.event_type: UPDATE'),
  ('grant', 'event_department_assigned_to.rank_id: UPDATE'),
  ('grant', 'event_user_share.permission: UPDATE'),
  ('grant', 'user_preference: DELETE'),
  ('grant', 'user_preference: INSERT'),
  ('grant', 'user_preference: SELECT'),
  ('grant', 'user_preference: UPDATE'),
  ('grant', 'document.public_permission: UPDATE')
),
actual (kind, name) as (
  select 'table', tablename::text from pg_tables where schemaname = 'production_manager'
  union all
  select 'function', n.nspname || '.' || p.proname
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('private', 'production_manager')
  union all
  select 'policy', tablename || ': ' || policyname || ' (' || lower(cmd) || ')'
  from pg_policies where schemaname = 'production_manager'
  union all
  select 'column', table_name || '.' || column_name
  from information_schema.columns where table_schema = 'production_manager'
  union all
  select 'constraint', conname::text
  from pg_constraint where connamespace = 'production_manager'::regnamespace
  union all
  select 'delete rule', 'deleting a login keeps the person'
  from pg_constraint
  where conrelid = 'production_manager.user'::regclass
    and confrelid = 'auth.users'::regclass and confdeltype = 'n' -- "set null"
  union all
  select 'delete rule', 'people with documents can''t be deleted'
  from pg_constraint
  where conrelid = 'production_manager.document'::regclass
    and confrelid = 'production_manager.production_member'::regclass
    and confdeltype in ('a', 'r') -- "no action" or "restrict"
  union all
  select 'trigger', c.relname || ': ' || t.tgname
  from pg_trigger t join pg_class c on c.oid = t.tgrelid
  where c.relnamespace = 'production_manager'::regnamespace and not t.tgisinternal
  union all
  select 'grant', table_name || ': ' || privilege_type
  from information_schema.role_table_grants
  where table_schema = 'production_manager' and grantee = 'authenticated'
  union all
  select 'grant', table_name || '.' || column_name || ': ' || privilege_type
  from information_schema.column_privileges
  where table_schema = 'production_manager' and grantee = 'authenticated'
)
select 'missing' as problem, kind, name from expected
where (kind, name) not in (select kind, name from actual)
union all
select 'extra', kind, name from actual
where kind = 'policy' and (kind, name) not in (select kind, name from expected)
  and name not like '%: Guests cannot %' -- from 04_demo.sql, which is optional
union all
select 'row level security is off', 'table', tablename::text
from pg_tables where schemaname = 'production_manager' and not rowsecurity
order by 1, 2, 3;
