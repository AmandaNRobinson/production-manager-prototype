"use client";

import { createContext, useContext, useMemo, useReducer } from "react";
import type { Dispatch, ReactNode } from "react";
import { FULL_PRODUCTION } from "./documents";
import { readTimeZoneChoice, showInZone, toMoments, zoneFor } from "./timeZone";
import type {
  CalendarEvent,
  Column,
  DateAndTimes,
  Entry,
  LinkableItem,
  LinkingRow,
  Permission,
  Person,
  Priority,
  ProductionDocument,
  SavedEvent,
  SelectOption,
  Todo,
  TodoStatus,
} from "./types";

// What ProfileGate loads from Supabase.
type LoadedData = {
  people: Person[];
  currentPersonId: string;
  documents: ProductionDocument[];
  departments: string[];
  todos: Todo[];
  events: SavedEvent[];
};

export type AppState = Omit<LoadedData, "events"> & {
  timeZone: string; // the one events are shown in, such as "America/New_York"
  events: CalendarEvent[];
  sidebarOpen: boolean;
};

// Everything that can change the app's state.
export type Action =
  | { type: "SET_SIDEBAR_OPEN"; open: boolean }
  | { type: "TOGGLE_SIDEBAR" }
  | { type: "ADD_EVENT"; event: SavedEvent }
  | { type: "UPDATE_EVENT"; eventId: string; patch: Partial<SavedEvent> }
  | { type: "SET_TIME_ZONE"; timeZone: string }
  | { type: "DELETE_EVENT"; eventId: string }
  | { type: "ADD_TODO"; todo: Todo }
  | { type: "UPDATE_TODO"; todoId: string; patch: Partial<Todo> }
  | { type: "DELETE_TODO"; todoId: string }
  | { type: "ADD_DOCUMENT"; document: ProductionDocument }
  | { type: "UPDATE_DOCUMENT"; documentId: string; patch: Partial<ProductionDocument> }
  | { type: "DELETE_DOCUMENT"; documentId: string }
  | { type: "HIDE_DOCUMENT"; documentId: string }
  | {
      type: "UPDATE_ENTRY";
      documentId: string;
      entryId: string;
      patch: Record<string, string>;
      savedAt: string;
    };

// Whether people can add, change and delete events. These are saved to Supabase,
// which also decides who can change each one (see private.can_edit_event).
// Meetings with one person have their own setting below.
export const CAN_CHANGE_SCHEDULE = true;

// Whether people can schedule a meeting with someone. It's saved as an event with
// both of them invited, which everyone in the production can see.
export const CAN_SCHEDULE_MEETINGS = true;

// Whether people can add, change and delete to-dos. These are saved to Supabase,
// which also decides who can change each one (see private.can_edit_todo).
export const CAN_CHANGE_TODOS = true;

// Whether the login page offers guest visits and new accounts. While this is
// false, it only has the login form, for people who were given an account. This
// just hides the buttons: the two sign-up settings in Supabase are what keep
// people out (see section 12 of the guide).
export const IS_DEMO_PUBLIC = false;

// The choices for an event's type. The database accepts any text.
export const EVENT_TYPES = ["Rehearsal", "Meeting", "Crew call", "Performance", "Deadline", "Other"];

const USUAL_LOCATIONS = ["Little Theatre", "Costume Shop", "Rehearsal Room", "Scene Shop"];

// In the order that clicking a to-do goes through them.
export const TODO_STATUSES: TodoStatus[] = ["To do", "In progress", "Done"];

export function nextTodoStatus(status: TodoStatus) {
  return TODO_STATUSES[(TODO_STATUSES.indexOf(status) + 1) % TODO_STATUSES.length];
}

function createInitialState({ people, currentPersonId, documents, departments, todos, events }: LoadedData): AppState {
  const timeZone = zoneFor(readTimeZoneChoice());
  return {
    people,
    currentPersonId,
    documents,
    departments,
    todos,
    timeZone,
    events: events.map((e) => showInZone(e, timeZone)),
    sidebarOpen: false,
  };
}

