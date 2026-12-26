"use client";

import { createContext, useContext, useMemo, useReducer } from "react";

// The prototype runs on a fixed fictional timeline rather than the real
// calendar (so it stays correct no matter when a usability session actually
// happens), and this is the simulated "today" that drives the Calendar's
// default month and its today-indicator.
export const TODAY = "2026-12-02";
export const OPENING_NIGHT = "2026-12-10";

const seedSpaces = [
  { id: "sp-little-theatre", name: "Little Theatre" },
  { id: "sp-costume-shop", name: "Costume Shop" },
  { id: "sp-rehearsal-room", name: "Rehearsal Room" },
  { id: "sp-scene-shop", name: "Scene Shop" },
];

const seedEvents = [
  { id: "e-1", title: "Blocking rehearsal", type: "Rehearsal", department: "Exec", date: "2026-12-04", start: "18:00", end: "21:00", spaceId: "sp-little-theatre" },
  { id: "e-2", title: "Costume fittings", type: "Crew call", department: "Costumes", date: "2026-12-05", start: "14:00", end: "16:00", spaceId: "sp-costume-shop" },
  { id: "e-3", title: "Scenic work call", type: "Crew call", department: "Scenic", date: "2026-12-05", start: "10:00", end: "13:00", spaceId: "sp-little-theatre" },
  { id: "e-4", title: "Lighting focus", type: "Crew call", department: "Lighting", date: "2026-12-06", start: "12:00", end: "15:00", spaceId: "sp-little-theatre" },
  { id: "e-5", title: "Production meeting", type: "Meeting", department: "Exec", date: "2026-12-07", start: "17:00", end: "18:00", spaceId: "sp-rehearsal-room" },
  { id: "e-6", title: "Tech rehearsal", type: "Rehearsal", department: "Exec", date: "2026-12-08", start: "18:00", end: "22:00", spaceId: "sp-little-theatre" },
  { id: "e-7", title: "Dress rehearsal", type: "Rehearsal", department: "Exec", date: "2026-12-09", start: "18:00", end: "21:00", spaceId: "sp-little-theatre" },
  { id: "e-8", title: "Opening night", type: "Deadline", department: "Exec", date: "2026-12-10", start: "19:00", end: "21:00", spaceId: "sp-little-theatre" },
  { id: "e-9", title: "Strike", type: "Crew call", department: "Scenic", date: "2026-12-12", start: "10:00", end: "14:00", spaceId: "sp-little-theatre" },
];

// People come from Supabase (see lib/people.js), but the sample data below
// still lives here. It refers to people as "p-" plus their user_name, and
// withRealIds() swaps those for database ids when the app starts.
const seedTodos = [
  { id: "t-1", title: "Finalize costume renderings", assigneeId: "p-peacock", dueDate: "2026-12-04", department: "Costumes", priority: "High", createdBy: "p-peacock" },
  { id: "t-2", title: "Confirm co-op pickup", assigneeId: "p-green", dueDate: "2026-12-05", department: "Props", priority: "High", createdBy: "p-mustard" },
  { id: "t-3", title: "Review lighting plot", assigneeId: "p-scarlet", dueDate: "2026-12-06", department: "Lighting", priority: "Medium", createdBy: "p-white" },
  { id: "t-4", title: "Send rehearsal report", assigneeId: "p-scarlet", dueDate: "2026-12-07", department: "Exec", priority: "Medium", createdBy: "p-scarlet" },
];

