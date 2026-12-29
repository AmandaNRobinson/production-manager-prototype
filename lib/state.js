"use client";

import { createContext, useContext, useMemo, useReducer } from "react";
import { FULL_PRODUCTION } from "./documents";
import { toDateString } from "./today";

// The sample schedule always falls in the month the app is opened in, so there
// is something to see whenever that is. Its days are counted from strike, which
// is the last Monday of the month: 0 is strike, and -4 is the Thursday before.
// Day -21 is never before the 1st. The week before it (-27 to -23) is around the
// 1st, so in some months part of it falls at the end of the month before.
const OPENING_NIGHT_DAY = -4;

function sampleDate(day) {
  const now = new Date();
  const lastOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const daysSinceMonday = (lastOfMonth.getDay() + 6) % 7;
  const strike = lastOfMonth.getDate() - daysSinceMonday;
  return toDateString(new Date(now.getFullYear(), now.getMonth(), strike + day));
}

// Whether people can create events. They aren't saved to Supabase, so they'd be
// lost on a reload. Set this to true to bring the buttons back. Meetings with one
// person have their own setting below.
export const CAN_CHANGE_SCHEDULE = false;

// Whether people can schedule a meeting with someone. Meetings aren't saved to
// Supabase either, so they're lost on a reload and only their creator sees them.
export const CAN_SCHEDULE_MEETINGS = false;

// Whether people can add, change and delete to-dos. These are saved to Supabase,
// which also decides who can change each one (see private.can_edit_todo).
export const CAN_CHANGE_TODOS = true;

// Whether the login page offers guest visits and new accounts. While this is
// false, it only has the login form, for people who were given an account. This
// just hides the buttons: the two sign-up settings in Supabase are what keep
// people out (see section 12 of the guide).
export const IS_DEMO_PUBLIC = false;

const seedSpaces = [
  { id: "sp-little-theatre", name: "Little Theatre" },
  { id: "sp-costume-shop", name: "Costume Shop" },
  { id: "sp-rehearsal-room", name: "Rehearsal Room" },
  { id: "sp-scene-shop", name: "Scene Shop" },
];

