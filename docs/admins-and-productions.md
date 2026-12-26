# Admins and multiple productions

This covers two features: admins, who run the whole production company, and a page for choosing or adding a production. It gives the shape of each one, the traps to watch for and what to read. The code is yours to work out. For the basics, see [the main guide](supabase-guide.md).

Build admins first, because only admins can add productions.

## Before you start

**Already in place**

- The tables allow for many productions, and one person can belong to several.
- The access rules check membership of each production, so people can't read a production they aren't in.
- Leaving is a flag (`has_left`) that nobody can change from the app yet. That's an obvious first job for admins.

**Still assumes one production**

| Where | What it assumes |
|---|---|
| `loadPeople` in `lib/people.js` | Your production is the first one your account is found in, and everyone who logs in has a role or membership somewhere |
| `components/ProfileGate.js` | There's nothing to choose between |
| `PageHeader.js`, `Sidebar.js`, `TopBar.js` in `components/` | The name is always "Antigone" |
| `OPENING_NIGHT_DAY` and `sampleDate()` in `lib/state.js` | The sample schedule is placed in the current month |
| Events and to-dos in `lib/state.js` | Every production has the same samples. Save these to Supabase first, or they'll look wrong in a new production |

---

## Part 1: Admins

### What an admin is

*Decided: someone in charge of the whole company.* They can add any production and manage any of them, whether or not they have a role in it.

So the flag belongs to the person: a column on `user`, such as `is_admin`. It has nothing to do with `production_member` or roles. Someone can be an admin and also design costumes for one show, and Exec still means the leads of a single production.

**Don't keep it in the account's `user_metadata`.** People can edit that themselves.

**Which documents can admins open?** *Decided: only the ones they could open as a member.* Admins manage people and productions, but being an admin doesn't open any documents. To work on a show's documents, they join it like anyone else, and then the usual rules apply: private documents stay with their creator, their department, Exec and anyone they're shared with.

This keeps documents from being opened by accident, but it isn't a wall. An admin can add themselves to a production or give themselves an Exec role, so only make someone an admin if you'd trust them with everything.

### In the database

Follow the pattern you already have for documents:

1. **A helper function** that answers "is this person an admin?". Model it on `private.current_user_id`, and it needs no production id.
2. **Policies** that let admins read every production and its members, roles and departments, and change the ones they manage: `production`, `production_member`, `position`, `production_department` and `production_role`.
3. **Grants** for those changes. Right now, signed-in people can only read those tables.

Things to think about:

- **Reading is separate from membership.** Most read policies ask `is_production_member`. Adding "or is an admin" to that function is the quickest way, but `can_create_documents` uses it too, so check every place it appears. Changing the policies one by one is slower and clearer.
- **Leave `can_view_document` and `can_edit_document` alone.** They check membership themselves, which is what keeps documents closed to admins who haven't joined.
- **Admins who aren't members can't create documents.** A document's creator must be a member of its production, because of its foreign key. They also need a role there. "New document" stays hidden until they have one.
- **A policy picks rows, not columns.** Use column grants to choose what can change, as you did for `document`.
- **Who can make someone an admin?** At first, only you, in Supabase. Nobody can change the `user` table from the app today, so nobody can promote themselves. If you ever allow updates to it, leave `is_admin` out of the grant.
- **The last admin.** If you later let admins remove each other, make sure one always remains. A trigger or a database function can refuse.

### In the app

- **Find the person first, then their productions.** `loadPeople` does the opposite: it finds you through `production_member`. An admin with no membership would get "You're not in a production". They also need to be able to read their own `user` row, which today's policy only allows through a shared production.
- **Expect someone with no role and no membership.** `currentPerson` is assumed to have a production, so check what uses its `productionId` and `roles`.
- Show the admin controls only to admins. The Team page is a natural place for managing people, and the productions page for adding shows.
- Hiding a button isn't security. The policies are, so also test as someone who isn't an admin.
- Save first, then update the screen, as `useDelete.js` does. An update that the policies hide returns no error and changes nothing, so check that a row came back.

### Adding people

There are two different jobs here:

- **Adding someone who already has an account** is an ordinary insert into `production_member`. Company admins can reasonably pick from a list of everyone, which needs a policy that lets them read all of `user`.
- **Creating an account for someone new** needs Supabase's secret key, which must never be in the app. That takes an Edge Function: a small piece of code that Supabase runs, holds the key and checks that the caller is an admin. You could skip this at first and keep creating accounts in the dashboard.

### What to read