// Every document uses the same underlying entry shape; `columns` controls
// which fields that document's table actually displays. Fields outside the
// displayed columns (e.g. `responsible`/`returnBy` on the Scenic build list)
// still live on the entry, which is what lets the borrowing tracker compute
// a live view across every document without a separate dataset.
const seedDocuments = [
  {
    id: "d-costume-piece-list",
    title: "Costume piece list",
    department: "Costumes",
    kind: "Piece list",
    columns: [
      { key: "piece", label: "Piece" },
      { key: "quantity", label: "Quantity" },
      { key: "character", label: "Character" },
      { key: "source", label: "Source" },
      { key: "returnBy", label: "Return by" },
      { key: "status", label: "Status" },
    ],
    entries: [
      { id: "en-1", piece: "Linen tunic", quantity: 1, character: "Antigone", source: "Costume stock", returnBy: "", status: "In progress", responsible: "p-peacock" },
      { id: "en-2", piece: "Wool coat", quantity: 1, character: "Creon", source: "Props Co-op", returnBy: "2026-12-14", status: "Confirmed", responsible: "p-peacock" },
      { id: "en-3", piece: "Leather belt", quantity: 2, character: "Haemon", source: "Costume stock", returnBy: "", status: "In hand", responsible: "p-peacock" },
    ],
  },
  {
    id: "d-scenic-build-list",
    title: "Scenic build list",
    department: "Scenic",
    kind: "Build list",
    columns: [
      { key: "piece", label: "Piece" },
      { key: "quantity", label: "Quantity" },
      { key: "location", label: "Location" },
      { key: "source", label: "Source" },
      { key: "status", label: "Status" },
    ],
    entries: [
      { id: "en-4", piece: "Wooden bench", quantity: 1, location: "Palace", source: "Props Co-op", returnBy: "2026-12-14", status: "Confirmed", responsible: "p-mustard" },
      { id: "en-5", piece: "Stone columns", quantity: 2, location: "Upstage", source: "Scene Shop", returnBy: "", status: "In progress", responsible: "p-mustard" },
      { id: "en-6", piece: "Velvet drape", quantity: 1, location: "Upstage", source: "Scene Shop", returnBy: "2026-12-15", status: "In hand", responsible: "p-mustard" },
    ],
  },
  {
    id: "d-rehearsal-notes",
    title: "Rehearsal notes",
    department: "Exec",
    kind: "Notes",
    columns: [
      { key: "scene", label: "Scene" },
      { key: "note", label: "Note" },
      { key: "owner", label: "Owner" },
    ],
    entries: [
      { id: "en-7", scene: "Prologue", note: "Check entrance timing", owner: "Mr. Green" },
    ],
  },
  {
    id: "d-props-list",
    title: "Props list",
    department: "Props",
    kind: "Piece list",
    columns: [
      { key: "piece", label: "Piece" },
      { key: "quantity", label: "Quantity" },
      { key: "source", label: "Source" },
      { key: "status", label: "Status" },
    ],
    entries: [
      { id: "en-8", piece: "Brass lantern", quantity: 2, source: "Props Co-op", returnBy: "2026-12-14", status: "In hand", responsible: "p-scarlet" },
      { id: "en-9", piece: "Ceramic urn", quantity: 1, source: "Theatre stock", returnBy: "2026-12-14", status: "Returned", returnedOn: "2026-11-20", responsible: "p-scarlet" },
    ],
  },
  {
    id: "d-house-inventory",
    title: "House inventory",
    department: "House",
    kind: "Piece list",
    columns: [
      { key: "piece", label: "Piece" },
      { key: "quantity", label: "Quantity" },
      { key: "source", label: "Source" },
      { key: "status", label: "Status" },
    ],
    entries: [
      { id: "en-10", piece: "Stanchions", quantity: 6, source: "Props Co-op", returnBy: "2026-12-14", status: "Confirmed", responsible: "p-green" },
    ],
  },
  {
    id: "d-costume-measurements",
    title: "Costume measurements",
    department: "Costumes",
    kind: "Notes",
    visibility: "private",
    columns: [
      { key: "scene", label: "Character" },
      { key: "note", label: "Measurements" },
      { key: "owner", label: "Taken by" },
    ],
    entries: [
      { id: "en-11", scene: "Antigone", note: "Bust 34, waist 27, height 5'6\"", owner: "Mrs. Peacock" },
      { id: "en-12", scene: "Creon", note: "Chest 42, waist 36, height 6'0\"", owner: "Mrs. Peacock" },
    ],
  },
  {
    id: "d-audition-notes",
    title: "Audition notes",
    department: "Exec",
    kind: "Notes",
    visibility: "private",
    columns: [
      { key: "scene", label: "Role" },
      { key: "note", label: "Note" },
      { key: "owner", label: "Reviewer" },
    ],
    entries: [
      { id: "en-13", scene: "Antigone", note: "Strong contender, callback scheduled", owner: "Mr. Green" },
    ],
  },
];

function withRealIds(people) {
  const realId = (seedId) =>
    people.find((p) => `p-${p.userName}` === seedId)?.id ?? seedId;

  return {
    todos: seedTodos.map((t) => ({
      ...t,
      assigneeId: realId(t.assigneeId),
      createdBy: realId(t.createdBy),
    })),
    documents: seedDocuments.map((doc) => ({
      ...doc,
      entries: doc.entries.map((entry) =>
        entry.responsible ? { ...entry, responsible: realId(entry.responsible) } : entry
      ),
    })),
  };
}

function createInitialState({ people, currentPersonId }) {
  return {
    people,
    currentPersonId,
    spaces: seedSpaces,
    events: seedEvents,
    ...withRealIds(people),
    sidebarOpen: false,
  };
}

function timesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

