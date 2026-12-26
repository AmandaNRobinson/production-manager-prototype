// What kind of values a column holds. The type decides how its cells are
// edited, shown and sorted. Every value is still stored as text.

export const CHECKED = "Done";
export const IN_PROGRESS = "In progress";

// The type menu. Checkbox is listed once, and its style is a separate choice
// (see CHECKBOX_STYLES).
export const TYPE_OPTIONS = [
  { value: "text", label: "Text" },
  { value: "long_text", label: "Long text" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "dropdown", label: "Dropdown" },
  { value: "checkbox", label: "Checkbox" },
  { value: "person", label: "Person" },
];

// Each style is its own type in the database.
export const CHECKBOX_STYLES = [
  { value: "checkbox", label: "Done or not" },
  { value: "checkbox_progress", label: "With in progress" },
];

export function isCheckbox(type) {
  return CHECKBOX_STYLES.some((s) => s.value === type);
}

// The types that the usual columns start with. Everything else is text.
const DEFAULT_TYPES = {
  quantity: "number",
  returnBy: "date",
  returnedOn: "date",
  status: "dropdown",
  character: "dropdown",
  source: "dropdown",
  location: "dropdown",
  scene: "dropdown",
  owner: "person",
};

export function defaultType(fieldKey) {
  return DEFAULT_TYPES[fieldKey] ?? "text";
}

// The Borrowing tracker reads these columns, so it needs to know what's in them.
const LOCKED_TYPES = ["quantity", "source", "returnBy", "returnedOn", "status"];

export function isTypeLocked(column) {
  return LOCKED_TYPES.includes(column.fieldKey);
}

// Each status has its own color, and the tracker filters by them.
export function areOptionsLocked(column) {
  return column.fieldKey === "status";
}

// The options with one more, unless it's blank or already there.
export function withOption(options, option) {
  const name = option.trim();
  return name && !options.includes(name) ? [...options, name] : options;
}

// The type and options to save. Only dropdowns have options. This includes one
// that was typed in the options editor but not added yet.
export function columnDetails({ type, options = [], pendingOption = "" }) {
  return { type, options: type === "dropdown" ? withOption(options, pendingOption) : [] };
}

function isNumber(value) {
  return value.trim() !== "" && Number.isFinite(Number(value));
}

// Whether a value belongs in a column. One that doesn't, such as from before
// its type changed, is kept and shown as it is. `people` is a list of names.
export function fitsType(value, column, people) {
  if (!value) return true;
  switch (column.type) {
    case "number":
      return isNumber(value);
    case "date":
      return /^\d{4}-\d{2}-\d{2}$/.test(value);
    case "dropdown":
      return column.options.includes(value.trim());
    case "checkbox":
      return value === CHECKED;
    case "checkbox_progress":
      return value === CHECKED || value === IN_PROGRESS;
    case "person":
      return people.includes(value);
    default:
      return true;
  }
}

// What a checkbox changes to when it's clicked.
export function nextCheckboxValue(column, value) {
  if (value === CHECKED) return "";
  if (column.type === "checkbox_progress" && value !== IN_PROGRESS) return IN_PROGRESS;
  return CHECKED;
}

// For sorting. Blanks come first, and values that don't fit the type come last.
export function compareValues(column, a, b) {
  const byText = a.localeCompare(b, undefined, { numeric: true }); // 2 before 10
  if (column?.type === "number") {
    const rank = (v) => (v === "" ? 0 : isNumber(v) ? 1 : 2);
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    return rank(a) === 1 ? Number(a) - Number(b) : byText;
  }
  if (isCheckbox(column?.type)) {
    const steps = ["", IN_PROGRESS, CHECKED];
    const rank = (v) => (steps.includes(v) ? steps.indexOf(v) : steps.length);
    return rank(a) - rank(b) || byText;
  }
  return byText;
}