const seedEvents = [
  { id: "e-23", title: "Auditions", type: "Rehearsal", department: "Cast", day: -27, start: "18:00", end: "21:00", spaceId: "sp-little-theatre" },
  { id: "e-24", title: "Callbacks", type: "Rehearsal", department: "Cast", day: -26, start: "18:00", end: "21:00", spaceId: "sp-little-theatre" },
  { id: "e-25", title: "Design presentation", type: "Meeting", department: "Full production", day: -24, start: "17:00", end: "18:30", spaceId: "sp-rehearsal-room" },
  { id: "e-26", title: "Scene shop cleanup", type: "Crew call", department: "Scenic", day: -23, start: "10:00", end: "12:00", spaceId: "sp-scene-shop" },
  { id: "e-10", title: "Production meeting", type: "Meeting", department: "Full production", day: -21, start: "17:00", end: "18:00", spaceId: "sp-rehearsal-room" },
  { id: "e-11", title: "Read-through", type: "Rehearsal", department: "Full production", day: -20, start: "18:00", end: "21:00", spaceId: "sp-rehearsal-room" },
  { id: "e-12", title: "Costume measurements", type: "Crew call", department: "Costumes", day: -19, start: "15:00", end: "17:00", spaceId: "sp-costume-shop" },
  { id: "e-13", title: "Scene work rehearsal", type: "Rehearsal", department: "Cast", day: -18, start: "18:00", end: "21:00", spaceId: "sp-rehearsal-room" },
  { id: "e-14", title: "Props pull", type: "Crew call", department: "Props", day: -17, start: "14:00", end: "16:00", spaceId: "sp-scene-shop" },
  { id: "e-15", title: "Set build day", type: "Crew call", department: "Scenic", day: -16, start: "10:00", end: "15:00", spaceId: "sp-scene-shop" },
  { id: "e-16", title: "Production meeting", type: "Meeting", department: "Full production", day: -14, start: "17:00", end: "18:00", spaceId: "sp-rehearsal-room" },
  { id: "e-17", title: "Off-book rehearsal", type: "Rehearsal", department: "Cast", day: -13, start: "18:00", end: "21:00", spaceId: "sp-rehearsal-room" },
  { id: "e-18", title: "Lighting hang", type: "Crew call", department: "Lighting", day: -12, start: "18:00", end: "21:00", spaceId: "sp-little-theatre" },
  { id: "e-19", title: "Run-through", type: "Rehearsal", department: "Full production", day: -11, start: "18:00", end: "21:00", spaceId: "sp-rehearsal-room" },
  { id: "e-1", title: "Blocking rehearsal", type: "Rehearsal", department: "Cast", day: -10, start: "18:00", end: "21:00", spaceId: "sp-little-theatre" },
  { id: "e-3", title: "Scenic work call", type: "Crew call", department: "Scenic", day: -9, start: "10:00", end: "13:00", spaceId: "sp-little-theatre" },
  { id: "e-2", title: "Costume fittings", type: "Crew call", department: "Costumes", day: -9, start: "14:00", end: "16:00", spaceId: "sp-costume-shop" },
  { id: "e-4", title: "Lighting focus", type: "Crew call", department: "Lighting", day: -8, start: "12:00", end: "15:00", spaceId: "sp-little-theatre" },
  { id: "e-5", title: "Production meeting", type: "Meeting", department: "Full production", day: -7, start: "17:00", end: "18:00", spaceId: "sp-rehearsal-room" },
  { id: "e-6", title: "Tech rehearsal", type: "Rehearsal", department: "Full production", day: -6, start: "18:00", end: "22:00", spaceId: "sp-little-theatre" },
  { id: "e-7", title: "Dress rehearsal", type: "Rehearsal", department: "Full production", day: -5, start: "18:00", end: "21:00", spaceId: "sp-little-theatre" },
  { id: "e-8", title: "Opening night", type: "Performance", department: "Full production", day: -4, start: "19:00", end: "21:00", spaceId: "sp-little-theatre" },
  { id: "e-20", title: "Performance", type: "Performance", department: "Full production", day: -3, start: "19:00", end: "21:00", spaceId: "sp-little-theatre" },
  { id: "e-21", title: "Performance", type: "Performance", department: "Full production", day: -2, start: "19:00", end: "21:00", spaceId: "sp-little-theatre" },
  { id: "e-22", title: "Closing performance", type: "Performance", department: "Full production", day: -1, start: "14:00", end: "16:00", spaceId: "sp-little-theatre" },
  { id: "e-9", title: "Strike", type: "Crew call", department: "Full production", day: 0, start: "18:00", end: "22:00", spaceId: "sp-little-theatre" },
];

// In the order that clicking a to-do goes through them.
export const TODO_STATUSES = ["To do", "In progress", "Done"];

export function nextTodoStatus(status) {
  return TODO_STATUSES[(TODO_STATUSES.indexOf(status) + 1) % TODO_STATUSES.length];
}

function createInitialState({ people, currentPersonId, documents, departments, todos }) {
  return {
    people,
    currentPersonId,
    documents,
    departments,
    todos,
    spaces: seedSpaces,
    events: seedEvents.map(({ day, ...e }) => ({ ...e, date: sampleDate(day) })),
    openingNight: sampleDate(OPENING_NIGHT_DAY),
    sidebarOpen: false,
  };
}

function timesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

