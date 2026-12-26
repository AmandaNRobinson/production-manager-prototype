# Backend

The app has no server of its own. Supabase is the backend: it hosts the database, the logins and the API that the app calls from the browser. These files are the SQL that sets up the database.

| File | What it does |
|---|---|
| `01_tables.sql` | Creates the tables |
| `02_access.sql` | Decides who can see and change what (grants, helper functions and policies) |
| `03_functions.sql` | Adds the functions the app calls, such as `create_document` |
| `seed.sql` | Adds the sample production, people and documents |
| `check.sql` | Lists anything your database is missing compared with these files |

## Setting up a new project

1. Run the first four files in that order in the Supabase SQL Editor.
2. In the **Data API** settings, add `production_manager` to **Exposed schemas**. Don't add `private`.
3. Create a login for each person under **Authentication**, then link it:

   ```sql
   update production_manager."user"
   set auth_id = (select id from auth.users where email = 'peacock@example.com')
   where user_name = 'peacock';
   ```

4. Copy `.env.example` to `.env.local` and fill in the project's URL and publishable key.

**Don't run files 01, 02 or `seed.sql` on a database that's already set up.** They'll stop with an "already exists" error. `03_functions.sql` and `check.sql` are safe to run again.

## Making changes

Nothing here updates Supabase automatically. When you change the database, change the matching file too, then run `check.sql` to make sure they agree.

The code that calls this backend is in `lib/`: `supabase.js` connects to it, and `documents.js` and `people.js` send the requests. [The guide](../docs/supabase-guide.md) explains why the SQL works the way it does.