type Times = Pick<SavedEvent, "startTime" | "endTime">;

// An event without an end time only takes up the moment it starts.
function timesOverlap(a: Times, b: Times) {
  return (
    a.startTime === b.startTime ||
    (a.startTime < (b.endTime ?? b.startTime) && b.startTime < (a.endTime ?? a.startTime))
  );
}

// Clears links whose original was deleted, as the database does.
function withoutLinks(documents: ProductionDocument[], isGone: (entry: Entry) => boolean) {
  return documents.map((doc) => {
    if (!doc.entries.some(isGone)) return doc;
    return {
      ...doc,
      entries: doc.entries.map((entry) => {
        if (!isGone(entry)) return entry;
        const { sourceDocumentId, sourceRowId, ...own } = entry;
        return own;
      }),
    };
  });
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "SET_SIDEBAR_OPEN":
      return { ...state, sidebarOpen: action.open };
    case "TOGGLE_SIDEBAR":
      return { ...state, sidebarOpen: !state.sidebarOpen };
    case "ADD_EVENT":
      return { ...state, events: [...state.events, showInZone(action.event, state.timeZone)] };
    case "UPDATE_EVENT":
      return {
        ...state,
        events: state.events.map((e) =>
          e.id === action.eventId ? showInZone({ ...e, ...action.patch }, state.timeZone) : e
        ),
      };
    case "SET_TIME_ZONE":
      return {
        ...state,
        timeZone: action.timeZone,
        events: state.events.map((e) => showInZone(e, action.timeZone)),
      };
    case "DELETE_EVENT":
      return { ...state, events: state.events.filter((e) => e.id !== action.eventId) };
    case "ADD_TODO":
      return { ...state, todos: [...state.todos, action.todo] };
    case "UPDATE_TODO":
      return {
        ...state,
        todos: state.todos.map((t) =>
          t.id === action.todoId ? { ...t, ...action.patch } : t
        ),
      };
    case "DELETE_TODO":
      return { ...state, todos: state.todos.filter((t) => t.id !== action.todoId) };
    case "ADD_DOCUMENT":
      return { ...state, documents: [...state.documents, action.document] };
    case "UPDATE_DOCUMENT": {
      const documents = state.documents.map((doc) =>
        doc.id === action.documentId ? { ...doc, ...action.patch } : doc
      );
      if (!action.patch.entries) return { ...state, documents };
      // Some of its rows may be gone now, along with any links to them.
      const rowIds = new Set(action.patch.entries.map((e) => e.id));
      return {
        ...state,
        documents: withoutLinks(
          documents,
          (entry) =>
            entry.sourceDocumentId === action.documentId && !rowIds.has(entry.sourceRowId ?? "")
        ),
      };
    }
    case "DELETE_DOCUMENT":
      return {
        ...state,
        documents: withoutLinks(
          state.documents.filter((doc) => doc.id !== action.documentId),
          (entry) => entry.sourceDocumentId === action.documentId
        ),
      };
    // This person can't open it anymore, but it still exists, so links to it stay.
    case "HIDE_DOCUMENT":
      return {
        ...state,
        documents: state.documents.filter((doc) => doc.id !== action.documentId),
      };
    case "UPDATE_ENTRY":
      return {
        ...state,
        documents: state.documents.map((doc) =>
          doc.id === action.documentId
            ? {
                ...doc,
                lastEdited: action.savedAt,
                entries: doc.entries.map((entry) =>
                  entry.id === action.entryId ? { ...entry, ...action.patch } : entry
                ),
              }
            : doc
        ),
      };
    default:
      return state;
  }
}

const AppStateContext = createContext<{ state: AppState; dispatch: Dispatch<Action> } | null>(null);