function reducer(state, action) {
  switch (action.type) {
    case "SET_SIDEBAR_OPEN":
      return { ...state, sidebarOpen: action.open };
    case "TOGGLE_SIDEBAR":
      return { ...state, sidebarOpen: !state.sidebarOpen };
    case "ADD_EVENT":
      return { ...state, events: [...state.events, action.event] };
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
    case "TOGGLE_TODO":
      return {
        ...state,
        todos: state.todos.map((t) =>
          t.id === action.todoId ? { ...t, done: !t.done } : t
        ),
      };
    case "ADD_DOCUMENT":
      return { ...state, documents: [...state.documents, action.document] };
    case "UPDATE_DOCUMENT":
      return {
        ...state,
        documents: state.documents.map((doc) =>
          doc.id === action.documentId ? { ...doc, ...action.patch } : doc
        ),
      };
    case "DELETE_DOCUMENT":
      return {
        ...state,
        documents: state.documents.filter((doc) => doc.id !== action.documentId),
      };
    case "ADD_COLUMN":
      return {
        ...state,
        documents: state.documents.map((doc) =>
          doc.id === action.documentId
            ? { ...doc, columns: [...doc.columns, action.column] }
            : doc
        ),
      };
    case "ADD_ENTRY":
      return {
        ...state,
        documents: state.documents.map((doc) =>
          doc.id === action.documentId
            ? { ...doc, entries: [...doc.entries, action.entry] }
            : doc
        ),
      };
    case "UPDATE_ENTRY":
      return {
        ...state,
        documents: state.documents.map((doc) =>
          doc.id === action.documentId
            ? {
                ...doc,
                entries: doc.entries.map((entry) =>
                  entry.id === action.entryId ? { ...entry, ...action.patch } : entry
                ),
              }
            : doc
        ),
      };
    case "DELETE_ENTRY":
      return {
        ...state,
        documents: state.documents.map((doc) =>
          doc.id === action.documentId
            ? { ...doc, entries: doc.entries.filter((entry) => entry.id !== action.entryId) }
            : doc
        ),
      };
    default:
      return state;
  }
}

const AppStateContext = createContext(null);

