# Backend

The app has no server of its own. Supabase is the backend: it hosts the database, the logins and the API that the app calls from the browser. These files are the SQL that sets up the database.

| File | What it does |
|---|---|
| `01_tables.sql` | Creates the tables |
| `02_access.sql` | Decides who can see and change what (grants, helper functions and policies) |
| `03_functions.sql` | Adds the functions the app calls, such as `create_document`, and the triggers |
| `todo_functions.sql` | Adds the functions for to-dos, such as `create_todo` and `update_todo`, and their triggers |
| `event_functions.sql` | Adds the functions for events: `create_event`, `update_event`, and the ones that say who can edit |
| `seed.sql` | Adds the sample production, people and documents |
| `seed_todos.sql` | Adds the sample to-dos. Run it after `seed.sql` |
| `seed_events.sql` | Adds the sample events and the Cast department. Run it after `seed.sql` |
| `04_demo.sql` | For the demo, and optional. Makes guests view-only and gives new accounts a role. Run it after `seed.sql` |
| `updates/` | Changes for a database that was set up before the files above changed |
| `reset_documents.sql` | For the demo. **Deletes every document in Antigone**, then adds the samples again |
| `delete_old_guests.sql` | For the demo. Deletes guests older than 30 days. Needs guest access to be set up first |
| `check.sql` | Lists anything your database is missing compared with these files |

## Setting up a new project

1. Run the first eight files in that order in the Supabase SQL Editor.
2. In the **Data API** settings, add `production_manager` to **Exposed schemas**. Don't add `private`.
3. Create a login for each person under **Authentication**, then link it:

   ```sql
   update production_manager."user"
   set auth_id = (select id from auth.users where email = 'peacock@example.com')
   where user_name = 'peacock';
   ```

4. Copy `.env.example` to `.env.local` and fill in the project's URL and publishable key.

**Don't run files 01, 02 or `seed.sql` on a database that's already set up.** They'll stop with an "already exists" error. `03_functions.sql`, `todo_functions.sql`, `event_functions.sql`, `seed_todos.sql`, `seed_events.sql` and `check.sql` are safe to run again.

## Updating an existing database

If your database is missing something that `check.sql` lists, look for it here.

| File | Run it if |
|---|---|
| `updates/column_types.sql` | Columns don't have types yet (`document_column.column_type` is missing). Run `03_functions.sql` again after it |
| `updates/people_who_leave.sql` | People can't be marked as having left yet (`production_member.has_left` is missing). Run `03_functions.sql` again after it |
| `updates/who_can_create.sql` | Guests and people without a role can still create documents (`private.can_create_documents` is missing), or documents need a department. Run `03_functions.sql` again after it |
| `updates/document_primary_key.sql` | `production_id` is still part of the primary key of `document` (`document_id_production_id_key` is missing) |
| `updates/todo_access.sql` | The to-do tables exist, but their policies don't (`private.can_edit_todo` is missing). Run `todo_functions.sql` after it, then `updates/todo_privacy.sql` |
| `updates/todo_privacy.sql` | Everyone can still see every to-do (the policy `Read to-dos you can view` is missing) |
| `todo_functions.sql` | To-dos can't be edited yet (`production_manager.update_todo` is missing) |
| `updates/todo_dates.sql` | The sample to-dos are due in an earlier month than the sample events, which start at the end of December 2026 |
| `updates/event_access.sql` | The event tables exist, but their policies don't (`private.can_edit_event` is missing). Run `event_functions.sql` after it, then `seed_events.sql` if you want the samples |
| `updates/user_preferences.sql` | Preferences can't be saved to people's accounts yet (the `user_preference` table is missing) |
| `updates/guest_access.sql` | Someone with the Guest role, or without a position, can still edit documents. `check.sql` doesn't look for this one |

Update the database before you use the new version of the app, because it won't load without the new tables, columns and functions. The exception is `user_preference`: without it the app still works, but nobody's filters, sorting or settings are saved.

## Making changes

Nothing here updates Supabase automatically. When you change the database, change the matching file too, then run `check.sql` to make sure they agree.

The code that calls this backend is in `lib/`: `supabase.ts` connects to it, and `documents.ts`, `todos.ts`, `events.ts`, `people.ts` and `preferences.ts` send the requests. [The guide](../docs/supabase-guide.md) explains why the SQL works the way it does.

## When someone leaves

Don't delete them. In the Table Editor, tick `has_left` on their `production_member` row. They lose access, and their documents and name stay. Deleting their login under **Authentication** is also safe.