export function AppStateProvider({
  people,
  currentPersonId,
  documents,
  departments,
  todos,
  events,
  children,
}: LoadedData & { children: ReactNode }) {
  const [state, dispatch] = useReducer(
    reducer,
    { people, currentPersonId, documents, departments, todos, events },
    createInitialState
  );
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}

// ProfileGate only shows the app when there's a current person.
export function useCurrentPerson(): Person {
  const { state } = useAppState();
  const person = state.people.find((p) => p.id === state.currentPersonId);
  if (!person) throw new Error("There's no current person.");
  return person;
}

// Someone can hold several roles, so check all of their departments.
export function isExec(person: Person | undefined) {
  return person?.departments.includes("Exec") ?? false;
}

// Anyone with a role can create documents, except guests, whose rank is 0. The
// database decides the same way (see private.can_create_documents).
export function canCreateDocuments(person: Person | undefined) {
  return person?.roles.some((r) => r.level > 0) ?? false;
}

// Guests, and members who haven't been given a position yet, can't change
// anything. The database decides the same way (see private.is_guest).
export function isViewOnly(person: Person) {
  return !canCreateDocuments(person);
}

// The database uses the same rule for to-dos.
export function canCreateTodos(person: Person | undefined) {
  return CAN_CHANGE_TODOS && canCreateDocuments(person);
}

// And for events.
export function canCreateEvents(person: Person | undefined) {
  return CAN_CHANGE_SCHEDULE && canCreateDocuments(person);
}

export function canScheduleMeetings(person: Person | undefined) {
  return CAN_SCHEDULE_MEETINGS && canCreateDocuments(person);
}

// Another event in the same place at the same time, if there is one.
export function findOverlappingEvent(
  state: AppState,
  candidate: DateAndTimes & { location: string },
  ignoreId?: string
) {
  const times = toMoments(candidate, state.timeZone);
  return state.events.find(
    (e) =>
      e.id !== ignoreId &&
      candidate.location &&
      e.location === candidate.location &&
      timesOverlap(e, times)
  );
}

// What the rest of the production can do with a document: the database's
// public_permission. The creator, the document's department and Exec can always
// edit, whichever is chosen (see can_edit_document in the guide).
export const PERMISSION_OPTIONS: (SelectOption<Permission> & { description: string })[] = [
  { value: "none", label: "None (private)", description: "Private document" },
  { value: "view", label: "View", description: "Everyone can view" },
  { value: "edit", label: "Edit", description: "Everyone can edit" },
];

export function permissionDescription(permission: Permission) {
  return PERMISSION_OPTIONS.find((o) => o.value === permission)?.description ?? "";
}

export function alwaysEditText(department: string) {
  return department === "Exec" || department === FULL_PRODUCTION
    ? "The creator and Exec can always edit."
    : `The creator, ${department} and Exec can always edit.`;
}

// Who can see a document set to "None". Exec is always included, so its own
// documents don't say "Exec and Exec".
export function privateDocAudience(department: string) {
  return department === "Exec" || department === FULL_PRODUCTION
    ? "its creator and Exec"
    : `its creator, ${department} and Exec`;
}

// Everyone who's still in the production, except guests, who are only visiting.
export function activePeople(state: AppState) {
  return state.people.filter((p) => !p.isDeactivated && !p.isGuest);
}

// Whose lists Exec can choose on the To-do list page. Nobody else can see other
// people's to-dos (see private.can_view_todo). For the demo, it's only the default
// production members, by user_name, and whoever is logged in. Other accounts made by signing up are
// left out.
const TODO_MEMBERS = ["scarlet", "green", "peacock", "plum", "white", "mustard"];

export function todoPeople(state: AppState) {
  return activePeople(state).filter(
    (p) => TODO_MEMBERS.includes(p.userName) || p.id === state.currentPersonId
  );
}

// To-dos have no department of their own. It comes from the roles of the people
// who assigned it and were assigned it, and from any departments it's assigned to.