// Clears links whose original was deleted, as the database does.
function withoutLinks(documents, isGone) {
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
            entry.sourceDocumentId === action.documentId && !rowIds.has(entry.sourceRowId)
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

const AppStateContext = createContext(null);

export function AppStateProvider({ people, currentPersonId, documents, departments, todos, children }) {
  const [state, dispatch] = useReducer(
    reducer,
    { people, currentPersonId, documents, departments, todos },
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

// Anyone with a role can create documents, except guests, whose rank is 0. The
// database decides the same way (see private.can_create_documents).
export function canCreateDocuments(person) {
  return person?.roles.some((r) => r.level > 0) ?? false;
}

// The database uses the same rule for to-dos.
export function canCreateTodos(person) {
  return CAN_CHANGE_TODOS && canCreateDocuments(person);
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

// What the rest of the production can do with a document: the database's
// public_permission. The creator, the document's department and Exec can always
// edit, whichever is chosen (see can_edit_document in the guide).
export const PERMISSION_OPTIONS = [
  { value: "none", label: "None (private)", description: "Private document" },
  { value: "view", label: "View", description: "Everyone can view" },
  { value: "edit", label: "Edit", description: "Everyone can edit" },
];

export function permissionDescription(permission) {
  return PERMISSION_OPTIONS.find((o) => o.value === permission)?.description ?? "";
}

export function alwaysEditText(department) {
  return department === "Exec" || department === FULL_PRODUCTION
    ? "The creator and Exec can always edit."
    : `The creator, ${department} and Exec can always edit.`;
}

// Who can see a document set to "None". Exec is always included, so its own
// documents don't say "Exec and Exec".
export function privateDocAudience(department) {
  return department === "Exec" || department === FULL_PRODUCTION
    ? "its creator and Exec"
    : `its creator, ${department} and Exec`;
}

// Everyone who's still in the production, except guests, who are only visiting.
export function activePeople(state) {
  return state.people.filter((p) => !p.isDeactivated && !p.isGuest);
}

// For the demo, the To-do list page only shows the default production members,
// by user_name, and whoever is logged in. Other accounts made by signing up are
// left out.
const TODO_MEMBERS = ["scarlet", "green", "peacock", "plum", "white", "mustard"];

export function todoPeople(state) {
  return activePeople(state).filter(
    (p) => TODO_MEMBERS.includes(p.userName) || p.id === state.currentPersonId
  );
}

// To-dos have no department of their own. It comes from the roles of the people
// who assigned it and were assigned it, and from any departments it's assigned to.

// The department of the role a to-do is for, or all of theirs if it's blank.
function departmentsFor(state, personId, roleId) {
  const person = state.people.find((p) => p.id === personId);
  const role = person?.roles.find((r) => r.id === roleId);
  if (role) return role.department ? [role.department] : [];
  return person?.departments ?? [];
}

function creatorDepartments(state, todo) {
  return departmentsFor(state, todo.createdBy, todo.creatorRoleId);
}

function assignedDepartments(state, todo) {
  return [
    ...todo.assignedDepartments.map((d) => d.name),
    ...todo.assignees.flatMap((a) => departmentsFor(state, a.personId, a.roleId)),
  ];
}

const withoutRepeats = (list) => [...new Set(list)];

// Every department a to-do belongs under in a filter: both sides of it.
export function todoDepartments(state, todo) {
  return withoutRepeats([...creatorDepartments(state, todo), ...assignedDepartments(state, todo)]);
}

// Whether it's assigned to someone, by name or through one of their departments.
export function isAssignedTo(state, todo, personId) {
  if (todo.assignees.some((a) => a.personId === personId)) return true;
  const roles = state.people.find((p) => p.id === personId)?.roles ?? [];
  return todo.assignedDepartments.some((d) =>
    roles.some((r) => r.department === d.name && r.level >= d.minLevel)
  );
}

// Whether someone gave a to-do to themself and nobody else.
export function isSelfAssigned(todo) {
  return (
    todo.assignedDepartments.length === 0 &&
    todo.assignees.length > 0 &&
    todo.assignees.every((a) => a.personId === todo.createdBy)
  );
}

// For sorting to-dos by due date, with the ones that have none at the end.
export function byDueDate(a, b) {
  if (!a.dueDate || !b.dueDate) return Boolean(b.dueDate) - Boolean(a.dueDate);
  return a.dueDate.localeCompare(b.dueDate);
}

// The departments to show on a to-do in someone's list. On your own list it's the
// other side's, because you know your own, or yours if you assigned it to yourself.
// On anyone else's list, or "All people" (where viewerId is "all"), it's both.
export function todoTags(state, todo, viewerId) {
  const isOwnList = viewerId === state.currentPersonId;
  if (isOwnList && todo.createdBy === viewerId) {
    return withoutRepeats(assignedDepartments(state, todo));
  }
  if (isOwnList && isAssignedTo(state, todo, viewerId)) return creatorDepartments(state, todo);
  return todoDepartments(state, todo);
}

// Everyone a to-do is assigned to, such as "Mrs. White, Costumes department".
export function assigneeNames(state, todo) {
  return [
    ...todo.assignees.map((a) => personName(state, a.personId)),
    ...todo.assignedDepartments.map((d) => `${d.name} department`),
  ].join(", ");
}

// Everyone tied for the highest rank in a department, or in the whole
// production if no department is given.
function highestRanked(people, department) {
  const rolesOf = (person) =>
    person.roles.filter((r) => !department || r.department === department);
  const levelOf = (person) => Math.max(...rolesOf(person).map((r) => r.level));
  const members = people.filter((p) => rolesOf(p).length > 0);
  const highest = Math.max(...members.map(levelOf));
  return members.filter((p) => levelOf(p) === highest);
}

// Whoever leads the document's department. If nobody there has a role, it's the
// creator, or whoever leads the production if the creator has left.
function responsibleNames(state, doc) {
  const people = activePeople(state);
  let responsible = highestRanked(people, doc.department);
  if (responsible.length === 0) responsible = people.filter((p) => p.id === doc.creatorId);
  if (responsible.length === 0) responsible = highestRanked(people);
  return responsible.map((p) => p.name).join(", ") || personName(state, doc.creatorId);
}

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

// The document a linked cell's value comes from. Undefined if the cell holds
// its own value: the row isn't linked, its source doesn't have this column, or
// this person can't open the source.
export function sourceDocument(documents, entry, columnKey) {
  const source = documents.find((d) => d.id === entry.sourceDocumentId);
  return source?.columns.some((c) => c.key === columnKey) ? source : undefined;
}

// Whether to hide this cell because it belongs to a source this person can't
// open. Only columns with a fieldKey are ever shared. If the row has a value of
// its own here, then that's shown instead.
export function isPrivateCell(entry, column) {
  return Boolean(entry.sourceHidden && column.fieldKey && !entry[column.key]);
}

// Every row that links to this one, in the documents this person can open.
export function linksTo(documents, rowId) {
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
export function linkableItems(documents, doc) {
  const alreadyLinked = new Set(doc.entries.map((e) => e.sourceRowId));
  const items = [];
  for (const source of documents) {
    if (source.id === doc.id) continue;
    // A link shows the values of the columns both documents have.
    const shared = source.columns.filter((c) => doc.columns.some((own) => own.key === c.key));
    for (const entry of source.entries) {
      // Always link to the original, never to another link.
      if (entry.sourceRowId || alreadyLinked.has(entry.id)) continue;
      const named = shared.find((c) => entry[c.key]);
      if (!named) continue; // it would be a blank row
      items.push({
        rowId: entry.id,
        name: entry[named.key], // from the first shared column that's filled in
        documentId: source.id,
        documentTitle: source.title,
        department: source.department,
      });
    }
  }
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export function getBorrowedEntries(state, { department, source, status } = {}) {
  const rows = [];
  for (const doc of state.documents) {
    const hasColumn = (key) => doc.columns.some((c) => c.key === key);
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

export function borrowingSources(state) {
  const set = new Set();
  for (const row of getBorrowedEntries(state)) set.add(row.source);
  return ["All sources", ...Array.from(set).sort()];
}

// The options a usual dropdown starts with in a new document: the values other
// documents already use for that field. Private documents are left out, because
// more people may be able to open the new one.
export function startingOptions(documents, fieldKey) {
  if (fieldKey === "status") return STATUS_OPTIONS;
  const values = new Set();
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
function holdsField(column, fieldKey) {
  return (column.fieldKey ?? column.label.trim().toLowerCase()) === fieldKey;
}

export function allDepartments(state) {
  return ["All departments", ...state.departments];
}

// The choices for a document's department, or the full production.
export function documentDepartments(state) {
  return [...state.departments, FULL_PRODUCTION];
}

// Whether a document belongs under the department chosen in a filter. Documents
// for the full production belong under all of them.
export function inDepartment(documentDepartment, filter) {
  return (
    filter === "All departments" ||
    documentDepartment === filter ||
    documentDepartment === FULL_PRODUCTION
  );
}

// Events can also be for groups that aren't departments in the database: just
// the actors, or everyone.
export function eventDepartments(state) {
  return [FULL_PRODUCTION, "Cast", ...state.departments];
}

// The departments an event belongs under. A meeting between people has none of its
// own, so it's theirs, or the full production if neither of them has one.
export function eventTags(state, event) {
  if (event.department) return [event.department];
  const departments = withoutRepeats(
    (event.personIds ?? []).flatMap((id) => departmentsFor(state, id))
  );
  return departments.length > 0 ? departments : [FULL_PRODUCTION];
}

// Who a meeting is between, such as "Miss Scarlet, Mrs. White". Blank for events
// that aren't for particular people.
export function eventPeople(state, event) {
  return (event.personIds ?? []).map((id) => personName(state, id)).join(", ");
}

export function allEventTypes(state) {
  const set = new Set(state.events.map((e) => e.type));
  return ["All types", ...Array.from(set).sort()];
}

const DEPARTMENT_COLORS = {
  Costumes: { background: "var(--tint-coral)", color: "var(--coral-dark)" },
  Lighting: { background: "var(--tint-amber)", color: "var(--amber-dark)" },
  Scenic: { background: "var(--tint-lavender)", color: "var(--primary-dark)" },
  Props: { background: "var(--tint-sage)", color: "var(--sage-dark)" },
  House: { background: "var(--tint-plum)", color: "var(--plum)" },
  Exec: { background: "var(--tint-slate)", color: "var(--slate)" },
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
    background: `color-mix(in srgb, ${color} 10%, var(--surface))`,
    color,
    border: `1.5px solid ${color}`,
  };
}

const TYPE_COLORS = {
  Rehearsal: { background: "var(--tint-lavender)", color: "var(--primary-dark)" },
  Meeting: { background: "var(--tint-plum)", color: "var(--plum)" },
  "Crew call": { background: "var(--tint-sage)", color: "var(--sage-dark)" },
  Performance: { background: "var(--tint-pink)", color: "var(--pink)" },
  Deadline: { background: "var(--tint-coral)", color: "var(--coral-dark)" },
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
  Returned: { border: "2px solid var(--slate)", color: "var(--slate)" },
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

// A to-do's due date on the calendar: its priority label, on the color of a day.
export function dueDateStyle(priority) {
  const outline = { High: "var(--due-high)", Medium: "var(--due-medium)" }[priority] ?? "var(--due-low)";
  return { ...priorityPillStyle(priority), background: "var(--day-bg)", border: `1.5px solid ${outline}` };
}

export function spaceName(state, spaceId) {
  return state.spaces.find((s) => s.id === spaceId)?.name ?? "Unknown space";
}

export function personName(state, personId) {
  const person = state.people.find((p) => p.id === personId);
  if (!person) return "Unassigned";
  return person.isDeactivated ? `${person.name} (deactivated)` : person.name;
}

// How long ago something happened, such as "5 minutes ago" or "yesterday".
export function timeAgo(date) {
  const seconds = (Date.now() - new Date(date)) / 1000;
  if (seconds < 60) return "just now";
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (seconds < 3600) return format.format(-Math.floor(seconds / 60), "minute");
  if (seconds < 86400) return format.format(-Math.floor(seconds / 3600), "hour");
  const days = Math.floor(seconds / 86400);
  if (days < 7) return format.format(-days, "day");
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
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
// designers) defaults to their own department plus full-production events, such
// as tech rehearsals and performances. These two are for the calendar's
// checkbox filters: `options` is every checkbox, so returning it checks them all.
export function defaultDepartmentFilter(person, options) {
  if (isExec(person) || person?.roles.some((r) => r.title.includes("Coordinator"))) {
    return options;
  }
  return person?.departments.length === 1 ? [person.departments[0], "Full production"] : options;
}

// Only for people who are purely coordinators: someone who also has another
// role needs to see that role's events too. Meetings are included so they can see
// the ones they schedule.
export function defaultTypeFilter(person, options) {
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
export function defaultOwnDepartmentFilter(person) {
  if (isExec(person)) return "All departments";
  return onlyDepartment(person);
}
