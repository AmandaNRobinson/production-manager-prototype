# Production Manager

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

## Implementation notes

This app was built almost entirely by **Claude Code** (Anthropic's AI coding
agent), working conversationally from my direction rather than from a
spec I wrote up front. Roughly:

**Decisions that were mine:**
- The overall concept, the evaluation tasks, and the data model it needed to
  support (from my project proposal).
- The real team roster, roles, and departments (Abby C, Laura E, Amanda R,
  Adele A, Chen-Chen MC, Makenna S).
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
- Moving the first week of seeded events/to-dos into December, adding a
  few more through opening night, and defaulting the Calendar to December
  with a "Today" indicator, since usability sessions will run in December.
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
  same way as a document's own cells.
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
  department (and Exec), for sensitive information like costume
  measurements or audition notes that shouldn't be visible to every
  department. A private document is hidden from the Documents list, the
  Overview page, and the Borrowing tracker for anyone outside that
  department/Exec, and opening its URL directly shows an access-denied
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
  confirmation flow, how clicking a document cell swaps it for an input or
  select and saves on blur/Enter, etc.) and all component/file structure.
- Using a fixed simulated "today" (`TODAY` in `lib/state.js`, currently
  December 2, 2026) instead of the real device clock for the Calendar's
  default month and "Today" marker. The real date would only line up with
  December 2026 by coincidence, so a fixed date keeps the demo correct
  no matter when a session actually runs; the opening-night countdown on
  Overview is computed from this same constant so the two can't drift out
  of sync.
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

- **No backend, no persistence.** All data lives in memory (React state) and
  resets to the seeded data on a full page reload. This was a deliberate
  choice — state should persist while clicking between pages during one
  interview, but reset cleanly before the next person's session.
- **No real accounts.** "Viewing as" / My settings is a dropdown that
  switches which seeded person you're simulating — there's no login, no
  passwords, and switching "accounts" is instant and has no real auth behind
  it.
- **Private documents are a UI simulation, not real access control.**
  Whether a private document is visible is decided entirely by whichever
  person is currently selected in "Viewing as" — there's no server, no
  session, and nothing stopping someone from just switching the dropdown
  to see a document meant for another department. It's there to let
  usability-test participants experience the *idea* of department-scoped
  privacy, not to actually secure anything.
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
  can't be edited after the document is created without recreating it.
- **No form validation beyond basic required fields.** There's no duplicate
  checking, character limits, or server-side validation anywhere.
- **"Request meeting" just adds a to-do.** It doesn't create a real calendar
  event or send any kind of notification — it's the same underlying to-do
  flow with different copy, to simulate "someone else put a task on your
  list."
- **Responsiveness is desktop-first.** The sidebar collapses behind a
  hamburger menu below 900px, but the page layouts themselves are tuned for
  typical laptop widths; some tables and multi-column rows may still need
  horizontal scrolling on a phone-sized screen.

## Project structure

Next.js requires each route's file to be named exactly `page.js`, so the
*folder* name is what tells you which page it is:

```
app/
  page.js              Overview ("/")
  calendar/page.js     Calendar
  todo/page.js         To-do list
  documents/page.js    Documents (list)
  documents/[id]/page.js  A single document's entries
  borrowing/page.js    Borrowing tracker
  team/page.js         Team & roles
  settings/page.js     My settings
  layout.js            Root layout (sidebar + shared state provider)
  globals.css          Palette, fonts, shared .btn/.pill/.card styles
  icon.svg             Favicon
  fonts/               Self-hosted Cal Sans font file + its license

components/
  Sidebar.js, TopBar.js, PageShell.js, PageHeader.js   Shared page chrome
  EventForm.js, TodoForm.js, DocumentForm.js           Create/edit modals
  StatusBanner.js                                      The "opening night" banner
  icons.js                                             Font Awesome icon set

lib/
  state.js             All shared state: seed data, the reducer, and
                        every selector/helper (department colors, default
                        filters, the borrowing-tracker computation, etc.)
```

## Tech stack

- [Next.js](https://nextjs.org) (App Router), plain JavaScript (no
  TypeScript) and CSS Modules — no UI framework.
- Shared state via React Context + `useReducer` (`lib/state.js`) — no
  database, no API routes.
- Icons from [Font Awesome Free](https://fontawesome.com) (solid style),
  self-hosted as inline SVGs rather than loaded from a CDN.
- Fonts: [Cal Sans](https://github.com/calcom/sans) (self-hosted, page
  titles only) and Inter (Google Fonts, everything else).
