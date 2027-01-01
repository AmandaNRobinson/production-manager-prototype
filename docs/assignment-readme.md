# Production Manager

> This is the app's original README, written for a CS 3041 assignment. For the app itself, see the [current README](../README.md).

An interactive hi-fi prototype of a theater production workspace, built for a
usability study. It's a reimagined, functional rebuild of a hi-fi
prototype I designed in Framer, which itself followed an earlier lo-fi
wireframe I sketched in Figma. The production is **Antigone** (WPI Theatre).

## Running locally

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## What this is for

The underlying research problem (see the project proposal) is that theater
productions track schedules, piece lists, and borrowed items across Slack and
a shared Drive, which breaks down because different roles need different
views of the same information. This prototype exists to let four to six
interview subjects walk through specific tasks — scheduling an event and
catching a room conflict, reviewing a borrowing tracker, creating a piece
list, switching between roles, assigning a to-do to someone else, and
re-sorting a shared list — so the underlying concept can be evaluated before
any of it is real software.

## Evaluation tasks

> **Turn the event buttons on first.** They're hidden at the moment, because
> events aren't saved to the database yet, and scheduling an event needs them.
> To bring them back, change `CAN_CHANGE_SCHEDULE` to `true` near the top of
> `lib/state.tsx`. Scheduling a meeting with someone has its own setting there,
> `CAN_SCHEDULE_MEETINGS`. The live site needs to be deployed again to pick up
> either change.

Each role group below assumes you've logged in as one of that role's sample
people first. Their accounts have to be created in Supabase and linked to
the person (see `docs/supabase-guide.md`, sections 4 and 5).

### Producer / Stage Manager interviews

Suggested starting person: **Mr. Green** (Producer) or **Miss Scarlet** (Stage
Manager).

