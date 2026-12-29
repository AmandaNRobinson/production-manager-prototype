# Production Manager

A shared workspace for theater productions. It brings the schedule, to-dos, piece lists, and borrowed items together in one place, so a production team doesn't have to piece them together from chat threads and shared folders.

Everyone works from the same information, but pages open on what matters to each person's role. A costume designer starts with costume documents, for example, while a stage manager sees every department.

**Live site:** [production-manager-psi.vercel.app](https://production-manager-psi.vercel.app) (you need an account to log in)

## Features

- **Overview:** a countdown to opening night, your to-dos, production documents, and events for the next seven days.
- **Calendar:** events and to-do due dates by month, with checkbox filters for departments and event types. Click a day to see its details, including full event times. You can also schedule a meeting with someone, here or from Team & roles.
- **To-do list:** tasks grouped by who assigned them, with due dates, priorities, and departments. A to-do can be for several people or a whole department.
- **Documents:** piece lists, build lists, and notes, as tables you can shape to fit.
  - Columns can hold text, numbers, dates, dropdowns, checkboxes, or people.
  - Rows can link to an item in another document and stay up to date with it.
  - Each document's creator, its department, and Exec (the production's leads) can always edit it. Everyone else gets edit access, view access, or none.
- **Borrowing tracker:** every item with a source, gathered from all the documents you can open. Click an item to open its document. You can filter and sort the list, and update quantities and return dates in documents you can edit.
- **Team & roles:** who's on the production and what they do.

Each page remembers its filters and sorting until you log out or close the tab.

## Current status

This is a working prototype. Logins, people, roles, documents, and to-dos are stored in a database. These parts aren't finished:

- **To-dos are view-only.** They're loaded from the database, but adding, editing, deleting, and changing their status isn't connected yet, so those controls are hidden or turned off.
- **Events are samples.** They aren't saved to the database yet, so the button for creating them is hidden. To try it, set `CAN_CHANGE_SCHEDULE` to `true` in `lib/state.js`. Changes are lost when you reload the page. This also shows the to-do buttons, but don't use those yet: their form doesn't work with saved to-dos.
- **Meetings aren't saved either.** You can schedule one, but it's lost when you reload, and the other person doesn't see it or get notified. To hide the buttons, set `CAN_SCHEDULE_MEETINGS` to `false` in `lib/state.js`.
- **Changes don't appear live.** You need to reload to see what someone else changed.
- **The notification bell doesn't do anything yet.**
- **There's one production.** The app is set up for a sample production of *Antigone*, with a sample schedule built around the current month. Its first week can start at the end of the month before.
- **The demo is invite-only.** Accounts are created by hand in Supabase. Guest visits and a sign-up form are built but hidden. [Section 12 of the Supabase guide](docs/supabase-guide.md#12-opening-a-public-demo) explains how to open them, using `IS_DEMO_PUBLIC` in `lib/state.js`.

## Getting started

You need [Node.js](https://nodejs.org) 20.9 or later and a [Supabase](https://supabase.com) project.

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Set up the database, sample data, and logins by following [the backend README](supabase/README.md).

3. Copy the example settings file, then fill in your Supabase project's URL and publishable key:

   ```bash
   cp .env.example .env.local
   ```

   Never use a secret or `service_role` key here, because these values are sent to every visitor's browser.

4. Start the app:

   ```bash
   npm run dev
   ```

5. Open [localhost:3000](http://localhost:3000) and log in with an account you created in step 2.

## How it works

The app is built with [Next.js](https://nextjs.org) (App Router) and React, in plain JavaScript with CSS Modules. It has no server of its own: the browser talks directly to Supabase, which handles logins and stores the data. Access rules in the database decide which documents each person can see and change, so private documents are protected by more than a hidden button.

| Folder | What's in it |
|---|---|
| `app/` | The pages, one folder each, plus global styles and fonts |
| `components/` | The sidebar, forms, login, and other shared pieces |
| `lib/` | Shared state, sample events, and the code that loads and saves data |
| `supabase/` | SQL for the tables, access rules, functions, and sample data |
| `docs/` | Guides and project history |

## More documentation

- [Backend README](supabase/README.md): setting up and updating the database
- [Supabase guide](docs/supabase-guide.md): how the backend works, and why
- [Admins and multiple productions](docs/admins-and-productions.md): a guide to two planned features
- [Original assignment README](docs/assignment-readme.md): the usability study tasks and early design decisions

## Background and credits

Production Manager began as a project for CS 3041 at WPI. It was designed and directed by Amanda Robinson, and built with [Claude Code](https://claude.com/claude-code).

It uses the [Cal Sans](https://github.com/calcom/sans) and [Inter](https://rsms.me/inter/) fonts, and icons from [Font Awesome Free](https://fontawesome.com).
