// The shapes of the data that the app shares. The files that load from Supabase
// turn database rows into these.

// People

export type Role = {
  id: string;
  title: string;
  department: string | null;
  level: number; // higher means more senior
};

export type Person = {
  id: string;
  userName: string;
  authId: string | null;
  productionId: number;
  isDeactivated: boolean;
  isGuest: boolean;
  name: string;
  roles: Role[];
  role: string; // every title in one string
  departments: string[];
};

// Documents. "ProductionDocument" because the browser has its own Document.

export type ColumnType =
  | "text"
  | "long_text"
  | "number"
  | "date"
  | "dropdown"
  | "checkbox"
  | "checkbox_progress"
  | "person";

export type Permission = "none" | "view" | "edit";

export type ColumnDetails = {
  type: ColumnType;
  options: string[]; // the choices, if it's a dropdown
};

// A column that may not be saved yet.
export type ColumnDraft = ColumnDetails & {
  label: string;
  fieldKey?: string | null; // null or left out for columns people added themselves
  pendingOption?: string; // typed in the options editor, but not added yet
};

export type Column = ColumnDraft & {
  id: string; // such as "new-1" until it's saved
  key: string;
  position?: number;
};

// A row. Besides these, it has the text in each of its cells, by column key.
export type Entry = {
  id: string;
  sourceRowId?: string;
  sourceDocumentId?: string;
  sourceHidden?: "yes"; // linked to a row this person can't open (see displayEntry)
  [columnKey: string]: string | undefined;
};

export type ProductionDocument = {
  id: string;
  creatorId: string;
  lastEdited: string;
  title: string;
  department: string;
  kind: string;
  publicPermission: Permission;
  canEdit: boolean;
  columns: Column[];
  entries: Entry[];
};

export type NewDocument = {
  title: string;
  department: string;
  kind: string;
  publicPermission: Permission;
  columns: ColumnDraft[];
};

// What the save_document database function expects. Only what changed is included.
export type DocumentChanges = {
  name?: string;
  public_permission?: Permission;
  department?: { from: string | null; to: string | null };
  deleted_rows?: string[];
  new_columns?: (ColumnDetails & { id: string; title: string })[];
  changed_columns?: (ColumnDetails & { id: string })[];
  new_rows?: string[];
  linked_rows?: { id: string; source_document?: string; source_row?: string }[];
  cells?: { row: string; column: string; value: string }[];
};

// An item in another document that a row can link to.
export type LinkableItem = {
  rowId: string;
  name: string;
  documentId: string;
  documentTitle: string;
  department: string;
};

// A row that links to an item.
export type LinkingRow = Omit<LinkableItem, "name">;

// To-dos

export type TodoStatus = "To do" | "In progress" | "Done";
export type Priority = "High" | "Medium" | "Low";
export type Urgency = "overdue" | "atRisk";

export type Assignee = { personId: string; roleId: string | null };

// A whole department that's invited or assigned. No rank means everyone in it.
export type DepartmentGroup = { name: string; rankId?: string | null };

export type Todo = {
  id: string;
  title: string;
  status: TodoStatus;
  priority: Priority;
  dueDate: string; // "" if there isn't one
  createdBy: string;
  creatorRoleId: string | null;
  canEdit: boolean;
  assignees: Assignee[];
  assignedDepartments: (DepartmentGroup & { minLevel: number })[];
};

// What the to-do form saves.
export type TodoDetails = {
  title: string;
  priority: Priority;
  dueDate: string;
  creatorRoleId: string | null;
  assignees: Assignee[];
  assignedDepartments: DepartmentGroup[];
};

// Events. "CalendarEvent" because the browser has its own Event.

export type SavedEvent = {
  id: string;
  title: string;
  type: string; // the database accepts any text
  location: string;
  startTime: number;
  endTime: number | null;
  createdBy: string;
  canEdit: boolean;
  canManage: boolean;
  departments: string[];
  personIds: string[];
  invitedDepartments: DepartmentGroup[];
  editorIds: string[];
};

// The day and times someone sees or types, in their time zone.
export type DateAndTimes = {
  date: string; // "2027-01-21"
  start: string; // "19:00"
  end: string; // "" if there isn't one
};

export type CalendarEvent = SavedEvent & DateAndTimes;

// What the event and meeting forms save.
export type EventDetails = DateAndTimes & {
  title: string;
  type: string;
  location: string;
  departments?: string[];
  personIds?: string[];
  invitedDepartments?: DepartmentGroup[];
  editorIds?: string[];
};

// Other

// Filters, sorting and settings, by name. Values are checked when they're used.
export type Preferences = Record<string, unknown>;

export type SortDirection = "asc" | "desc";

export type SelectOption<T extends string = string> = {
  value: T;
  label: string;
  dividerAfter?: boolean;
};
