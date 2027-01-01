# Supabase guide for Production Manager

This guide starts with what's already set up and how it was done, so you can repeat it on other projects. The rest walks you through building login and the documents backend yourself. The code samples are patterns to adapt, not finished features.

Each numbered section starts with one of these labels:

- **Follow as written:** the steps are complete. Do them, run the check, and move on.
- **Your turn:** the section shows a pattern, and you write the rest. The label lists what to finish before moving on.
- **Decide:** there's nothing to copy. Make the choices, then apply them.

The app itself is in TypeScript. To keep the samples short, they leave out the types, so the real files have a little more in them.

Every code sample has a **Where** line above it, which starts one of these ways:

- **Run:** paste it into the Supabase SQL Editor and click Run. It also names the file in `supabase/` to save it in. Those files are your record of the database, and saving one doesn't change Supabase.
- **Add to:** type it into that file, at the spot described.
- **Already in:** it's there to explain how something works. There's nothing to copy.

The sections are grouped by topic, and a few depend on later ones. Work through them in the order given in [section 13](#13-suggested-order-common-mistakes-and-links).

**Contents**

- [What's already set up, and how](#whats-already-set-up-and-how)
- [1. How it fits together](#1-how-it-fits-together)
- [2. Access rules first](#2-access-rules-first)
- [3. Your first read](#3-your-first-read)
- [4. Login](#4-login)
- [5. Linking accounts to people](#5-linking-accounts-to-people)
- [6. Replacing "Viewing as"](#6-replacing-viewing-as)
- [7. Loading documents](#7-loading-documents)
- [8. Saving changes](#8-saving-changes)
- [9. Private documents](#9-private-documents)
- [10. Linking items between documents](#10-linking-items-between-documents)
- [11. Schema decisions to make](#11-schema-decisions-to-make)
- [12. Opening a public demo](#12-opening-a-public-demo)
- [13. Suggested order, common mistakes and links](#13-suggested-order-common-mistakes-and-links)

---

## What's already set up, and how

You designed the tables. These pieces were added around them, before any page used Supabase.

| File | What it does |
|---|---|
| `package.json` | Lists the Supabase library as a dependency |
| `lib/supabase.ts` | Creates the one connection the whole app shares |
| `.env.example` | Shows which settings the app needs, without real values |
| `.gitignore` | Keeps your real settings out of Git |
| `supabase/` | All the SQL that sets up the database. Its [README](../supabase/README.md) gives the order to run it in |
| `supabase/seed.sql` | Fills your tables with the sample data |

### Installing the library

**Where:** In the Terminal, in the project folder. Already done here, so this is for your next project.

```bash
npm install @supabase/supabase-js
```

This is Supabase's JavaScript library. It handles login and turns calls like `.from("document").select()` into web requests. It works with any JavaScript framework.

### The shared client: `lib/supabase.ts`

`createClient(url, key, options)` returns an object you use for everything: queries, login and database functions.

- **It's created once and exported.** The client remembers who is signed in, so every file should import this one.
- **It names your schema.** Supabase assumes tables are in a schema called `public`. Yours are in `production_manager`, so the client is given `db: { schema: "production_manager" }`. If a future project uses `public`, leave that out.
- **It stops early if settings are missing.** A clear message beats a confusing network error later.

### Settings: `.env.example` and `.env.local`

The Project URL and key differ between projects, so they live in a settings file instead of the code.

- `.env.example` is committed. It's a blank template.
- `.env.local` holds your real values and is never committed.
- Next.js only sends a setting to the browser if its name starts with `NEXT_PUBLIC_`. This app talks to Supabase from the browser, so both need that prefix. **Never give a secret that prefix.**

`.gitignore` already contained `.env*`, which hides every settings file, including the template. The added line `!.env.example` makes an exception for it.

### Sample data: `supabase/seed.sql`

A *seed* file fills an empty database with starting data. Keeping it in the project means you can rebuild the data at any time. These ideas are worth reusing:

- **Parents go in before children.** A foreign key must point to a row that already exists, so the order is production, departments, ranks, roles, people, memberships, positions, then documents.
- **Generated ids are looked up, never typed in.** Postgres assigns the ids. The script finds rows by name, or captures a new id with `returning id into some_variable`.
- **It's all or nothing.** Everything is inside one `do` block, so an error partway through leaves no half-loaded data.
- **It won't run twice.** It checks for Antigone first and stops if it's there.

It was tested on a temporary local Postgres database before being used, and the result was compared with `lib/state.tsx`. For a small project, a second Supabase project works well for this kind of test.

Two choices to know about:

- Private documents have `public_permission = 'none'`. The Fitting schedule and Strike checklist have `'view'`, and the others have `'edit'`.
- A higher `rank_level` means more senior.

**What each sample shows**

| Document | Shows |
|---|---|
| Costume piece list | Every status, from Draft to In hand |
| Props list | A link to Scenic's wooden bench, and a returned item |
| House inventory | A creator who has left, "Mr. Boddy (deactivated)" |
| Costume measurements, Audition notes | Private documents |
| Fitting schedule | View-only for other departments, with links to a private document, so most people see "Private item". Also dates, people and a checkbox with "In progress" |
| Strike checklist | For the full production (no department), links to three documents, and access shared with Scenic (a department) and Mrs. White (a person) |

Between them, they use every column type.

### Repeating this on another project

1. Create the Supabase project and tables.
2. Install the library.
3. Add `.env.example`, `.env.local` and the `.gitignore` lines.
4. Create one shared client file.
5. Write a seed file and run it in the SQL Editor.
6. Set up access rules **before** the app reads any data (section 2).

---

## 1. How it fits together

> **Follow as written.** Done when `.env.local` has both values.

```
Your page  ->  supabase-js  ->  Supabase's web API  ->  Postgres (your tables)
```

In many apps, you write a server that sits between the page and the database and decides what each person may do. With Supabase, the browser talks to the database's API directly. **The access rules inside the database do the server's job.** Anyone can open the browser's developer tools and send their own requests, so hiding a button is never protection.

| Key | Where it goes | What it can do |
|---|---|---|
| Publishable (`sb_publishable_...`), formerly `anon` | The browser | Only what your access rules allow |
| Secret (`sb_secret_...`), formerly `service_role` | Servers only. This app doesn't need it. | Everything, ignoring your rules |

Each request runs as one of two database roles:

- **`anon`**: nobody is signed in.
- **`authenticated`**: somebody is signed in. `auth.uid()` returns their account id.

**Do this now:** in the Supabase dashboard, open your project and click **Connect** to find the Project URL and publishable key. Then make your settings file and fill in both values:

**Where:** In the Terminal, in the project folder. Already done here.

```bash
cp .env.example .env.local
```

Restart the dev server whenever you change this file.

---

## 2. Access rules first

> **Follow as written.** This only opens up `department`. The other tables stay closed on purpose until sections 5 and 9.

There are two separate layers, and a request must pass both:

1. **Grants** decide whether a role can touch a table at all.
2. **Row level security (RLS)** decides *which rows*. Once it's on, everything is refused until a *policy* allows it.

Your project already has RLS on for all 16 tables, with no policies yet. So right now the app can't read anything, which is the safe starting point.

**a. Check that RLS is on for every table.** This should list every table with `true`:

**Where:** Run it any time. It only reads, so there's nothing to save.

```sql
select tablename, rowsecurity from pg_tables where schemaname = 'production_manager';
```

If a table shows `false`, now or after you add one later, this turns it on everywhere. It's safe to run again:

**Where:** Already in `supabase/02_access.sql` and your database. Run it again after adding a table.

```sql
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'production_manager' loop
    execute format('alter table production_manager.%I enable row level security', t.tablename);
  end loop;
end $$;
```

**b. Grant reading to signed-in users only.**

**Where:** Already in `supabase/02_access.sql` and your database.

```sql
grant usage on schema production_manager to authenticated;
grant select on all tables in schema production_manager to authenticated;
```

Supabase's instructions for custom schemas grant everything to `anon` as well. You don't need that, because nobody should see anything before logging in. Add `insert`, `update` and `delete` per table when you reach section 8.

**c. Expose the schema.** In the dashboard, open the **Data API** settings and add `production_manager` to **Exposed schemas**. Until you do, the API can't see your tables.

**d. Write a first policy.** Department names aren't sensitive, so any signed-in user can read them:

**Where:** Already in `supabase/02_access.sql` and your database.

```sql
create policy "Signed-in users can read departments"
on production_manager.department
for select
to authenticated
using (true);
```

Read it as: *on this table, for this action, for this role, allow rows where this is true.*

**Check it worked:** the new policy should appear under your `department` table in the dashboard's Authentication policies page. Section 3 tests it for real.

Save the SQL you run in files, so you have a record and can rebuild the database. All the SQL this guide has led to is in the `supabase/` folder.

---

## 3. Your first read

> **Follow as written,** in any page you like. It's a connection test, so remove it afterwards. It needs a signed-in account from section 4.

You need to be signed in for this to return rows, so write it now and come back after section 4. In any client component:

**Where:** Add to any page temporarily, then remove it. The `import` goes at the top of the file. The query goes inside an `async` function, such as a button's click handler.

```js
import { supabase } from "@/lib/supabase";

const { data, error } = await supabase.from("department").select("id, department_name");
```

Supabase calls don't throw when a query fails. They return an `error`, so **always check it**.

| What you see | What it usually means |
|---|---|
| Six departments | It works |
| An empty list and no error | RLS is on and no policy allows it, or you're not signed in |
| `permission denied for table ...` | The grant is missing, or you're not signed in |
| `Invalid schema` or similar | The schema isn't in Exposed schemas |
| "Supabase keys are missing" | `.env.local` isn't filled in, or the dev server needs a restart |

The empty list catches everyone. RLS doesn't complain about rows you can't see. It leaves them out.

---

## 4. Login

> **Your turn.** The dashboard steps are complete, and so is `AuthGate.tsx`. The other two pieces show only the important call. Before moving on, write:
>
> - `components/LoginForm.tsx`, with email, password and an error message
> - `components/AuthGate.tsx`, and wrap the app in it
> - A log out button in `components/UserMenu.tsx`

**In the dashboard, under Authentication:**

1. In the sign-in provider settings, turn off **Allow new users to sign up**. Only accounts you create will work. Keep it off until [section 12](#12-opening-a-public-demo).
2. On the **Users** page, add a user for each person you want to test as. Set a password, and mark the email as confirmed if it offers that.

**Sample accounts don't need a real inbox.** A password account needs something in the email field, but it can be made up, such as `peacock@example.com`. `example.com` is reserved for examples, so it never belongs to a real person. Don't invent a Gmail address, because someone may own it.

- Mark the email as confirmed when you create the account, since nobody can click a confirmation link.
- Password reset emails won't work. If you forget a password, delete the account, create it again, and redo its link from section 5.
- If Supabase refuses `example.com`, use a made-up address on a domain you own.

### The three pieces in the app

Each piece has its own file and its own Supabase call. Don't put the calls together in one file, because they run at different times:

| File | Its job | Its Supabase call | When the call runs |
|---|---|---|---|
| `components/LoginForm.tsx` | Ask for the email and password | `signInWithPassword` | When the form is submitted |
| `components/AuthGate.tsx` | Show the login form or the app | `onAuthStateChange` | Once, when the page opens |
| `components/UserMenu.tsx` | Let people leave, from the menu on the user icon | `signOut` | When the button is clicked |

All three files need `"use client";` as their first line and `import { supabase } from "@/lib/supabase";`.

**Keep every call inside a function.** Code outside a component runs as soon as the file loads. A `signOut()` there would log people out every time they opened the page.

**1. `components/LoginForm.tsx`.** This goes inside the component, and the form uses it as `onSubmit={handleSubmit}`:

**Where:** Already in `components/LoginForm.tsx`, inside the `LoginForm` component and above its `return`.

```jsx
async function handleSubmit(e) {
  e.preventDefault(); // stop the browser reloading the page
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) setMessage("Email or password is incorrect.");
}
```

`email`, `password` and `message` are `useState` values in the same component. Nothing needs to happen on success, because the gate notices the new session by itself.

To let people type just `peacock`, add this at the start of `handleSubmit`, and use `type="text"` for the input. A `type="email"` input refuses anything without an `@`.

**Where:** Already in `components/LoginForm.tsx`, at the start of `handleSubmit`.

```js
const fullEmail = email.includes("@") ? email : `${email}@example.com`;
```

Then pass `email: fullEmail` to `signInWithPassword`.

**2. `components/AuthGate.tsx`.** This is the whole file at this stage. Section 6 adds a step after login:

**Where:** Already in `components/AuthGate.tsx`, which now also shows `ProfileGate` (section 6).

```jsx
"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import LoginForm from "./LoginForm";

export default function AuthGate({ children }) {
  const [session, setSession] = useState(undefined); // undefined means "still checking"

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <p>Loading…</p>;
  if (session === null) return <LoginForm />;
  return children;
}
```

- `onAuthStateChange` asks Supabase to call `setSession` whenever someone logs in or out. It also runs once at the start with the saved session, if there is one. That's what keeps people logged in after a reload.
- `children` is whatever sits between `<AuthGate>` and `</AuthGate>`, which will be your whole app.

**3. `app/layout.tsx`.** Import the gate and wrap the app in it. Keep it *outside* `AppStateProvider`, so logging out also clears the app's data. (Section 6 later moves `AppStateProvider` into `ProfileGate`, which is still inside the gate.)

**Where:** Already in `app/layout.tsx`, inside `<body>`. `AppStateProvider` has since moved to `components/ProfileGate.tsx`.

```jsx
<AuthGate>
  <AppStateProvider>{/* everything already in here */}</AppStateProvider>
</AuthGate>
```

**4. `components/UserMenu.tsx`.** The menu's Log out button runs this:

**Where:** Already in `lib/useLogOut.ts`. It moved out of `UserMenu.tsx` so the settings page can use it too.

```jsx
async function handleLogOut() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    window.alert("Couldn't log you out. Check your connection and try again.");
    return;
  }
  router.replace("/"); // router comes from useRouter() in next/navigation
}
```

The gate shows the login form without changing the page address. Without that last line, logging out from My settings would leave `/settings` in the address bar, and the next person to log in would start there.

### Good habits

- **Keep the callback simple.** Only set state in it. Load data in a separate `useEffect` that depends on `session?.user.id`. The library's own notes warn that async work in the callback can get stuck in some cases.
- **Use one vague message for failed logins**, such as "Email or password is incorrect."
- The gate improves the experience, but it doesn't protect data. RLS does.

**Check it worked:** a wrong password shows your message, and the right one shows the app. Reload and confirm you're still signed in, then log out and see the form again. Next, try the department query from section 3.

---

## 5. Linking accounts to people

> **Your turn.** The SQL for the link and `current_user_id()` is complete. Before moving on, add:
>
> - One `update` for each test account, with its real email
> - Read policies for `user`, `production`, `production_member`, `position`, `production_role`, `role`, `rank` and `production_department`. Sections 6 and 7 get nothing back without them.

Supabase keeps login accounts in its own table, `auth.users`, with a `uuid` id. Your `production_manager.user` table has separate `bigint` ids. Nothing connects them yet, so the database can't tell that an account belongs to Mrs. Peacock.

The simplest fix is one column:

**Where:** The column is already in `supabase/01_tables.sql` and your database. Run the `update` once for each account. Don't save it in a file, because the accounts are different in every project.

```sql
alter table production_manager."user"
  add column auth_id uuid unique references auth.users (id) on delete set null;

update production_manager."user"
set auth_id = (select id from auth.users where email = 'peacock@example.com')
where user_name = 'peacock';
```

`user` is a reserved word in Postgres, so in SQL it always needs the double quotes.

Next, add a small function that answers "which person is this?" Your policies will use it constantly:

**Where:** Already in `supabase/02_access.sql` and your database.

```sql
create schema if not exists private;
grant usage on schema private to authenticated;

create function private.current_user_id()
returns bigint
language sql stable security definer
set search_path = ''
as $$
  select id from production_manager."user" where auth_id = (select auth.uid())
$$;

revoke execute on function private.current_user_id() from public;
grant execute on function private.current_user_id() to authenticated;
```

- **`security definer`** means it runs with its creator's access, so it can look up the person even when RLS would block the caller. That's powerful, so keep these functions small.
- **The `private` schema** isn't in Exposed schemas, so nobody can call the function from the browser.
- **`set search_path = ''`** forces full table names, which stops someone tricking the function into using a different table.

**Then write the read policies** for `user`, `production_member`, `position`, `role` and the other lookup tables. A sensible rule is that people can read information about productions they belong to. `role` and `rank` have no production, so `using (true)` is fine, as it was for `department`.

Put the membership check in a function, like `current_user_id()`. A policy on `production_member` that reads `production_member` directly calls itself, and Postgres stops with "infinite recursion detected in policy".

**Check it worked:** use the "act as someone" test in section 9 with `select private.current_user_id();`.

---

## 6. Replacing "Viewing as"

> **Done.** This is already in the app. The section explains how it works, because section 7 follows the same pattern. The one thing left is linking the rest of your test accounts (section 5).

The app used to pick a person from a dropdown. Now it goes from account to person in three steps:

```
AuthGate           Is anyone logged in?          -> session.user.id
ProfileGate        Which person is that?         -> loadPeople() in lib/people.ts
AppStateProvider   Give every page that person   -> useCurrentPerson()
```

**The query.** Supabase can follow foreign keys and return nested data in one request. It only follows links that exist, and `position` links to `production_member` and `production_role`, not straight to `user` and `role`. Starting from `production_member` gives one row per person, with all their roles inside:

**Where:** Already in `lib/people.ts`, in `MEMBER_QUERY` and `loadPeople`.

```js
const { data, error } = await supabase.from("production_member").select(`
  production_id,
  user ( id, user_name, first_name, last_name, auth_id ),
  position ( production_role ( role ( id, role_title, department ( department_name ) ) ) )
`);
```

**The conversion.** `toPerson()` turns that nested row into a simpler shape, so pages don't need to know how the tables are arranged:

**Where:** Already in `lib/people.ts`. This is the shape `toPerson` returns, not code to run.

```js
{ id, userName, name, roles: [{ title, department }], role, departments }
```

**Several roles.** `roles` and `departments` are lists. `role` is every title joined into one string for display. Someone with two roles:

- Has both shown in the top bar, My settings and Team & roles
- Can see private documents from either department, or everything if one role is in Exec
- Starts on "All departments" if their roles span more than one, because the filters pick only one or all

**Why it's built this way**

- **The query runs inside a function, after login.** Code at the top level of a file runs as soon as the file loads. Nobody is logged in then, so the database would refuse it.
- **`ProfileGate` waits before showing the app,** so pages can rely on having a person. It also handles a failed load, and an account that isn't linked to anyone.
- **`key={session.user.id}`** rebuilds everything when a different account logs in, so nothing is left over from the last person.
- **Ids are turned into strings,** because ids in page addresses and form menus are always strings.

**Left out:** the Team page used to show a short bio. Your `user` table has no column for one, so it now shows each person's roles and departments.

**Check it worked:** log in as Mrs. Peacock. The top bar should say Costume Designer, and Documents should start on Costumes.

---

## 7. Loading documents

> **Done.** This is already in the app. It needs the SQL from [section 11](#special-columns) and the read policies from section 9 to be in your database.

Documents now load right after people, in `ProfileGate`:

```
loadPeople()        Who is this, and which production are they in?
loadDocuments()     That production's documents  -> lib/documents.ts
loadDepartments()   Its departments, for menus   -> lib/documents.ts
```

The last two run at the same time with `Promise.all`, because neither needs the other. They wait for the first, because they need its production id.

**The query.** You store a document as columns, rows and cells. One request brings them all back, nested:

**Where:** Already in `lib/documents.ts`, in `DOCUMENT_QUERY` and `loadDocuments`.

```js
const { data, error } = await supabase.from("document").select(`
  id, creator_id, name, document_type, public_permission,
  document_department ( production_department ( department ( department_name ) ) ),
  document_column ( id, column_title, position, field_key, column_type, options ),
  document_row ( id, position, document_cell ( column_id, value ) )
`).eq("production_id", productionId).order("id");
```

**The conversion.** `toDocument()` turns that into the shape the pages already used, so they barely had to change:

**Where:** Already in `lib/documents.ts`. This is the shape `toDocument` returns, not code to run.

```js
{ id, creatorId, title, department, kind, publicPermission, canEdit, columns: [{ key, label, type, options }], entries: [{ id, [key]: value }] }
```

The main job is turning cells into entries. A cell only knows its `column_id`, so the code first makes a lookup from column id to key. Each cell then fills in one value of its row's entry.

**Why it's built this way**

- **The key comes from `field_key`.** The pages look for keys such as `status`. Custom columns don't have one, so they use their id, like `col-12`.
- **Rows and columns are sorted by `position`.** Databases don't promise an order.
- **The app no longer checks who can see a document.** `canViewDocument()` is gone from `lib/state.tsx`. The database only sends documents the person may see, including ones shared with them, which the old check knew nothing about.
- **A document you can't open looks the same as one that doesn't exist.** The app can't tell them apart, and that's good: it doesn't reveal that a private document is there.
- **Menus use `production_department`.** Otherwise a department whose only documents are private would vanish from some people's menus.
- **Every value is text,** because `document_cell.value` is. A column's type says how to treat it, so numbers sort as numbers, for example. Convert it before doing any math.

**What to know**

- **Loading is only half of it.** Section 8 covers saving changes back to the database.
- **One department per document, or none.** Your schema allows several, but the app shows only the first by name.

**Check it worked:** sign in as Mrs. Peacock. Documents should list 8 documents under "All departments", without the audition notes. If they appear with no columns or rows, the read policies on `document_column`, `document_row` or `document_cell` are missing. If you see "Something went wrong", the browser console has the reason. "column document_column.field_key does not exist" means section 11's SQL hasn't been run. If it names `column_type` instead, run the SQL in [Column types](#column-types).

---

## 8. Saving changes

> **Done in the app.** Every document change now saves. Your database needs `can_edit_document`, the write policies and grants, and the three functions in this section: `create_document`, `save_document` and `can_edit`. To-dos and events follow the same patterns: see `supabase/todo_functions.sql`, `lib/todos.ts` and `lib/useTodos.ts`, or `supabase/event_functions.sql`, `lib/events.ts` and `lib/useEvents.ts`.

These are the document actions in the `lib/state.tsx` reducer and the tables they affect:

| Action | Tables |
|---|---|
| `ADD_DOCUMENT` (done) | `document`, `document_department`, `document_column` |
| `UPDATE_DOCUMENT` (done) | Any of the document tables, depending on what changed |
| `DELETE_DOCUMENT` (done) | `document` (your cascades remove its contents) |
| `UPDATE_ENTRY` (done) | `document_cell`, from the borrowing tracker |

A reducer can't wait for a network request. So save first, then dispatch what changed.

**Worked example: editing one cell.** It touches a single table, so it's the best one to start with. It has three parts:

**1. The request** is `saveCell` in `lib/documents.ts`. It only talks to Supabase, and throws an error if anything goes wrong.

**Where:** Already in `lib/documents.ts`.

```js
export async function saveCell({ productionId, documentId, rowId, columnId, value }) {
  const { data, error } = await supabase
    .from("document_cell")
    .upsert({
      production_id: productionId,
      document_id: documentId,
      row_id: rowId,
      column_id: columnId,
      value,
    })
    .select(); // return what was saved, so it can be checked
  if (error) throw error;
  if (data.length === 0) throw new Error("No cell was saved.");
}
```

- **`upsert`** updates the cell if it exists and inserts it if not. You need both, because rows made before a column was added have no cell for it.
- **`.select()` returns what was saved.** When RLS blocks an `update` or `delete`, you often get *no error* and zero rows, so check the result.
- It needs `insert` and `update` grants on `document_cell`, with a policy for each.
- The column's database id comes from `toDocument()`, which now keeps it as `id` next to `key` and `label`.

**2. The hook** is `useSaveCell` in `lib/useSaveCell.ts`. It joins the request to the app. Without the details, it does this:

**Where:** Already in `lib/useSaveCell.ts`, inside `saveCell`. This version is shortened.

```js
setSaveError("");
try {
  await saveCellToDatabase({ /* ids and value */ });      // save first
  dispatch({ type: "UPDATE_ENTRY", /* ... */ });          // then show it
} catch (error) {
  setSaveError("That change wasn't saved. ...");          // or say why not
}
```

It also skips the request if the value didn't change, and gives a different message for error code `42501`, which means the person doesn't have permission.

**3. The page** is the borrowing tracker. It calls `saveCell(documentId, entryId, key, value)` where it used to call `dispatch`. It shows "Saving…" while `isSaving(entryId, key)` is true, and `saveError` in a paragraph with the `error-message` class. The document page uses the same hook for checkboxes clicked outside edit mode.

**Second example: deleting a document.** This is `deleteDocument` in `lib/documents.ts`:

**Where:** Already in `lib/documents.ts`, inside `deleteDocument`.

```js
const { data, error } = await supabase
  .from("document")
  .delete()
  .eq("id", documentId) // which document to delete
  .select("id");        // return what was deleted, so it can be checked
if (error) throw error;
return data.length > 0;
```

- **Always filter a delete.** `.eq("id", documentId)` means "where id equals documentId". Without a filter, a delete applies to every document the person can edit.
- **A blocked delete isn't an error.** Saving a cell you can't edit gives error `42501`, but a delete just finds nothing to remove. So this returns `false`, and the message says the person may not have permission.
- **You only delete the parent.** `on delete cascade` removes a document's columns, rows, cells and shares. Those cascades aren't stopped by the policies on the other tables.
- `useDelete` in `lib/useDelete.ts` is the hook. The documents list and each document's own page both use it.

To check your cascades, run this. Every row should say `CASCADE`:

**Where:** Run it any time. It only reads, so there's nothing to save.

```sql
select conrelid::regclass as in_table, confrelid::regclass as points_to,
       case confdeltype when 'c' then 'CASCADE' else 'blocks the delete' end as on_delete
from pg_constraint
where contype = 'f'
  and confrelid in ('production_manager.document'::regclass,
                    'production_manager.document_row'::regclass,
                    'production_manager.document_column'::regclass)
order by 1, 2;
```

**Third example: creating a document.** This changes three tables. Separate requests could leave you with half a document if one failed. A database function succeeds or fails as a whole:

**Where:** Already in `supabase/03_functions.sql` and your database.

```sql
-- Creates a document with its department and columns. The department can be null.
-- p_columns is a list in order:
--   [{"title": "Location", "field_key": "location", "type": "dropdown",
--     "options": ["Palace", "Upstage"]}, ...]
-- A column without a type is text.
create or replace function production_manager.create_document(
  p_production_id bigint,
  p_name text,
  p_document_type text,
  p_public_permission text,
  p_department text,
  p_columns jsonb
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_document_id bigint;
begin
  insert into production_manager.document
    (production_id, creator_id, name, document_type, public_permission)
  values (
    p_production_id, private.current_user_id(), p_name, p_document_type, p_public_permission
  )
  returning id into v_document_id;

  if p_department is not null then
    insert into production_manager.document_department (production_id, document_id, department_id)
    select p_production_id, v_document_id, pd.department_id
    from production_manager.production_department pd
    join production_manager.department d on d.id = pd.department_id
    where pd.production_id = p_production_id and d.department_name = p_department;
    if not found then
      raise exception 'No department called % in this production', p_department;
    end if;
  end if;

  insert into production_manager.document_column
    (production_id, document_id, column_title, field_key, column_type, options, position)
  select
    p_production_id, v_document_id, c.value ->> 'title', c.value ->> 'field_key',
    coalesce(c.value ->> 'type', 'text'), coalesce(c.value -> 'options', '[]'), c.position
  from jsonb_array_elements(p_columns) with ordinality as c (value, position);

  return v_document_id;
end;
$$;

revoke execute on function
  production_manager.create_document(bigint, text, text, text, text, jsonb)
from public;
grant execute on function
  production_manager.create_document(bigint, text, text, text, text, jsonb)
to authenticated;
```

The app calls it with `rpc`, and gets back whatever the function returns:

**Where:** Already in `lib/documents.ts`, inside `createDocument`. This version is shortened.

```js
const { data, error } = await supabase.rpc("create_document", {
  p_production_id: productionId,
  p_name: title,
  // ...and the rest, named exactly as they are in the SQL
});
```

If the browser console says it "Could not find the function", the SQL hasn't been run yet, or a name in the `rpc` call doesn't match.

- **The database fills in `creator_id`** from the login, so the app never sends it.
- **Anyone with a role can create one,** except guests, whose `rank_level` is 0. `private.can_create_documents` in `02_access.sql` decides, and the insert policy on `document` uses it. `canCreateDocuments` in `lib/state.tsx` follows the same rule to hide the "New document" button. This is separate from view or edit access, which belongs to each document.
- **A document can have no department.** The app sends `null`, and nothing is added to `document_department`. Only the creator and Exec can always edit it. The app calls it "Full production" (`FULL_PRODUCTION` in `lib/documents.ts`) and lists it under every department's filter, because it affects everyone. That only changes where it's listed, not who can open it.
- **Creating takes two requests.** `createDocument` returns the new id, then `loadDocument` loads the document back, because the app needs its columns' ids. If only the second fails, the message says to reload, since trying again would make a duplicate.
- **Suggested columns save their `field_key`,** even if they're renamed. That's how the app still recognizes "Status" when it's called something else.
- **Each column saves its `type` and `options`** too. See [Column types](#column-types).
- **`public_permission` is for everyone else.** `none`, `view` or `edit` decides what the rest of the production can do. The creator, the document's department and Exec can always edit, because `can_edit_document` checks for them separately.
- **It ignores a second click while saving,** or you'd get two documents. The hook uses `useRef` for this, because state doesn't change until React redraws the page.

The hook is `useCreateDocument` in `lib/useSaveDocument.ts`.

**Fourth example: Save and Cancel.** While someone edits a document, the page changes a *draft*, which is a copy that only exists in the browser. Cancel throws the draft away, so there's nothing to undo in the database. Save sends everything that changed to one function:

**Where:** Already in `supabase/03_functions.sql` and your database.

```sql
-- Saves everything changed while editing a document, or nothing if any part
-- fails. p_changes has only what changed, and every part is optional:
--   {"name": "Props", "public_permission": "view",
--    "department": {"from": "Props", "to": "Scenic"}, (null means no department)
--    "deleted_rows": ["4"],
--    "new_columns": [{"id": "new-1", "title": "Notes", "type": "text", "options": []}],
--    "changed_columns": [{"id": "7", "type": "dropdown", "options": ["Palace"]}],
--    "new_rows": ["new-2"],
--    "linked_rows": [{"id": "new-3", "source_document": "1", "source_row": "2"}],
--    "cells": [{"row": "new-2", "column": "new-1", "value": "Fragile"}]}
create or replace function production_manager.save_document(p_document_id bigint, p_changes jsonb)
returns void
language plpgsql
security invoker -- run as the person calling it, so the policies still apply
set search_path = ''
as $$
declare
  v_production_id bigint;
  v_item jsonb;
  v_id bigint;
  v_real_ids jsonb := '{}'; -- temporary id -> real id, for new rows and columns
  v_updated int;
begin
  -- The policies would block the changes anyway, but some of them silently.
  if private.can_edit_document(p_document_id) is not true then
    raise exception 'You can''t edit this document' using errcode = '42501';
  end if;

  select production_id into v_production_id
  from production_manager.document
  where id = p_document_id;

  delete from production_manager.document_row
  where document_id = p_document_id
    and id in (select value::bigint from jsonb_array_elements_text(p_changes -> 'deleted_rows'));

  for v_item in select value from jsonb_array_elements(p_changes -> 'new_columns') loop
    insert into production_manager.document_column
      (production_id, document_id, column_title, column_type, options, position)
    values (
      v_production_id, p_document_id, v_item ->> 'title',
      coalesce(v_item ->> 'type', 'text'), coalesce(v_item -> 'options', '[]'),
      (select coalesce(max(position), 0) + 1
       from production_manager.document_column where document_id = p_document_id)
    )
    returning id into v_id;
    v_real_ids := v_real_ids || jsonb_build_object(v_item ->> 'id', v_id);
  end loop;

  for v_item in select value from jsonb_array_elements(p_changes -> 'changed_columns') loop
    update production_manager.document_column
    set column_type = v_item ->> 'type',
        options = v_item -> 'options'
    where id = (v_item ->> 'id')::bigint
      and document_id = p_document_id;
    if not found then
      raise exception 'That column no longer exists' using errcode = '23503';
    end if;
  end loop;

  for v_item in select value from jsonb_array_elements(p_changes -> 'new_rows') loop
    insert into production_manager.document_row (production_id, document_id, position)
    values (
      v_production_id, p_document_id,
      (select coalesce(max(position), 0) + 1
       from production_manager.document_row where document_id = p_document_id)
    )
    returning id into v_id;
    v_real_ids := v_real_ids || jsonb_build_object(v_item #>> '{}', v_id);
  end loop;

  -- Rows that link to a row in another document. That row keeps the values.
  for v_item in select value from jsonb_array_elements(p_changes -> 'linked_rows') loop
    insert into production_manager.document_row
      (production_id, document_id, position, source_document_id, source_row_id)
    values (
      v_production_id, p_document_id,
      (select coalesce(max(position), 0) + 1
       from production_manager.document_row where document_id = p_document_id),
      (v_item ->> 'source_document')::bigint,
      (v_item ->> 'source_row')::bigint
    )
    returning id into v_id;
    v_real_ids := v_real_ids || jsonb_build_object(v_item ->> 'id', v_id);
  end loop;

  insert into production_manager.document_cell
    (production_id, document_id, row_id, column_id, value)
  select
    v_production_id,
    p_document_id,
    coalesce(v_real_ids ->> (c ->> 'row'), c ->> 'row')::bigint,
    coalesce(v_real_ids ->> (c ->> 'column'), c ->> 'column')::bigint,
    c ->> 'value'
  from jsonb_array_elements(p_changes -> 'cells') as c
  on conflict (production_id, document_id, column_id, row_id)
    do update set value = excluded.value;

  -- Access changes go last, because they can take away this person's own access.
  if p_changes -> 'department' ->> 'to' is not null then
    insert into production_manager.document_department (production_id, document_id, department_id)
    select v_production_id, p_document_id, pd.department_id
    from production_manager.production_department pd
    join production_manager.department d on d.id = pd.department_id
    where pd.production_id = v_production_id
      and d.department_name = p_changes -> 'department' ->> 'to'
    on conflict do nothing;
    if not exists (
      select 1
      from production_manager.document_department dd
      join production_manager.department d on d.id = dd.department_id
      where dd.document_id = p_document_id
        and d.department_name = p_changes -> 'department' ->> 'to'
    ) then
      raise exception 'No department called % in this production', p_changes -> 'department' ->> 'to';
    end if;
  end if;

  -- One statement, so both parts are checked against the access they had before.
  with moved as (
    delete from production_manager.document_department dd
    using production_manager.department d
    where dd.document_id = p_document_id
      and d.id = dd.department_id
      and d.department_name = p_changes -> 'department' ->> 'from'
      and d.department_name is distinct from p_changes -> 'department' ->> 'to'
  ),
  updated as (
    update production_manager.document
    set name = coalesce(p_changes ->> 'name', name),
        public_permission = coalesce(p_changes ->> 'public_permission', public_permission)
    where id = p_document_id
    returning 1
  )
  select count(*) into v_updated from updated;

  if v_updated = 0 then
    raise exception 'You can''t edit this document' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function production_manager.save_document(bigint, jsonb) from public;
grant execute on function production_manager.save_document(bigint, jsonb) to authenticated;
```

- **Only the changes are sent.** `findChanges` in `lib/documentChanges.ts` compares the draft with the saved document. If two people edit different cells, neither save undoes the other. If they edit the same cell, the last save wins.
- **New rows and columns get temporary ids,** such as `new-1`, so their cells can say where they belong. The function replaces them with the real ids.
- **If one part fails, nothing is saved,** and the draft stays open. For example, error `23503` means that someone else deleted a row you were editing.
- **Access changes go last,** in one statement, because choosing `none` or `view` can take away your own access. The page asks first if it would.
- **The document is loaded again afterwards,** to get the real ids and check what the person can do now.
- **Leaving would lose the draft,** so `useWarnBeforeLeaving` asks first. It covers links, the Back and Forward buttons, reloading and logging out. The Back button's check starts in `instrumentation-client.ts`, which runs before Next.js does. Otherwise Next.js would hear about the click first and leave the page.

The hook is `useSaveDocument`, in the same file as `useCreateDocument`.

Functions you call from the app go in `production_manager`, since that schema is exposed. Leave them as the default `security invoker`, so they still follow the person's access rules. By default anyone can call a new function, so `revoke execute ... from public` and grant it to `authenticated`, as in section 5.

**Hiding what someone can't use.** The app hides the edit controls on documents a person can only view. Working that out in the browser would mean repeating `can_edit_document` in JavaScript, so the database answers instead:

**Where:** Already in `supabase/03_functions.sql` and your database.

```sql
-- Adds "can_edit" to documents, for the person asking. Because it takes a
-- document as its input, the API lets you select it like a column.
create or replace function production_manager.can_edit(production_manager.document)
returns boolean
language sql stable
security invoker
set search_path = ''
as $$
  select private.can_edit_document($1.id)
$$;

revoke execute on function production_manager.can_edit(production_manager.document) from public;
grant execute on function production_manager.can_edit(production_manager.document) to authenticated;
```

A function that takes a table's row works like an extra column, so `loadDocuments` just adds `can_edit` to its `select`. `useSaveDocument` loads the document again after saving, so this stays right when someone changes their own access.

This only makes the app clearer. The policies are what protect the data.

**Check it worked:** edit a document's title, a cell and a row, click **Cancel**, and confirm it all goes back. Make the changes again, click **Save**, reload, and confirm they're still there. Then turn off your Wi-Fi, try to save, and confirm you see the message and your draft is still open.

---

## 9. Private documents

> **Your turn.** `can_view_document` and the read policies for documents, cells and shares are complete. Before loading documents, add the read policies for `document_row`, `document_column` and `document_department`. Before saving, write `can_edit_document` and the write policies.

The app's original rule was that anyone can see a shared document, but only its department and Exec can see a private one. That check ran in the browser, so it hid documents without protecting them.

The database version below follows the same rule and adds your two share tables. First, give `document_user_share` a permission, like `document_department_share` has:

**Where:** The column is already in `supabase/01_tables.sql` and your database.

```sql
alter table production_manager.document_user_share
  add column permission text not null default 'view'
    check (permission in ('view', 'edit'));
```

Then create the function and policies:

**Where:** Already in `supabase/02_access.sql` and your database.

```sql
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

create policy "Read documents you can view"
on production_manager.document for select to authenticated
using (
  creator_id = (select private.current_user_id())
  or private.can_view_document(id)
);

create policy "Read cells of documents you can view"
on production_manager.document_cell for select to authenticated
using (private.can_view_document(document_id));

create policy "Read department shares of documents you can view"
on production_manager.document_department_share for select to authenticated
using (private.can_view_document(document_id));

create policy "Read user shares of documents you can view"
on production_manager.document_user_share for select to authenticated
using (private.can_view_document(document_id));
```

**How sharing works**

- **With a department:** `rank_id` is a minimum, so that rank and anyone above it in the department get access. Blank means the whole department.
- **With one person:** a row in `document_user_share` gives them access whatever their role.
- **`view` or `edit`:** both allow reading. In `can_edit_document`, count a share only if its `permission` is `edit`.

**What's left for you:** the same read policy for `document_row`, `document_column` and `document_department`, then a `can_edit_document` function for the write policies. Forgetting `document_cell` would leave private contents readable even with the document itself hidden.

- **Why a function?** If a policy on `document` reads `document_department`, whose policy reads `document`, Postgres stops with "infinite recursion detected in policy". A `security definer` function skips those inner checks.
- **Why check the creator separately in the first policy?** When you insert a document and ask for it back, the function can't see the brand-new row yet.
- **One difference from today:** creators can always see their own documents. Remove both creator checks if you don't want that, but then inserting a document and reading it back needs another approach.
- **Update policies need two parts.** `using` checks the row before the change, and `with check` checks it afterwards.

### Testing as different people

The SQL Editor normally runs as an administrator and **skips RLS**, so everything looks allowed. To act as someone, use their id from the Authentication Users page:

**Where:** Run it any time, all together, after pasting in a user id. `rollback` undoes everything, so there's nothing to save.

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "PASTE-THEIR-USER-ID", "role": "authenticated"}', true);
select name from production_manager.document order by name;
rollback;
```

| Person | Costume measurements | Audition notes |
|---|---|---|
| Mrs. Peacock (Costumes) | Visible | Hidden |
| Mrs. White (Lighting) | Hidden | Hidden |
| Miss Scarlet (Exec) | Visible | Visible |

Check `document_cell` the same way, and check that nobody can edit what they shouldn't.

---

## 10. Linking items between documents

> **Already done in the app.** Your database still needs the SQL, in this order:
>
> 1. Step b's SQL, if you haven't run it
> 2. Step e's SQL
> 3. All of `supabase/03_functions.sql`, which has the current `save_document`, step f's `count_links` and step g's `hidden_links`
>
> Then run `supabase/check.sql`. It should return no rows.

The goal: an item lives in one document, other documents can refer to it, and a change shows up everywhere. The way to get that is to **store a link, not a copy**. With only one stored value, nothing can get out of sync.

Build this after loading, saving and private documents work, because it relies on all three.

**a. Give columns a stable name.** Links rely on the `field_key` column you added in [section 11](#11-schema-decisions-to-make). It's how the app knows that "Item" in one document means the same as "Piece" in another.

**b. Let a row point to another row.**

**Where:** Run it once, if you haven't. Already saved at the end of `supabase/01_tables.sql`.

```sql
alter table production_manager.document_row
  add column source_document_id bigint,
  add column source_row_id bigint,
  add constraint document_row_source_fkey
    foreign key (source_row_id, production_id, source_document_id)
    references production_manager.document_row (id, production_id, document_id)
    on delete set null (source_row_id, source_document_id),
  add constraint document_row_source_complete
    check ((source_row_id is null) = (source_document_id is null)),
  add constraint document_row_not_own_source
    check (source_row_id <> id);

create index document_row_source_idx
  on production_manager.document_row (source_row_id);
```

- An ordinary row leaves both new columns blank. A linked row fills in both.
- The foreign key reuses the row's own `production_id`, so a link can't cross into another production.
- If the original is deleted, `on delete set null` clears the link and keeps the row. The two columns are listed because `production_id` must not be cleared. This needs Postgres 15 or newer, which `select version();` will tell you.
- To create a link, insert a `document_row` with the two source ids and **no cells** for the shared columns. `save_document` does this for each item in `linked_rows`.

**Picking an item.** While editing, **Link an item** opens `components/LinkPicker.tsx`. The choices come from `linkableItems` in `lib/state.tsx`. It leaves out:

- Other links, so people always link to the original
- Items this document already links to
- Documents that share no columns with this one, because the row would be blank

Choosing one adds a row to the draft that has only `sourceDocumentId` and `sourceRowId`. Like every other edit, it isn't saved until Save, and Cancel removes it. `findChanges` lists these rows separately, as `linked_rows`.

**c. Show the source's values.** This took four small changes, in three files. They're all in the app now.

**1. Ask for the new columns.**

**Where:** Already in `lib/documents.ts`. In `DOCUMENT_QUERY`, this is the `document_row` line. Without step b's SQL, no documents load.

```
document_row ( id, position, source_document_id, source_row_id, document_cell ( column_id, value ) )
```

**2. Keep them on each entry.**

**Where:** Already in `lib/documents.ts`. It's where `toDocument` starts each entry.

```js
const entry = { id: String(r.id) };
if (r.source_row_id) {
  entry.sourceRowId = String(r.source_row_id);
  entry.sourceDocumentId = String(r.source_document_id);
}
```

**3. Write the lookup.**

**Where:** Already in `lib/state.tsx`, above `getBorrowedEntries`, next to the other helpers that read documents.

```js
// Every loaded row, by its id, so linked rows can find their source.
export function allEntriesById(documents) {
  return new Map(documents.flatMap((d) => d.entries).map((e) => [e.id, e]));
}

// A linked row with its source's values filled in. Other rows don't change.
export function displayEntry(entry, entriesById) {
  if (!entry.sourceRowId) return entry;
  const source = entriesById.get(entry.sourceRowId);
  if (!source) return { ...entry, sourceHidden: true }; // no access to the source
  return {
    ...entry,
    ...source,
    // These still belong to the linked row, not its source.
    id: entry.id,
    sourceRowId: entry.sourceRowId,
    sourceDocumentId: entry.sourceDocumentId,
  };
}
```

**4. Use it on the document page.**

**Where:** Already in `app/documents/[id]/page.tsx`. It's inside `sortedEntries`, which also lists `state.documents` in the square brackets at the end of its `useMemo`.

```js
const entriesById = allEntriesById(state.documents);
const copy = doc.entries.map((e) => displayEntry(e, entriesById));
```

Doing it before the sort means linked rows sort by the values people see.

The source's values replace the row's own wherever the keys match. A column that exists only in the linking document, such as Notes, keeps its own value.

Work this out when you display the row, as above, and don't save the result into state. Then one change to the source updates every linked row on screen too.

**d. Send people to the original.** A shared value belongs to the source, so it's only changed there. Its cell is a link, with an icon, that opens the source document. This is already in the app:

- `sourceDocument` in `lib/state.tsx` says which document a cell's value comes from. A column is shared if the source has a column with the same key.
- The table in `app/documents/[id]/page.tsx` shows a link when there is one, and an ordinary cell when there isn't. It checks before the ordinary cell's `onClick`, so linked cells can't be edited there.
- It's a real link, so unsaved changes still get the "Leave without saving?" question.

Cells that aren't shared, such as Notes, are edited and saved as usual.

**e. Protect private sources.** Reading needs nothing extra. Your cell policy checks the document each cell belongs to, so a private item's values never reach someone who can't open its document. The row shows "Private item" instead, and those cells can't be edited. Its own cells, such as Notes, still can.

**Where:** Already in `lib/state.tsx` (`isPrivateCell`) and `app/documents/[id]/page.tsx`, where the table shows each entry's cells. The app can't tell which columns a hidden source has, so it hides every blank one with a `fieldKey`, because only those can be shared.

Creating a link does need a rule, so people can only link to things they can see.

**Where:** Run it once, all together, after step b's SQL. The three new policies are already in `supabase/02_access.sql`.

```sql
drop policy "Edit rows of documents you can edit" on production_manager.document_row;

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
```

The old policy has to go, because Postgres allows a change when *any* policy allows it. It covered adding, changing and deleting, so each needs its own policy now. The update one has the same link check, or someone could add a link by editing an existing row.

**f. Warn before deleting an original.** Linked rows survive, but the shared values were only ever stored in the original, so those cells go blank. Tell people before that happens.

A normal count would miss links in documents the person can't open, because RLS hides them. This function counts them all, but returns only the number:

**Where:** Already in `supabase/03_functions.sql`. Run that whole file, which is safe to run again.

```sql
create or replace function production_manager.count_links(p_document_id bigint, p_row_id bigint default null)
returns bigint
language sql stable security definer
set search_path = ''
as $$
  select count(*)
  from production_manager.document_row l
  where l.source_document_id = p_document_id
    and private.can_view_document(p_document_id)
    and case
      when p_row_id is null then l.document_id <> p_document_id -- deleting the whole document
      else l.source_row_id = p_row_id                           -- deleting one row
    end
$$;

revoke execute on function production_manager.count_links(bigint, bigint) from public;
grant execute on function production_manager.count_links(bigint, bigint) to authenticated;
```

It's in `production_manager` rather than `private` because the app calls it directly. The `can_view_document` check stops people asking about documents they can't open.

**Where:** Already in `lib/documents.ts`, at the end of the file.

```js
// How many rows in other documents link to this row, or to any row in this
// document if rowId is left out.
export async function countLinks(documentId, rowId) {
  const { data, error } = await supabase.rpc("count_links", {
    p_document_id: documentId,
    p_row_id: rowId,
  });
  if (error) throw error;
  return data;
}
```

It's called just before `askConfirm` (the app's own pop-up, in `lib/confirm.ts`) in two places:

- `handleDeleteRow` in `app/documents/[id]/page.tsx`, for one row. Rows that aren't saved yet skip it, because nothing can link to them.
- `deleteDocument` in `lib/useDelete.ts`, for a whole document. `linkWarning` in the same file writes the message.

If the count fails, nothing is deleted, because the warning might have been needed.

After a delete, `withoutLinks` in `lib/state.tsx` clears the links from the app's copy too, as `on delete set null` does in the database. Losing access to a document is different: it still exists, so `HIDE_DOCUMENT` keeps the links and those rows show "Private item".

**g. See every link from the original.** A row that others link to has a count beside its number. Clicking it lists the documents that use it, and each one opens.

- `linksTo` in `lib/state.tsx` finds the links in documents this person can open. They're already loaded, so it needs no request.
- `hidden_links` counts the rest. Like `count_links`, it returns only numbers, so nobody learns which private documents use an item.
- `components/LinkList.tsx` shows both.

**Where:** The SQL is already in `supabase/03_functions.sql`. Run that whole file again, which is safe. Until then, only links in documents you can open are shown.

```sql
create or replace function production_manager.hidden_links(p_document_id bigint)
returns table (row_id bigint, links bigint)
language sql stable security definer
set search_path = ''
as $$
  select l.source_row_id, count(*)
  from production_manager.document_row l
  where l.source_document_id = p_document_id
    and private.can_view_document(p_document_id)
    and not private.can_view_document(l.document_id)
  group by l.source_row_id
$$;

revoke execute on function production_manager.hidden_links(bigint) from public;
grant execute on function production_manager.hidden_links(bigint) to authenticated;
```

**What to know**

- **Changing a shared value changes the original,** so it needs edit access to the source document. That's why linked cells open it instead of being edited in place.
- **Always link to the original.** The picker never offers a row that is itself a link. This avoids chains and loops, which the database doesn't prevent.
- **Other people see changes on their next load.** To update screens that are already open, look into [Supabase Realtime](https://supabase.com/docs/guides/realtime).
- **The Borrowing tracker can stay automatic.** It finds every borrowed item without anyone adding links. It skips linked rows by itself, because they have no Source value of their own. That's another reason not to save the result of `displayEntry` into state.

**Check it worked:** link the Wool coat into a second document, change its status in the original, and open the second document. Both should show the new status. Then link an item from a private document and sign in as someone without access. They should see "Private item". Finally, delete an original: the warning should appear, and the linked row should stay with its own notes.

---

## 11. Schema decisions to make

> **All decided.** Run the SQL for 1 and 2 before loading documents. 4 has its SQL in section 9, and 3 and 7 are [below](#people-who-leave).

There isn't one right answer to most of these.

1. **How will the app recognize special columns?** *Decided: a `field_key` column.* See [Special columns](#special-columns) below.
2. **Where do tracker-only values go?** *Decided: nowhere new.* The responsible person is worked out from roles, and the dates come from the document's own columns. See [Tracker values](#tracker-values) below.
3. **What happens to someone's documents when they leave?** *Decided: everything is kept.* People are marked as having left instead of being deleted. See [People who leave](#people-who-leave) below.
4. **What can `document_user_share` do?** *Decided: view or edit.* It gets a `permission` column, like `document_department_share`. The SQL is in [section 9](#9-private-documents).
5. **Which permission values are allowed?** *Decided: `none`, `view` and `edit`,* which the app now offers. A `check` constraint stops anything else being saved:

   **Where:** Already in `supabase/01_tables.sql`. Run it if `supabase/check.sql` says `document_public_permission_check` is missing.

   ```sql
   alter table production_manager.document
     add constraint document_public_permission_check
     check (public_permission in ('none', 'view', 'edit'));
   ```

6. **Who can delete or rename?** *Decided: anyone who can edit the document.* Use `can_edit_document` in both the update and delete policies on `document`.
7. **What keeps `last_edited` current?** *Decided: triggers.* See [Edit times](#edit-times) below.

### Special columns

The Borrowing tracker needs to know which column is Source, and Status gets colored labels. Matching on the title breaks when someone renames "Source" to "From". `field_key` holds a name that never changes, while the title stays free to change.

**Where:** Already in `supabase/01_tables.sql` (the column and index), `supabase/seed.sql` (the sample values) and your database.

```sql
alter table production_manager.document_column add column field_key text;

-- A document can't have two columns with the same key. Custom columns leave it blank.
create unique index document_column_field_key_unique
  on production_manager.document_column (document_id, field_key);

-- Fill it in for the sample lists, using the keys the app already uses.
update production_manager.document_column c
set field_key = case c.column_title
  when 'Piece' then 'piece'
  when 'Quantity' then 'quantity'
  when 'Character' then 'character'
  when 'Location' then 'location'
  when 'Source' then 'source'
  when 'Return by' then 'returnBy'
  when 'Status' then 'status'
end
from production_manager.document d
where d.id = c.document_id
  and d.document_type in ('Piece list', 'Build list');
```

When you save a new document (section 8), store each suggested column's `key` as its `field_key`. Leave it blank for columns people add themselves, whose keys start with `col-`.

### Column types

Each column has a `column_type`, which decides how its cells are edited, shown and sorted. A dropdown keeps its choices in `options`, as a list.

| Type | What a cell holds |
|---|---|
| `text`, `long_text` | Anything |
| `number` | A number |
| `date` | A date, like `2026-12-10` |
| `dropdown` | One of the column's `options` |
| `checkbox` | `Done`, or nothing |
| `checkbox_progress` | `In progress`, `Done`, or nothing |
| `person` | A person's name |

**Where:** Already in `supabase/01_tables.sql`. For a database that was set up earlier, run `supabase/updates/column_types.sql` once, then `supabase/03_functions.sql` again. It also gives your existing columns the types the app used to guess.

- **Cells are still text.** The database doesn't check that a value fits its column's type. That's what lets someone change a type without losing anything: a value that doesn't fit stays until it's edited.
- **A person is saved as a name, not an id.** It's simple and works with names typed earlier, but it won't change if the person's name does.
- **The tracker's columns keep their type.** The app doesn't let people change Quantity, Source, Return by, Status or Date returned, but the database doesn't enforce it.
- **If two people change the same column's options,** the last one to save wins.

The rules are in `lib/columnTypes.ts`.

### Tracker values

**Date returned** is an ordinary column that new piece lists suggest. If a document has it, the tracker shows the date and lets you edit it. If not, the tracker shows "—" and can't be edited, because there's nowhere to save the date. **Return by** works the same way: it can be edited in the tracker when the document has that column.

This adds the column to the sample piece lists and fills in the one date the app already has.:

**Where:** Already in `supabase/seed.sql` and your database. Running it again would fail.

```sql
insert into production_manager.document_column
  (document_id, production_id, column_title, position, field_key)
select d.id, d.production_id, 'Date returned', max(c.position) + 1, 'returnedOn'
from production_manager.document d
join production_manager.document_column c on c.document_id = d.id
where d.document_type = 'Piece list'
group by d.id, d.production_id;

insert into production_manager.document_cell
  (production_id, document_id, column_id, row_id, value)
select piece.production_id, piece.document_id, returned.id, piece.row_id, '2026-11-20'
from production_manager.document_cell piece
join production_manager.document_column returned
  on returned.document_id = piece.document_id and returned.field_key = 'returnedOn'
where piece.value = 'Ceramic urn';
```

A column someone adds by hand and names "Date returned" has no `field_key`, so the tracker won't recognize it. If that matters to you, let people pick from the suggested columns when they add one.

**Responsible** is whoever holds the highest-ranking role in the document's department. The app works it out each time, so it stays right when roles change. The code is `highestRanked()` and `responsibleNames()` in `lib/state.tsx`, using the `rank_level` that `lib/people.ts` now loads.

- **A tie shows everyone.** In the sample data, Exec has a Stage Manager and a Producer at the same rank.
- **If nobody has a role in the department,** or the document is for the full production, it's the document's creator. Props is like this in the sample data.
- **If the creator has left too,** it's whoever has the highest rank in the production. House inventory is like this, because Mr. Boddy made it.

To let someone choose a different person later, add an optional Responsible column with its own `field_key`, and use this default when it's empty.

### People who leave

Deleting a person used to delete every document they created. Now they're marked instead, so their name and work stay:

| What happened | What to do | Column |
|---|---|---|
| They left the production | Tick `has_left` on their `production_member` row | `production_member.has_left` |
| Their login was deleted | Nothing, a trigger marks it | `user.account_deleted` |

Either way:

- **They lose access,** even to documents they created. Clearing `has_left`, or linking them to a login again, gives it back.
- **They're still the creator.** The document page says "Created by Mrs. Peacock (deactivated)".
- **They leave the Team page, the "Assign to" menu and the to-do filter, which only Exec has.** Exec can still see to-dos they were given under "All people". For the demo, the filter only lists the default production members (`TODO_MEMBERS` in `lib/state.tsx`) and whoever is logged in.
- **Someone current is responsible for borrowed items,** using the rules under [Tracker values](#tracker-values).

If someone has documents, the database refuses to delete them, because the foreign key from `document` to its creator no longer has `on delete cascade`.

**Where:** Run all of `supabase/updates/people_who_leave.sql` once, after `updates/column_types.sql` if you still need that one, then all of `supabase/03_functions.sql`. New projects only need the numbered files. The functions from sections 5 and 9 each got one more check, so `supabase/02_access.sql` has their current versions.

`isDeactivated` in `lib/people.ts` combines the two columns. `activePeople` in `lib/state.tsx` leaves those people out, and `personName` adds "(deactivated)".

**Later: archiving or deleting productions.** See [Admins and multiple productions](admins-and-productions.md) for how this fits in. A flag like `has_left` would suit archiving. Deleting a production takes two steps for now, because the database refuses while it still has documents: delete its documents, then the production.

### Edit times

A **trigger** is a function the database runs by itself when a table changes. Saving code can't forget it, whichever page the change came from. These are at the end of `supabase/03_functions.sql`:

- `set_last_edited` runs when a document's name, type or access changes.
- `touch_document` runs when its rows, columns, cells or department change. It ignores a cell that's saved again with the same value.

People can't set `last_edited` themselves, because their `update` grant doesn't include it. `touch_document` can, because it's `security definer`.

Changing an original doesn't mark the documents that link to it as edited. Deleting it does, because their links are cleared.

`timeAgo` in `lib/state.tsx` turns the time into text such as "2 hours ago".

### Saved preferences

The theme, the time zone, and every page's filters and sorting are saved in `user_preference`, so they follow a person to any device.

- **Each choice has its own row,** such as `theme` or `view:1:borrowing:status`. With one row per person instead, two open tabs would overwrite each other's changes.
- **The number in a name is the production.** Filters belong to one, because each production has its own departments and documents. Settings don't.
- **`value` is `jsonb`,** because some choices are text and others are lists.
- **Only the person can see theirs.** One policy covers reading and changing. Guests can't save any, so theirs last until they close the tab.
- **The calendar saves what's unchecked.** If it saved what's checked, a department added later would be hidden from everyone who had changed that filter.

To remember something new on a page, use `usePreference` from `lib/usePreference.tsx` in place of `useState`, and give it a name no other choice has. You don't need to change the database. Use `useSessionState` for things that should start fresh at each login, such as the month the calendar shows.

**Where:** Run `supabase/updates/user_preferences.sql` once. New projects only need the numbered files.

---

## 12. Opening a public demo

> **The demo is currently invite-only.** Only people you give an account to can get in, so skip this section unless you want to open it to everyone.
>
> - **What's hidden:** `IS_DEMO_PUBLIC` in `lib/state.tsx` is `false`. That hides "Continue as guest", "Create an account" and the guest banner, and the login page says it's a private demo.
> - **What keeps people out:** in Supabase, **Allow new users to sign up** and **Allow anonymous sign-ins** must both stay off. The switch only hides buttons.
> - **To invite someone,** add a user in the dashboard, as in [section 4](#4-login), and send them the email and password. If you've run step b, the account starts as a Costume Coordinator, who can edit shared documents. Otherwise, link it to a person as in section 5. You can also share a sample person's login instead.
> - **To open it to everyone,** work through this section. In step e, set `IS_DEMO_PUBLIC` to `true` and deploy again.

> **Your turn, and only after everything else works.** The app side (step c) and the cleanup files (step d) are done. Pass the checklist first, then run the SQL in steps a and b.
>
> Don't switch anything on in Supabase until step e.

Until now, only accounts you created could get in. This section lets in people you don't know, in two ways:

| | Guest | New account |
|---|---|---|
| Signs in with | One click | Email and password |
| Role | Guest, no department | Costume Coordinator |
| Can see | Shared documents | Shared documents and private Costumes ones |
| Can change | Nothing | Whatever your policies allow that role |

### Checklist: is it ready?

Test in the running app, not the SQL Editor, which skips your access rules. Every box should be ticked:

- [ ] Signed out, no page shows any data.
- [ ] Mrs. Peacock, Mrs. White and Miss Scarlet each see exactly what the table in section 9 says, including when they open a private document's address directly.
- [ ] Someone with view-only access to a document can't change anything in it. They can still make their own documents, because that depends on their role.
- [ ] Every save survives a reload, and a failed save shows an error. (Events and meetings are saved too. To hide their buttons, set `CAN_CHANGE_SCHEDULE` and `CAN_SCHEDULE_MEETINGS` in `lib/state.tsx` to `false`.)
- [ ] After logging out and in as someone else, nothing from the first person remains.
- [ ] Every table has RLS on (the query in section 2).
- [ ] Every `security definer` function checks who is calling, and `public` can't run any function it shouldn't.
- [ ] The secret key isn't in the project.
- [ ] The database holds only made-up data. Visitors will be able to read it.
- [ ] Your work is committed.

If a box isn't ticked, fix that first. A mistake that only affects three test accounts now would affect every visitor later.

**a. Make guests read-only.** Supabase calls guests *anonymous users*. The name is misleading: they get a real row in `auth.users` and the **`authenticated`** role, so every policy you've written already applies to them. These rules take away writing:

**Where:** Run it when you reach this step. Save it in a new file, `supabase/04_demo.sql`, along with the SQL in step b.

```sql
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
```

Normally, passing *any* policy is enough. A **restrictive** policy is different: it must pass *as well*. It never grants access by itself, so your existing policies still do that job.

These rules don't apply inside `security definer` functions. If one of yours saves data, add its own `private.is_guest()` check. If you add a table later, give it these policies too.

**b. Give each new person a place in the production.** Your app needs a person with a role, and a new account has neither. This trigger creates them whenever an account is made:

**Where:** Run it after step a. Save it at the end of `supabase/04_demo.sql`. In a new project, run that file after `seed.sql`, because it needs Antigone to exist.

```sql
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
```

- **The role is chosen here, never by the visitor.** Anything sent with a sign-up can be faked, so use it only for harmless things like a display name. To use a different starting role, change `'Costume Coordinator'`, but **don't make it an Exec role**.
- **An error here blocks every new account.** Supabase reports it as "Database error saving new user".
- **It also runs for accounts you add yourself.** To link one to a sample person as in section 5, first delete the `user` row the trigger made, because `auth_id` must be unique.

**c. The app side.** *Done, but hidden while `IS_DEMO_PUBLIC` is `false`.*

**Where:** Already in `components/LoginForm.tsx`. This version is shortened.

```js
// Guest
const { error } = await supabase.auth.signInAnonymously();

// New account
const { data, error } = await supabase.auth.signUp({
  email,
  password,
  options: { data: { display_name: displayName.trim() } },
});
// data.session is null if they still need to confirm their email
```

`AuthGate` notices the new session either way, the same as when someone logs in. What else changed:

- **Errors say what went wrong.** Supabase sends a code with each one, such as `anonymous_provider_disabled`, and `ERROR_MESSAGES` turns it into a sentence. Until step e, both ways in say they aren't open.
- **Guests get no editing controls.** `AuthGate` passes `session.user.is_anonymous` to `ProfileGate`, which marks every document, to-do and event as view-only. It does the same for anyone whose only role is Guest, or who doesn't have a position yet, even if they log in with an email and password. The database refuses their changes anyway. This only hides buttons that wouldn't work.
- **Guests aren't listed as people.** `lib/people.ts` sets `isGuest` for anyone whose only role has rank 0, and `activePeople` leaves them out. That covers the Team page and every menu of people.
- **Guests start on "All departments",** because their role has no department.
- **Visitors are told that an account previews the Costume Coordinator role.** The wording is in `components/LoginForm.tsx` and `components/GuestBanner.tsx`, which guests see on the Overview page. If you change the starting role in `04_demo.sql`, change it there too.
- **The sign-up form asks for a display name,** not a real one, and says that visitors can see what people type and that it may be erased.

**d. Prepare for clutter and mischief.** *Written, and yours to run.* New accounts can change shared documents, and Supabase never deletes old guests.

| Run | When | What it does |
|---|---|---|
| `supabase/reset_documents.sql` | The sample documents are a mess | **Deletes every document in Antigone,** including yours, then adds the samples again. People and logins stay |
| `supabase/delete_old_guests.sql` | Now and then | Deletes guests older than 30 days, and leaves other accounts alone |

**Where:** Run them in the Supabase SQL Editor. Neither can be undone.

- **Each one succeeds or fails as a whole,** because everything is inside one `do` block.
- **The reset doesn't delete the production,** because that would remove everyone's membership.
- **The order matters for guests.** Deleting the login first would clear `auth_id`, so nothing would show that their `user` row belonged to a guest.
- **The sample documents are now in two files.** If you change them in `seed.sql`, change `reset_documents.sql` too.

**e. Switch it on.** In the dashboard's Authentication settings:

1. **Decide about email confirmation.** Supabase's built-in email only delivers to members of your Supabase project team, so visitors would never get their confirmation. Either set up your own email provider (custom SMTP), or turn off **Confirm email**. Turning it off means people can sign up with an address that isn't theirs. That's tolerable for a demo with made-up data, but not for a real product.
2. **Set up the CAPTCHA** by following [the steps below](#setting-up-the-captcha), before you let anyone in.
3. Turn on **Allow anonymous sign-ins** and test as a guest.
4. Turn on **Allow new users to sign up** and test a new account. If guest sign-in failed in step 3, try it again now. Supabase's docs don't say whether it depends on this setting.

The buttons for steps 3 and 4 only show once `IS_DEMO_PUBLIC` in `lib/state.tsx` is `true`. Try them on your computer first, then deploy.

Guest sign-ins are limited to 30 an hour from one network address by default. A whole class on the same Wi-Fi could reach that.

**Check it worked:** use a private browser window for each.

- A guest sees the seven shared documents and neither private one. In the Fitting schedule, two characters say "Private item".
- A guest can't save anything. Try it from the browser console too, not just the page.
- A new account sees Costume measurements but not Audition notes.
- Your original test accounts still behave as they did in the checklist.

### Setting up the CAPTCHA

The login page can show Cloudflare Turnstile, which often needs no puzzle. `components/Captcha.tsx` shows it, and `LoginForm` sends its token to Supabase with every login, guest visit and new account. It stays off until you set a site key.

**Follow the steps in this order.** Once CAPTCHA protection is on in Supabase, every login needs a token, including yours. If the site doesn't have its key by then, nobody can log in.

1. **Make a widget.** In the Cloudflare dashboard, create a free Turnstile widget. Add your live site's address and `localhost` as its hostnames. You get two keys:

   | Key | Where it goes |
   |---|---|
   | Site key (public) | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, in the next two steps |
   | Secret key | Only in Supabase, in step 4. Never in the project |

2. **On your computer,** add the site key to `.env.local`, then restart `npm run dev`. The check should appear on the login page, and logging in should still work.
3. **On the live site,** add the same variable to your Vercel project's environment variables, then deploy again. `NEXT_PUBLIC_` values are only read while the app is being built. Check that it appears there too.
4. **In Supabase,** open the Authentication settings and find **Bot and Abuse Protection**. Turn on **Enable CAPTCHA protection**, choose Turnstile, paste the secret key and save.
5. **Log in again** on your computer and on the live site.

If you get locked out, turn CAPTCHA protection off again in Supabase. That doesn't need the app.

- **Each token works once and expires after five minutes.** The form gets a new one after every attempt by giving `Captcha` a new `key`, which makes React start it again.
- **To try it without a widget,** use Cloudflare's test site keys: `1x00000000000000000000AA` always passes and `2x00000000000000000000AB` always fails. Don't use them on the live site.

More: [Supabase's CAPTCHA guide](https://supabase.com/docs/guides/auth/auth-captcha) and [Cloudflare's test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/).

---

**To close the demo,** turn off both sign-up settings, then set `IS_DEMO_PUBLIC` to `false` and deploy again. That stops new visitors, but existing accounts and guests can still use the app until you delete them.

---

## 13. Suggested order, common mistakes and links

> **Reference.** Come back here to see what's next.

**Suggested order**

1. Fill in `.env.local` (section 1). *Done.*
2. Check RLS, add the grants, then expose the schema (section 2). *Done.*
3. Create test accounts and build the login page (section 4). *Done.*
4. Get the department query working (section 3). *Done.*
5. Link accounts to people and add the read policies (section 5). *Done.*
6. Replace "Viewing as" (section 6). *Done.*
7. Run the SQL for special columns and tracker values (section 11, items 1 and 2).
8. Add the read policies for documents and test them as three people (section 9).
9. Load documents into the app (section 7). *Done.*
10. Settle the remaining decisions (section 11, items 3 and 7). *Done.*
11. Write `can_edit_document` and the write policies (section 9).
12. Save document changes (section 8). *Done.*
13. Add links between documents (section 10). *Done.*
14. Optional: pass the checklist, then open the demo to guests and new accounts (section 12). *Currently invite-only.*
15. Add admins and a page for choosing productions. See [Admins and multiple productions](admins-and-productions.md).

Commit after each step, so you can always get back to something that works.

**Common mistakes**

- Putting the secret or `service_role` key in the app.
- Adding a table later and forgetting to turn on RLS for it.
- Ignoring `error`, or treating an empty list as "there's no data".
- Testing access only in the SQL Editor, where the rules don't apply.
- Protecting `document` but forgetting `document_cell`.
- Not restarting the dev server after changing `.env.local`.

**Official docs**

- [Using custom schemas](https://supabase.com/docs/guides/api/using-custom-schemas)
- [API keys](https://supabase.com/docs/guides/api/api-keys)
- [Row level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Password login](https://supabase.com/docs/guides/auth/passwords)
- [Managing user data](https://supabase.com/docs/guides/auth/managing-user-data)
- [Auth state changes](https://supabase.com/docs/reference/javascript/auth-onauthstatechange)
- [Database functions](https://supabase.com/docs/guides/database/functions)
- [Anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous)
- [CAPTCHA protection](https://supabase.com/docs/guides/auth/auth-captcha)
- [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