// The department of the role a to-do is for, or all of theirs if it's blank.
function departmentsFor(state: AppState, personId: string, roleId: string | null) {
  const person = state.people.find((p) => p.id === personId);
  const role = person?.roles.find((r) => r.id === roleId);
  if (role) return role.department ? [role.department] : [];
  return person?.departments ?? [];
}

function creatorDepartments(state: AppState, todo: Todo) {
  return departmentsFor(state, todo.createdBy, todo.creatorRoleId);
}

function assignedDepartments(state: AppState, todo: Todo) {
  return [
    ...todo.assignedDepartments.map((d) => d.name),
    ...todo.assignees.flatMap((a) => departmentsFor(state, a.personId, a.roleId)),
  ];
}

const withoutRepeats = (list: string[]) => [...new Set(list)];

// Every department a to-do belongs under in a filter: both sides of it.
export function todoDepartments(state: AppState, todo: Todo) {
  return withoutRepeats([...creatorDepartments(state, todo), ...assignedDepartments(state, todo)]);
}

// Whether it's assigned to someone, by name or through one of their departments.
export function isAssignedTo(state: AppState, todo: Todo, personId: string) {
  if (todo.assignees.some((a) => a.personId === personId)) return true;
  const roles = state.people.find((p) => p.id === personId)?.roles ?? [];
  return todo.assignedDepartments.some((d) =>
    roles.some((r) => r.department === d.name && r.level >= d.minLevel)
  );
}

// Whose list to open on the To-do page to find a to-do: your own if it's on it, or
// else someone's it's assigned to, or its creator's. Undefined if it's on nobody's.
export function personWithTodo(state: AppState, todo: Todo) {
  const ids = todoPeople(state).map((p) => p.id);
  const assigned = ids.filter((id) => isAssignedTo(state, todo, id));
  if (ids.includes(todo.createdBy)) assigned.push(todo.createdBy);
  return assigned.includes(state.currentPersonId) ? state.currentPersonId : assigned[0];
}

// Whether someone gave a to-do to themself and nobody else.
export function isSelfAssigned(todo: Todo) {
  return (
    todo.assignedDepartments.length === 0 &&
    todo.assignees.length > 0 &&
    todo.assignees.every((a) => a.personId === todo.createdBy)
  );
}

// For sorting to-dos by due date, with the ones that have none at the end.
function byDueDate(a: Todo, b: Todo) {
  if (!a.dueDate || !b.dueDate) return Number(Boolean(b.dueDate)) - Number(Boolean(a.dueDate));
  return a.dueDate.localeCompare(b.dueDate);
}

// A to-do's priorities, from most to least important.
export const PRIORITIES: Priority[] = ["High", "Medium", "Low"];

// For sorting to-dos by priority, and by due date within each one.
function byPriority(a: Todo, b: Todo) {
  return PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || byDueDate(a, b);
}

export type TodoSort = SelectOption & { compare: (a: Todo, b: Todo) => number };

// The ways to sort to-dos, for the menu on the To-do page.
export const TODO_SORTS: TodoSort[] = [
  { value: "dueDate", label: "Sort by due date", compare: byDueDate },
  { value: "priority", label: "Sort by priority", compare: byPriority },
];

// The departments to show on a to-do in someone's list. On your own list it's the
// other side's, because you know your own, or yours if you assigned it to yourself.
// On anyone else's list, or "All people" (where viewerId is "all"), it's both.
export function todoTags(state: AppState, todo: Todo, viewerId: string) {
  const isOwnList = viewerId === state.currentPersonId;
  if (isOwnList && todo.createdBy === viewerId) {
    return withoutRepeats(assignedDepartments(state, todo));
  }
  if (isOwnList && isAssignedTo(state, todo, viewerId)) return creatorDepartments(state, todo);
  return todoDepartments(state, todo);
}

// Everyone a to-do is assigned to, such as "Mrs. White, Costumes department".
export function assigneeNames(state: AppState, todo: Todo) {
  return [
    ...todo.assignees.map((a) => personName(state, a.personId)),
    ...todo.assignedDepartments.map((d) => `${d.name} department`),
  ].join(", ");
}