| To learn about | Read |
|---|---|
| Policies | [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) |
| Limiting which columns can change | [Column Level Security](https://supabase.com/docs/guides/database/postgres/column-level-security), and [Privileges](https://www.postgresql.org/docs/current/ddl-priv.html) in the Postgres manual |
| A bigger system of roles, if you outgrow one flag | [Role-based access control](https://supabase.com/docs/guides/api/custom-claims-and-role-based-access-control-rbac) |
| Protecting the last admin | [Triggers](https://supabase.com/docs/guides/database/postgres/triggers) |
| Which key can go where | [API keys](https://supabase.com/docs/guides/getting-started/api-keys) |
| Creating accounts from the app | [Edge Functions](https://supabase.com/docs/guides/functions), [checking who called one](https://supabase.com/docs/guides/functions/auth) and [inviteUserByEmail](https://supabase.com/docs/reference/javascript/auth-admin-inviteuserbyemail) |

---

## Part 2: Choosing and adding productions

### Decide where the choice lives

The app needs to remember which production you're looking at.

| Option | Good for | Watch out for |
|---|---|---|
| **Remember it in the browser** (`localStorage`) | A small change: the page addresses stay the same | A link to a document doesn't say which production it's in |
| Put it in the address, such as `/productions/3/documents` | Links that always open the right production | Every page moves, and every link changes |

Start with the first. If you share links between productions a lot, move to the second.

### The page for choosing

- **Listing them** is a plain read of `production`. The policy decides what comes back: the ones this person is in, or all of them for an admin. You may want to show admins which ones they belong to.
- **Where it fits:** `ProfileGate` runs after login and before every page, so it's the place to notice that nothing has been chosen. If someone has only one production, skip the page, unless they're an admin. An admin should also get the page when there are no productions at all, so they can add the first.
- **What changes:** `loadPeople` should take the chosen production instead of finding one. Documents and departments already load by production id.
- **Switching** has to clear everything from the last production. A React `key` does this: `AuthGate` uses one so a new login starts fresh, and the production id can work the same way. Ask about unsaved changes first.
- **Don't trust the remembered id.** The person may have left that production since, or stopped being an admin, so check it against the list.
- **Replace "Antigone"** with the loaded name in the three components above.

### Adding a production

Only admins can do this, and they don't need a role in the new production.

A production needs several rows at once: the production, its departments and its roles. If one failed, you'd be left with half a production, so use one database function, like `create_document`.

- **Let the policies do the checking.** If admins may insert into those tables, the function can be `security invoker`, and anyone else is refused automatically.
- **Hide the button for everyone else.** The policies are still what stops them.
- **Departments and roles are shared.** `department` and `role` are the full lists, while `production_department` and `production_role` say which ones a production uses. A simple start is to copy the usual set.
- **Keep a department called Exec.** The access rules look for that exact name.
- **Don't add the admin as a member automatically.** Being in charge isn't the same as working on the show. Offer it as a choice instead.
- **Add someone to run it.** A new production is empty, so the next step is choosing people and giving them roles. Without anyone in Exec, only the creator and the document's department can open a private document.

### Later

- **Archiving** suits a flag on `production`, like `has_left`. Decide whether archived means hidden, read-only or both. Read-only belongs in the policies.
- **Deleting** is refused while a production still has documents, so delete those first, inside one function. Archiving is safer for real shows.
- **The public demo** adds every new account to Antigone by name, and must never make one an admin. Revisit that function in section 12 of the main guide if you have several productions.

### What to read

| To learn about | Read |
|---|---|
| Writing the function that adds a production | [Database Functions](https://supabase.com/docs/guides/database/functions), especially the difference between security definer and invoker |
| Calling it from the app | [rpc](https://supabase.com/docs/reference/javascript/rpc) |
| Adding a page | [Layouts and pages](https://nextjs.org/docs/app/getting-started/layouts-and-pages) |
| Putting the production in the address | [Dynamic routes](https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes) |
| Sending someone to another page | [useRouter](https://nextjs.org/docs/app/api-reference/functions/use-router) |
| Clearing the last production when switching | [Preserving and resetting state](https://react.dev/learn/preserving-and-resetting-state) |
| Sharing the current production with every page | [Passing data deeply with context](https://react.dev/learn/passing-data-deeply-with-context) |
| Remembering the choice | [localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) |

---

## How you'll know it works

Try these as real accounts in the app. The SQL Editor skips the access rules, so it can't show you.

- Someone who isn't an admin can't add a production or change a member, even by calling Supabase from the browser console.
- An admin with no roles can log in, see every production, add one and add people to it.
- An admin who hasn't joined a production sees none of its documents, even ones everyone in it can view. After joining without a role, they still can't open private ones.
- Nobody can make themselves an admin.
- Someone in two productions sees only one at a time, and nothing from the first remains after switching.
- Someone who has left no longer sees that production in the list.

As with every database change, update the files in `supabase/` too, then run `check.sql`.