**1. Schedule an event and make sure it doesn't overlap another event in
the same space**
1. Open **Calendar** in the sidebar.
2. Click **+ New event**.
3. Fill in a Title, Type, and Department.
4. Pick a Date and Space that's already booked for an overlapping time —
   e.g. the **Wednesday before opening night** (**December 23** or
   **January 20**, depending on the month you're in) in the **Little
   Theatre** already has "Dress rehearsal" booked 18:00–21:00, so a
   Start/End of 19:00–20:00 there will conflict.
5. Click **Create event**. A warning banner appears naming the
   conflicting event, its time, and its space.
6. Either change the time/space and submit again, or click **Create
   anyway** to book over it regardless (the check is a warning, not a hard
   block — that's intentional, see "What's shallow" below).

**2. Review the Borrowing tracker to see where a department got its items**
1. Open **Borrowing tracker** in the sidebar.
2. Filter by **Department** to the department in question, or click the
   **Department** column heading to sort by it (Department and Status are
   each other's secondary sort, so rows stay grouped by status within each
   department). Click the heading again to flip the order, or click **#**
   to reset it.
3. Read the **Source** column on each row — that's where the item came
   from (Costume stock, Props Co-op, Scene Shop, Theatre stock).
4. Optionally also filter by **Source** or **Status** to narrow further.

### Designer interviews

Suggested starting person: **Mrs. Peacock** (Costume Designer) or **Mrs.
White** (Lighting Designer).

**1. Create a piece list and add to it**
1. Open **Documents** in the sidebar.
2. Click **+ New document**.
3. Enter a Title, pick your Department, and leave Kind as **Piece list**
   (its default columns — Piece, Character, Source, Return by, Status —
   show up greyed-out, ready to rename, remove, or add to).
4. Click **Create document** — you land on the new document's page,
   ready to edit.
5. Click the **plus** under the last row, fill in the cells, then press
   Enter or click the check. Repeat for more pieces, then click **Save**.
   Character, Source, Location, Scene and Owner cells list the values
   already used in the production. Pick **Other…** at the top of the list
   to type a new one.
   To change a document later, click **Edit** on its page or the pencil in
   the documents list. Nothing is saved until you click **Save**, and
   **Cancel** discards your changes.

**2. Review upcoming tasks on your to-do list**
1. Open **To-do list** in the sidebar — it defaults to your own tasks,
   grouped into **Self-assigned**, **Assigned by others**, and **Assigned
   to others**, sorted by due date.
2. Check **Assigned by others** for anything a teammate has put on your
   plate.
3. Optionally filter by **Department**, or click a task's checkbox to
   mark it done.

### Coordinator interviews

Suggested starting person: **Professor Plum** (Costume Coordinator) or **Colonel
Mustard** (Scenic Coordinator).

**1. Schedule a meeting with another person**

Either path works:
- Open **Team & roles**, find the person, and click **Schedule meeting**
  on their card ("Meet with" is pre-filled to them).
- Open **Calendar** and click **+ Schedule meeting**, then pick the
  person yourself in **Meet with**.

Either way, choose a date, time, and space, then click **Schedule meeting**.
It shows up on your own **Calendar**. (Meetings aren't saved yet, so it's lost
on a reload, and logging in as the other person won't show it.)

**2. Review a piece list and change how it's sorted**
1. Open **Documents**, then open a Piece list document (e.g. "Costume
   piece list").
2. Click the arrow beside a column's title to sort by it. The arrow appears
   when you point at the heading, and stays on the sorted column. Clicking
   the rest of the heading works too.
3. Click the same heading again to flip the direction, or click **#** to
   go back to the default order. (Sorting
   here only changes your own view — it doesn't change the underlying
   data or anyone else's view.)

## Implementation notes

This app was built almost entirely by **Claude Code** (Anthropic's AI coding
agent), working conversationally from my direction rather than from a
spec I wrote up front. Roughly:

**Decisions that were mine:**
- The overall concept, the evaluation tasks, and the data model it needed to
  support (from my project proposal).
- The team roles and departments (sample people are named after Clue
  characters: Miss Scarlet, Mr. Green, Mrs. Peacock, Professor Plum,
  Mrs. White, Colonel Mustard).
- Which role defaults to seeing which departments/event types on the
  Calendar and To-do list (e.g. Exec sees everything; Coordinators default to
  all-department crew calls on the calendar, but their own department on the
  to-do list).
- The color palette (including several rounds of revisions — the specific
  reds/oranges/yellows for status tags, the outline treatment for priority
  tags, and the per-department colors), the fonts (Cal Sans for titles,
  Inter for everything else), and the Font Awesome icon set.
- Most of the layout/spacing/alignment feedback (tag and button alignment,
  spacing between sections, breadcrumb hover states, favicon, avatar linking
  to settings, etc.) came from reviewing screenshots of what Claude built and
  asking for specific adjustments.
- The decision to make this a real interactive Next.js app instead of a
  static Framer export, and to push it to a private GitHub repo.
- Letting Exec roles see every to-do at once on the To-do list (instead of
  only ever one person's list at a time), and making document entries
  actually editable in place rather than only appendable.
- Having the sidebar collapse behind a hamburger menu below 900px so page
  content gets the full width on small screens.
- Spreading the sample events/to-dos across the month the viewer is in, from
  auditions around the 1st through opening night to strike on the
  month's last Monday, and having the Calendar open on that month with a
  "Today" indicator that shows the viewer's real date.
- Limiting Overview's "Upcoming events" to about a week out (people can check
  the full Calendar for anything further away), using the Exec department's
  color for the "Today" indicator since it's otherwise unused on the
  calendar, tinting each document's icon to match its department, and
  bringing status tags into the same department-based color family as the
  rest of the app while keeping their distinct outline styling.
- Letting a document's columns be decided when it's created (starting from
  its kind's usual columns, shown greyed-out until renamed or removed) and
  letting more columns be added to a document later.
- Everyone (Exec included) now defaults to seeing their own to-do list
  first; Exec can still switch to "All people." When someone assigns a
  to-do to a different person, it now shows up on both people's default
  view — the assignee's "Assigned by others" and a new "Assigned to
  others" section for whoever created it.
- Giving each document-entry status its own distinct color (rather than
  reusing department colors, which made similar-sounding statuses too easy
  to mix up).
- Adding a "Returned" status for the step after an item is picked up, so
  there's a way to mark that a borrowed piece has gone back to its source.
  Returned items stay in the same Borrowing tracker list (status already
  makes them clear at a glance) rather than in a separate section, but the
  tracker can now be sorted and filtered by status, so returned items can
  still be grouped or hidden when that's useful.
- Renaming "Ready" to "In hand" and swapping its color with "Confirmed,"
  since "in hand" is clearer about what the status actually means (the
  item is in the department's possession) than "ready" was.
- Adding a "Date returned" column to the Borrowing tracker, editable the
  same way as a document's own cells. "Return by" can be edited there too.
- Making the Borrowing tracker sortable by any column, with Department and
  Status set up as each other's secondary sort — sorting by Department
  keeps each department's rows ordered by status (and vice versa), so
  it's clear where everything stands in the process.
- Adding a status filter to the Borrowing tracker, alongside the existing
  department and source filters.
- Documents now default to showing just the signed-in person's own
  department too, matching the Calendar and To-do list (Exec still
  defaults to "All departments").
- Private documents: any document can be marked private to its own
  department (and Exec, and whoever created it), for sensitive information like costume
  measurements or audition notes that shouldn't be visible to every
  department. A private document is hidden from the Documents list, the
  Overview page, and the Borrowing tracker for anyone else, and opening its URL directly shows an access-denied
  message instead of its contents.

**Decisions Claude made (within that direction):**
- The technical architecture: Next.js App Router, React Context for shared
  state, and a data model where every document (piece list, build list,
  notes) shares one entry shape so the Borrowing tracker can be computed
  live from existing documents instead of being its own dataset.
- Most seed content was pulled directly from the Framer prototype
  (via browser automation) rather than invented — event times/spaces,
  existing to-dos, and the original three documents. The two extra
  documents (Props list, House inventory) and their entries were invented by
  Claude to give the Borrowing tracker enough cross-department data to be
  worth reviewing.
- The specific implementation of each interactive flow (how the room-conflict
  check works, how the borrowing tracker filters, the edit/delete
  confirmation flow, how clicking a document cell while editing swaps it for an input or
  select, etc.) and all component/file structure.
- Reading "today" from the viewer's device in one place (`lib/today.ts`), in
  their own time zone, for the Calendar, the opening-night countdown and
  upcoming events on Overview, and the default dates in forms. The sample
  schedule in `lib/state.tsx` is stored as days before strike and turned into
  real dates when the app loads, so it never goes out of date.
- Folding the old "Received" status into "Ready" (since renamed to "In
  hand") instead of keeping both: for a built item (a scenic piece, a
  costume alteration) "ready" already meant "done and available," and for
  a borrowed item it meant the same thing from the other direction
  ("picked up and available") — so having separate labels for the same
  real-world state was adding a distinction without a difference. Status
  options are "Draft," "In progress," "Confirmed," "In hand," and
  "Returned": five labels, same as before, but each now means something
  different rather than two of them nearly overlapping.

## What's "shallow" (not fully implemented)

This is a prototype for a moderated usability study, not a real product. A
few things intentionally don't work the way a real app would:

- **Events aren't saved.** They're sample data in memory (React state), so
  changes to them reset on a full page reload or a log out. Login, people,
  roles, documents, and to-dos come from Supabase, and the database decides who
  can see and change each one. Every change to a document or to-do is saved
  there.
- **Notifications are decorative.** The bell icon in the top bar doesn't open
  a real notification list.
- **No real-time sync or multi-user testing.** Everything runs in one
  browser tab's memory; there's no way for two people to use it
  "simultaneously" and see each other's changes.
- **Event conflict detection is a warning, not a hard block.** Creating an
  event that overlaps another one in the same space shows a warning and
  requires a second click to confirm — it does not prevent the booking
  outright, since the evaluation task is about *noticing* the conflict.
- **Borrowing tracker is read-only and derived.** It isn't its own editable
  list — it's computed from whichever documents currently have entries with
  status "Confirmed," "In hand," or "Returned." Editing an item means going
  to the document it actually lives in.
- **Column labels can't be renamed after creation.** A document's columns
  start from its "kind" (Piece list / Build list / Notes) and can be
  renamed, removed, or added to at creation time, and more columns can be
  added later from the document's own page — but an existing column's label
  can't be edited after the document is created without recreating it. Its
  type and dropdown options can be changed at any time.
- **Some columns keep their type.** The Borrowing tracker reads Quantity,
  Source, Return by, Status, and Date returned, so those types are fixed.
  Status's options are fixed too.
- **No form validation beyond basic required fields.** There's no duplicate
  checking, character limits, or server-side validation anywhere.
- **Meetings are only on your own calendar.** "Schedule meeting" adds a
  calendar event, but it isn't saved, the other person isn't notified, and
  nothing checks whether they're free.
- **Responsiveness is desktop-first.** The sidebar collapses behind a
  hamburger menu below 900px, but the page layouts themselves are tuned for
  typical laptop widths; some tables and multi-column rows may still need
  horizontal scrolling on a phone-sized screen.

## Features

The buttons for creating events are hidden at the moment (see the note under [Evaluation tasks](#evaluation-tasks)).

- **Overview** — role-personalized dashboard: opening-night countdown
  banner, a filtered preview of Documents and of "My to-do list," and
  "Upcoming events" for the next 7 days, each with a shortcut to create
  more or view the full page.
- **Calendar** — month grid with Previous/Next navigation, filter by
  department and event type, create events (title, type, department,
  date, start/end time, space), schedule a meeting with one
  person, a live room-conflict warning when a new event overlaps another one in the same space (with a "Create anyway"
  override), a "Today" indicator, and due to-dos shown as chips on their
  due date. Days from the neighboring months fill out the first and last
  week, outlined and with their chips in faded colors.
- **To-do list** — filter by department, and for Exec, by person or "All
  people" (everyone else only sees to-dos they created or were assigned); tasks group into Self-assigned,
  Assigned by others, and Assigned to others; add, edit, delete, and
  check off to-dos; priority tags (High/Medium/Low).
- **Documents** — filterable list by department, where documents for the
  full production appear under every department; create a document by
  picking a kind (Piece list / Build list / Notes), each with its own
  default columns that can be renamed, removed, or added to before
  creation (and more columns later); give each column a type (text, long
  text, number, date, dropdown, checkbox, or person), including a dropdown's
  options and whether a checkbox can be in progress; choose whether everyone else can
  edit it, view it, or neither; edit or delete a document, from the list
  or from its own page; a per-document page that opens
  for viewing (click a column's heading to sort by it, and again to flip the
  order, or **#** to reset it; checkboxes can be clicked here too, and save
  right away), with an **Edit** button (or a click on any other cell, if you
  can edit the document) for changing the title,
  department, and access, editing cells (click a cell → input/select),
  changing a column's type or options (click its heading),
  deleting rows, and adding rows and columns with the plus at the end of
  each. **Save** saves all of it at once, and **Cancel** discards it.
- **Borrowing tracker** — a live, read-only view computed from every
  document's entries with status Confirmed, In hand, or Returned; filter
  by department, source, and status; click a column's heading to sort by it,
  and again to flip the order, or **#** to reset it, with Department
  and Status set as each other's secondary sort; an inline-editable "Date
  returned" cell; click anywhere else in a row to open the item's document.
- **Team & roles** — the production roster with each person's roles
  and a "Schedule meeting" button that opens the meeting form with them
  already chosen.
- **Accounts** — log in with an email or username. Every page's default
  filters, to-do groupings, and document visibility match the signed-in
  person's roles, and someone with several roles gets the access of all of
  them. My settings shows your name and roles.
- **Document access** — each document gives the rest of the production None,
  View, or Edit access, while its creator, its department, and Exec can always
  edit. With View, the editing controls are hidden. With None, it's hidden from the Documents list, Overview, and
  Borrowing tracker for anyone else, and opening its URL directly shows an
  access-denied message instead of its contents.
- **Shared chrome** — a sidebar that collapses behind a hamburger menu
  below 900px, a breadcrumb showing the current production and page, a
  (decorative) notification bell, and an avatar menu with My settings
  and Log out.

## Project structure

Next.js requires each route's file to be named exactly `page.tsx`, so the
*folder* name is what tells you which page it is:

```
app/
  page.tsx             Overview ("/")
  calendar/page.tsx    Calendar
  todo/page.tsx        To-do list
  documents/page.tsx   Documents (list)
  documents/[id]/page.tsx  A single document's entries
  borrowing/page.tsx   Borrowing tracker
  team/page.tsx        Team & roles
  settings/page.tsx    My settings
  layout.tsx           Root layout (login gate + sidebar)
  globals.css          Palette, fonts, shared .btn/.pill/.card styles
  icon.svg             Favicon
  fonts/               Self-hosted Cal Sans font file + its license

components/
  Sidebar.tsx, TopBar.tsx, PageShell.tsx, PageHeader.tsx  Shared page chrome
  EventForm.tsx, MeetingForm.tsx, TodoForm.tsx, DocumentForm.tsx  Create/edit modals
  Select.tsx, CheckboxFilter.tsx                       Dropdowns for one or several choices
  SortableHeading.tsx                                  Table headings that sort when clicked
  LinkPicker.tsx                                       Chooses an item to link
  ColumnSettings.tsx, ColumnTypeFields.tsx             Column types and dropdown options
  LinkList.tsx                                         Lists the links to an item
  AuthGate.tsx, LoginForm.tsx, ProfileGate.tsx         Login, then loading data
  UserMenu.tsx                                         Avatar menu
  StatusBanner.tsx                                     The "opening night" banner
  icons.tsx                                            Font Awesome icon set

lib/
  supabase.ts          The shared Supabase connection
  people.ts            Loads people and their roles from Supabase
  documents.ts         Loads and saves documents in Supabase
  todos.ts             Loads and saves to-dos in Supabase
  useSaveCell.ts, useDelete.ts, useSaveDocument.ts, useTodos.ts
                       Hooks that save a change, then update the page
  documentChanges.ts   Works out what changed while editing a document
  columnTypes.ts       What each column type accepts, and how it sorts
  useWarnBeforeLeaving.ts, unsavedChanges.ts
                       Ask before unsaved changes are lost
  preferences.ts       Loads and saves preferences in Supabase
  usePreference.tsx    Remembers filters and sorting between logins
  useSessionState.ts   Remembers the calendar's month until logout
  today.ts             The viewer's current date, and date formatting
  state.tsx            All shared state: seed data, the reducer, and
                        every selector/helper (department colors, default
                        filters, the borrowing-tracker computation, etc.)

instrumentation-client.ts  Runs before the app starts (watches the Back button)

supabase/              The backend: SQL for the tables, access rules,
                        functions, and sample data (see its README)
```

## Tech stack

- [Next.js](https://nextjs.org) (App Router), TypeScript, and CSS Modules —
  no UI framework.
- Shared state via React Context + `useReducer` (`lib/state.tsx`).
- [Supabase](https://supabase.com) for login, people, and documents.
- Icons from [Font Awesome Free](https://fontawesome.com) (solid style),
  self-hosted as inline SVGs rather than loaded from a CDN.
- Fonts: [Cal Sans](https://github.com/calcom/sans) (self-hosted, page
  titles only) and Inter (Google Fonts, everything else).