// Everyone tied for the highest rank in a department, or in the whole
// production if no department is given.
function highestRanked(people: Person[], department?: string) {
  const rolesOf = (person: Person) =>
    person.roles.filter((r) => !department || r.department === department);
  const levelOf = (person: Person) => Math.max(...rolesOf(person).map((r) => r.level));
  const members = people.filter((p) => rolesOf(p).length > 0);
  const highest = Math.max(...members.map(levelOf));
  return members.filter((p) => levelOf(p) === highest);
}

// Whoever leads the document's department. If nobody there has a role, it's the
// creator, or whoever leads the production if the creator has left.
function responsibleNames(state: AppState, doc: ProductionDocument) {
  const people = activePeople(state);
  let responsible = highestRanked(people, doc.department);
  if (responsible.length === 0) responsible = people.filter((p) => p.id === doc.creatorId);
  if (responsible.length === 0) responsible = highestRanked(people);
  return responsible.map((p) => p.name).join(", ") || personName(state, doc.creatorId);
}

// Every loaded row, by its id, so linked rows can find their source.
export function allEntriesById(documents: ProductionDocument[]) {
  return new Map(documents.flatMap((d) => d.entries).map((e) => [e.id, e]));
}

// A linked row with its source's values filled in. Other rows don't change.
export function displayEntry(entry: Entry, entriesById: Map<string, Entry>): Entry {
  if (!entry.sourceRowId) return entry;
  const source = entriesById.get(entry.sourceRowId);
  if (!source) return { ...entry, sourceHidden: "yes" }; // no access to the source
  return {
    ...entry,
    ...source,
    // These still belong to the linked row, not its source.
    id: entry.id,
    sourceRowId: entry.sourceRowId,
    sourceDocumentId: entry.sourceDocumentId,
  };
}

// The document a linked cell's value comes from. Undefined if the cell holds
// its own value: the row isn't linked, its source doesn't have this column, or
// this person can't open the source.
export function sourceDocument(
  documents: ProductionDocument[],
  entry: Entry,
  columnKey: string
) {
  const source = documents.find((d) => d.id === entry.sourceDocumentId);
  return source?.columns.some((c) => c.key === columnKey) ? source : undefined;
}

// Whether to hide this cell because it belongs to a source this person can't
// open. Only columns with a fieldKey are ever shared. If the row has a value of
// its own here, then that's shown instead.
export function isPrivateCell(entry: Entry, column: Column) {
  return Boolean(entry.sourceHidden && column.fieldKey && !entry[column.key]);
}

// Every row that links to this one, in the documents this person can open.
export function linksTo(documents: ProductionDocument[], rowId: string): LinkingRow[] {
  return documents.flatMap((doc) =>
    doc.entries
      .filter((entry) => entry.sourceRowId === rowId)
      .map((entry) => ({
        rowId: entry.id,
        documentId: doc.id,
        documentTitle: doc.title,
        department: doc.department,
      }))
  );
}