export function AppStateProvider({ people, currentPersonId, children }) {
  const [state, dispatch] = useReducer(
    reducer,
    { people, currentPersonId },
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

export function useCurrentPerson() {
  const { state } = useAppState();
  return state.people.find((p) => p.id === state.currentPersonId);
}

// Someone can hold several roles, so check all of their departments.
export function isExec(person) {
  return person?.departments.includes("Exec") ?? false;
}

export function findOverlappingEvent(state, candidate, ignoreId) {
  return state.events.find(
    (e) =>
      e.id !== ignoreId &&
      e.spaceId === candidate.spaceId &&
      e.date === candidate.date &&
      timesOverlap(e.start, e.end, candidate.start, candidate.end)
  );
}

// Private documents are only visible to their own department and to Exec.
// This only hides them on screen: until documents load from Supabase, where
// policies can enforce it, this isn't an actual security boundary.
export function canViewDocument(person, doc) {
  if (doc.visibility !== "private") return true;
  if (!person) return false;
  return isExec(person) || person.departments.includes(doc.department);
}

// Exec documents are only visible to Exec itself, so the "and Exec" phrasing
// used for every other department's private docs would otherwise read as
// "Exec and Exec" wherever this audience is described in the UI.
export function privateDocAudience(department) {
  return department === "Exec" ? "Exec" : `${department} and Exec`;
}

export function getBorrowedEntries(state, { department, source, status, person } = {}) {
  const rows = [];
  for (const doc of state.documents) {
    if (person && !canViewDocument(person, doc)) continue;
    for (const entry of doc.entries) {
      if (entry.source) {
        rows.push({
          id: entry.id,
          item: entry.piece,
          quantity: entry.quantity,
          department: doc.department,
          source: entry.source,
          responsible: personName(state, entry.responsible),
          returnBy: entry.returnBy,
          returnedOn: entry.returnedOn,
          status: entry.status,
          documentId: doc.id,
          documentTitle: doc.title,
        });
      }
    }
  }
  return rows.filter(
    (r) =>
      (!department || department === "All departments" || r.department === department) &&
      (!source || source === "All sources" || r.source === source) &&
      (!status || status === "All statuses" || r.status === status)
  );
}

export function borrowingSources(state, person) {
  const set = new Set();
  for (const row of getBorrowedEntries(state, { person })) set.add(row.source);
  return ["All sources", ...Array.from(set).sort()];
}

export function allDepartments(state) {
  const set = new Set(state.events.map((e) => e.department));
  for (const doc of state.documents) set.add(doc.department);
  return ["All departments", ...Array.from(set).sort()];
}

export function allEventTypes(state) {
  const set = new Set(state.events.map((e) => e.type));
  return ["All types", ...Array.from(set).sort()];
}

const DEPARTMENT_COLORS = {
  Costumes: { background: "#fbe3e1", color: "var(--coral-dark)" },
  Lighting: { background: "#fdedd1", color: "var(--amber-dark)" },
  Scenic: { background: "#e4e5f1", color: "var(--primary-dark)" },
  Props: { background: "#e3ede9", color: "var(--sage-dark)" },
  House: { background: "#f1e3ef", color: "var(--plum)" },
  Exec: { background: "#e7ebef", color: "#44525f" },
};

export function departmentPillStyle(department) {
  const c = DEPARTMENT_COLORS[department] ?? { background: "var(--surface-sunken)", color: "var(--ink-soft)" };
  return { ...c, border: `1.5px solid ${c.color}` };
}

// The role badge: an outline like the priority labels, over a light tint of
// the same color.
export function roleBadgeStyle(department) {
  const color = DEPARTMENT_COLORS[department]?.color ?? "var(--ink-soft)";
  return {
    background: `color-mix(in srgb, ${color} 10%, white)`,
    color,
    border: `1.5px solid ${color}`,
  };
}

const TYPE_COLORS = {
  Rehearsal: { background: "#e4e5f1", color: "var(--primary-dark)" },
  Meeting: { background: "#f1e3ef", color: "var(--plum)" },
  "Crew call": { background: "#e3ede9", color: "var(--sage-dark)" },
  Deadline: { background: "#fbe3e1", color: "var(--coral-dark)" },
};

export function typePillStyle(type) {
  const c = TYPE_COLORS[type] ?? { background: "var(--surface-sunken)", color: "var(--ink-soft)" };
  return { ...c, border: `2px solid ${c.color}` };
}

// Each status gets its own hue (rather than tying to department colors)
// so adjacent-sounding statuses are easy to tell apart at a glance, while
// keeping the outlined-pill styling that sets statuses apart from the
// filled department/type pills.
export const STATUS_OPTIONS = ["Draft", "In progress", "Confirmed", "In hand", "Returned"];

const STATUS_COLORS = {
  Draft: { border: "2px solid var(--plum)", color: "var(--plum)" },
  "In progress": { border: "2px solid var(--amber-dark)", color: "var(--amber-dark)" },
  Confirmed: { border: "2px solid var(--priority-low)", color: "var(--priority-low)" },
  "In hand": { border: "2px solid var(--sage-dark)", color: "var(--sage-dark)" },
  Returned: { border: "2px solid var(--gold-dark)", color: "var(--gold-dark)" },
};

export function statusPillStyle(status) {
  return STATUS_COLORS[status] ?? { background: "var(--surface-sunken)", color: "var(--ink-soft)" };
}

export function priorityPillStyle(priority) {
  if (priority === "High")
    return { background: "var(--surface)", color: "var(--coral-dark)", border: "1.5px solid var(--coral-dark)" };
  if (priority === "Medium")
    return { background: "var(--surface)", color: "var(--priority-medium)", border: "1.5px solid var(--priority-medium)" };
  return { background: "var(--surface)", color: "var(--priority-low)", border: "1.5px solid var(--priority-low)" };
}

export function spaceName(state, spaceId) {
  return state.spaces.find((s) => s.id === spaceId)?.name ?? "Unknown space";
}

export function personName(state, personId) {
  return state.people.find((p) => p.id === personId)?.name ?? "Unassigned";
}

export function personDepartment(state, personId) {
  return state.people.find((p) => p.id === personId)?.departments.join(", ") ?? "";
}

// The filters pick one department or all of them, so anyone with several
// departments (or none) starts out seeing everything.
function onlyDepartment(person) {
  return person?.departments.length === 1 ? person.departments[0] : "All departments";
}

// Exec oversees every department, and coordinators juggle crew calls across
// departments, so both default to the unfiltered view; everyone else (mainly
// designers) defaults to just their own department's events/tasks.
export function defaultDepartmentFilter(person) {
  if (isExec(person) || person?.roles.some((r) => r.title.includes("Coordinator"))) {
    return "All departments";
  }
  return onlyDepartment(person);
}

// Only for people who are purely coordinators: someone who also has another
// role needs to see that role's events too.
export function defaultTypeFilter(person) {
  const roles = person?.roles ?? [];
  if (roles.length > 0 && roles.every((r) => r.title.includes("Coordinator"))) {
    return "Crew call";
  }
  return "All types";
}

// Used by the To-do list and Documents pages, which (unlike the calendar's
// cross-department crew-call view) have no reason for coordinators to see
// every department by default — only Exec needs the unfiltered,
// everything-visible default there.
export function defaultOwnDepartmentFilter(person) {
  if (isExec(person)) return "All departments";
  return onlyDepartment(person);
}