// Items in other documents that `doc` can link to, for the link picker.
export function linkableItems(documents: ProductionDocument[], doc: ProductionDocument) {
  const alreadyLinked = new Set(doc.entries.map((e) => e.sourceRowId));
  const items: LinkableItem[] = [];
  for (const source of documents) {
    if (source.id === doc.id) continue;
    // A link shows the values of the columns both documents have.
    const shared = source.columns.filter((c) => doc.columns.some((own) => own.key === c.key));
    for (const entry of source.entries) {
      // Always link to the original, never to another link.
      if (entry.sourceRowId || alreadyLinked.has(entry.id)) continue;
      // From the first shared column that's filled in.
      const name = shared.map((c) => entry[c.key]).find(Boolean);
      if (!name) continue; // it would be a blank row
      items.push({
        rowId: entry.id,
        name,
        documentId: source.id,
        documentTitle: source.title,
        department: source.department,
      });
    }
  }
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

// A row in the Borrowing tracker.
export type BorrowedEntry = {
  id: string;
  item: string | undefined;
  quantity: string | undefined;
  department: string;
  source: string;
  responsible: string;
  returnBy: string | undefined;
  returnedOn: string | undefined;
  status: string | undefined;
  documentId: string;
  documentTitle: string;
  canEditQuantity: boolean;
  canEditReturnBy: boolean;
  canEditReturnedOn: boolean;
};

export function getBorrowedEntries(
  state: AppState,
  { department, source, status }: { department?: string; source?: string; status?: string } = {}
) {
  const rows: BorrowedEntry[] = [];
  for (const doc of state.documents) {
    const hasColumn = (key: string) => doc.columns.some((c) => c.key === key);
    const responsible = responsibleNames(state, doc);
    for (const entry of doc.entries) {
      if (entry.source) {
        rows.push({
          id: entry.id,
          item: entry.piece,
          quantity: entry.quantity,
          department: doc.department,
          source: entry.source,
          responsible,
          returnBy: entry.returnBy,
          returnedOn: entry.returnedOn,
          status: entry.status,
          documentId: doc.id,
          documentTitle: doc.title,
          // Without the column, the document has nowhere to keep the value.
          canEditQuantity: doc.canEdit && hasColumn("quantity"),
          canEditReturnBy: doc.canEdit && hasColumn("returnBy"),
          canEditReturnedOn: doc.canEdit && hasColumn("returnedOn"),
        });
      }
    }
  }
  return rows.filter(
    (r) =>
      (!department || inDepartment(r.department, department)) &&
      (!source || source === "All sources" || r.source === source) &&
      (!status || status === "All statuses" || r.status === status)
  );
}

export function borrowingSources(state: AppState) {
  const set = new Set<string>();
  for (const row of getBorrowedEntries(state)) set.add(row.source);
  return ["All sources", ...Array.from(set).sort()];
}

// The options a usual dropdown starts with in a new document: the values other
// documents already use for that field. Private documents are left out, because
// more people may be able to open the new one.
export function startingOptions(documents: ProductionDocument[], fieldKey: string) {
  if (fieldKey === "status") return STATUS_OPTIONS;
  const values = new Set<string>();
  for (const doc of documents.filter((d) => d.publicPermission !== "none")) {
    for (const column of doc.columns.filter((c) => holdsField(c, fieldKey))) {
      for (const entry of doc.entries) {
        const value = (entry[column.key] ?? "").trim();
        if (value) values.add(value);
      }
    }
  }
  return [...values].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

// Columns without a fieldKey can only be recognized by their title.
function holdsField(column: Column, fieldKey: string) {
  return (column.fieldKey ?? column.label.trim().toLowerCase()) === fieldKey;
}

export function allDepartments(state: AppState) {
  return ["All departments", ...state.departments];
}

// The choices for a document's department, or the full production.
export function documentDepartments(state: AppState) {
  return [...state.departments, FULL_PRODUCTION];
}

// Whether a document belongs under the department chosen in a filter. Documents
// for the full production belong under all of them.
export function inDepartment(documentDepartment: string, filter: string) {
  return (
    filter === "All departments" ||
    documentDepartment === filter ||
    documentDepartment === FULL_PRODUCTION
  );
}

// The departments an event can be filtered by.
export function eventDepartments(state: AppState) {
  return [FULL_PRODUCTION, ...state.departments];
}

// The departments an event belongs under. One with none is for everyone.
export function eventTags(event: Pick<SavedEvent, "departments">) {
  return event.departments.length > 0 ? event.departments : [FULL_PRODUCTION];
}

// Everyone invited to an event, such as "Miss Scarlet, Costumes department".
// Blank if nobody was invited in particular.
export function inviteeNames(state: AppState, event: SavedEvent) {
  return [
    ...event.personIds.map((id) => personName(state, id)),
    ...event.invitedDepartments.map((d) => `${d.name} department`),
  ].join(", ");
}

// The choices for where an event is: the usual places, and any others in use.
export function eventLocations(state: AppState) {
  const used = state.events.map((e) => e.location).filter(Boolean).sort();
  return withoutRepeats([...USUAL_LOCATIONS, ...used]);
}

// The date of the first performance, or undefined if none is scheduled.
export function openingNight(state: AppState) {
  return state.events
    .filter((e) => e.type === "Performance")
    .map((e) => e.date)
    .sort()[0];
}

export type ShowStage = "rehearsal" | "openingWeek" | "openingNight" | "running" | "closed";

// Where the show is in its run: "rehearsal", "openingWeek", "openingNight",
// "running" or "closed". Undefined if no performance is scheduled.
export function showStage(state: AppState, today: string): ShowStage | undefined {
  const opening = openingNight(state);
  if (!opening) return undefined;
  const closing =
    state.events
      .filter((e) => e.type === "Performance")
      .map((e) => e.date)
      .sort()
      .at(-1) ?? opening;
  const weekBefore = new Date(`${opening}T00:00:00Z`);
  weekBefore.setUTCDate(weekBefore.getUTCDate() - 7);
  if (today > closing) return "closed";
  if (today > opening) return "running";
  if (today === opening) return "openingNight";
  return today >= weekBefore.toISOString().slice(0, 10) ? "openingWeek" : "rehearsal";
}

export function allEventTypes(state: AppState) {
  const set = new Set(state.events.map((e) => e.type));
  return ["All types", ...Array.from(set).sort()];
}

type Colors = { background: string; color: string };

const DEPARTMENT_COLORS: Record<string, Colors> = {
  Costumes: { background: "var(--tint-coral)", color: "var(--coral-dark)" },
  Lighting: { background: "var(--tint-amber)", color: "var(--amber-dark)" },
  Scenic: { background: "var(--tint-lavender)", color: "var(--primary-dark)" },
  Props: { background: "var(--tint-sage)", color: "var(--sage-dark)" },
  House: { background: "var(--tint-plum)", color: "var(--plum)" },
  Exec: { background: "var(--tint-slate)", color: "var(--slate)" },
};

export function departmentPillStyle(department: string) {
  const c = DEPARTMENT_COLORS[department] ?? { background: "var(--surface-sunken)", color: "var(--ink-soft)" };
  return { ...c, border: `1.5px solid ${c.color}` };
}

// The role badge: an outline like the priority labels, over a light tint of
// the same color.
export function roleBadgeStyle(department: string | null) {
  const color = DEPARTMENT_COLORS[department ?? ""]?.color ?? "var(--ink-soft)";
  return {
    background: `color-mix(in srgb, ${color} 10%, var(--surface))`,
    color,
    border: `1.5px solid ${color}`,
  };
}

const TYPE_COLORS: Record<string, Colors> = {
  Rehearsal: { background: "var(--tint-lavender)", color: "var(--primary-dark)" },
  Meeting: { background: "var(--tint-plum)", color: "var(--plum)" },
  "Crew call": { background: "var(--tint-sage)", color: "var(--sage-dark)" },
  Performance: { background: "var(--tint-pink)", color: "var(--pink)" },
  Deadline: { background: "var(--tint-coral)", color: "var(--coral-dark)" },
};

export function typePillStyle(type: string) {
  const c = TYPE_COLORS[type] ?? { background: "var(--surface-sunken)", color: "var(--ink-soft)" };
  return { ...c, border: `2px solid ${c.color}` };
}

// Each status gets its own hue (rather than tying to department colors)
// so adjacent-sounding statuses are easy to tell apart at a glance, while
// keeping the outlined-pill styling that sets statuses apart from the
// filled department/type pills.
export const STATUS_OPTIONS = ["Draft", "In progress", "Confirmed", "In hand", "Returned"];

const STATUS_COLORS: Record<string, { border: string; color: string }> = {
  Draft: { border: "2px solid var(--plum)", color: "var(--plum)" },
  "In progress": { border: "2px solid var(--amber-dark)", color: "var(--amber-dark)" },
  Confirmed: { border: "2px solid var(--priority-low)", color: "var(--priority-low)" },
  "In hand": { border: "2px solid var(--sage-dark)", color: "var(--sage-dark)" },
  Returned: { border: "2px solid var(--slate)", color: "var(--slate)" },
};

export function statusPillStyle(status: string) {
  return STATUS_COLORS[status] ?? { background: "var(--surface-sunken)", color: "var(--ink-soft)" };
}

export function priorityPillStyle(priority: Priority) {
  if (priority === "High")
    return { background: "var(--surface)", color: "var(--coral-dark)", border: "1.5px solid var(--coral-dark)" };
  if (priority === "Medium")
    return { background: "var(--surface)", color: "var(--priority-medium)", border: "1.5px solid var(--priority-medium)" };
  return { background: "var(--surface)", color: "var(--priority-low)", border: "1.5px solid var(--priority-low)" };
}

// A to-do's due date on the calendar: its priority label, on the color of a day.
export function dueDateStyle(priority: Priority) {
  const outlines: Partial<Record<Priority, string>> = {
    High: "var(--due-high)",
    Medium: "var(--due-medium)",
  };
  const outline = outlines[priority] ?? "var(--due-low)";
  return { ...priorityPillStyle(priority), background: "var(--day-bg)", border: `1.5px solid ${outline}` };
}

export function personName(state: AppState, personId: string) {
  const person = state.people.find((p) => p.id === personId);
  if (!person) return "Unassigned";
  return person.isDeactivated ? `${person.name} (deactivated)` : person.name;
}

// How long ago something happened, such as "5 minutes ago" or "yesterday".
export function timeAgo(date: string) {
  const seconds = (Date.now() - new Date(date).getTime()) / 1000;
  if (seconds < 60) return "just now";
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (seconds < 3600) return format.format(-Math.floor(seconds / 60), "minute");
  if (seconds < 86400) return format.format(-Math.floor(seconds / 3600), "hour");
  const days = Math.floor(seconds / 86400);
  if (days < 7) return format.format(-days, "day");
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function personDepartment(state: AppState, personId: string) {
  return state.people.find((p) => p.id === personId)?.departments.join(", ") ?? "";
}

// The filters pick one department or all of them, so anyone with several
// departments (or none) starts out seeing everything.
function onlyDepartment(person: Person | undefined) {
  return person?.departments.length === 1 ? person.departments[0] : "All departments";
}

// Exec oversees every department, and coordinators juggle crew calls across
// departments, so both default to the unfiltered view; everyone else (mainly
// designers) defaults to their own department plus full-production events, such
// as tech rehearsals and performances. These two are for the calendar's
// checkbox filters: `options` is every checkbox, so returning it checks them all.
export function defaultDepartmentFilter(person: Person | undefined, options: string[]) {
  if (isExec(person) || person?.roles.some((r) => r.title.includes("Coordinator"))) {
    return options;
  }
  return person?.departments.length === 1 ? [person.departments[0], "Full production"] : options;
}

// Only for people who are purely coordinators: someone who also has another
// role needs to see that role's events too. Meetings are included so they can see
// the ones they schedule.
export function defaultTypeFilter(person: Person | undefined, options: string[]) {
  const roles = person?.roles ?? [];
  if (roles.length > 0 && roles.every((r) => r.title.includes("Coordinator"))) {
    return ["Crew call", "Meeting", "To-dos"];
  }
  return options;
}

// Used by the To-do list and Documents pages, which (unlike the calendar's
// cross-department crew-call view) have no reason for coordinators to see
// every department by default — only Exec needs the unfiltered,
// everything-visible default there.
export function defaultOwnDepartmentFilter(person: Person | undefined) {
  if (isExec(person)) return "All departments";
  return onlyDepartment(person);
}
