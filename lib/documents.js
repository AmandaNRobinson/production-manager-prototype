import { supabase } from "./supabase";

// One row per document, with its departments, columns, rows and cells nested
// inside. The database only returns documents this person is allowed to see.
const DOCUMENT_QUERY = `
  id, creator_id, name, document_type, public_permission,
  document_department ( production_department ( department ( department_name ) ) ),
  document_column ( id, column_title, position, field_key ),
  document_row ( id, position, document_cell ( column_id, value ) )
`;

const byPosition = (a, b) => a.position - b.position;

// Special columns have a field_key that the app looks for, such as "status".
// Columns people add themselves don't, so they use their id instead.
function keyFor(column) {
  return column.field_key ?? `col-${column.id}`;
}

function toColumn(column) {
  return {
    id: String(column.id), // needed to save cells
    key: keyFor(column),
    label: column.column_title ?? "",
    position: column.position,
  };
}

// Turns a database row into the shape the pages use.
export function toDocument(row) {
  const columns = [...row.document_column].sort(byPosition);
  const keyById = new Map(columns.map((c) => [c.id, keyFor(c)]));

  const entries = [...row.document_row].sort(byPosition).map((r) => {
    const entry = { id: String(r.id) };
    for (const cell of r.document_cell) {
      entry[keyById.get(cell.column_id)] = cell.value ?? "";
    }
    return entry;
  });

  // The app shows one department per document, so use the first by name.
  const departments = row.document_department
    .map((d) => d.production_department.department.department_name)
    .sort();

  return {
    id: String(row.id),
    creatorId: String(row.creator_id),
    title: row.name ?? "Untitled",
    department: departments[0] ?? "No department",
    kind: row.document_type,
    visibility: row.public_permission === "none" ? "private" : "shared",
    columns: columns.map(toColumn),
    entries,
  };
}

export async function loadDocuments(productionId) {
  const { data, error } = await supabase
    .from("document")
    .select(DOCUMENT_QUERY)
    .eq("production_id", productionId)
    .order("id");
  if (error) throw error;
  return data.map(toDocument);
}

// Saves the value where one row and one column meet. "Upsert" updates the cell
// if it exists and adds it if not, because a row has no cell for a column that
// was added later.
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

// Adds a row and returns its new id. This changes two tables (the row and its
// cells), so a database function does both: either everything is saved or
// nothing is. See add_row in the guide.
export async function addRow(doc, values) {
  // The app knows columns by key, but the database needs their ids.
  const valuesByColumnId = {};
  for (const column of doc.columns) valuesByColumnId[column.id] = values[column.key] ?? "";

  const { data, error } = await supabase.rpc("add_row", {
    p_document_id: doc.id,
    p_values: valuesByColumnId,
  });
  if (error) throw error;
  return String(data);
}

// Adds a column after the others, and returns it in the shape the pages use.
// field_key stays blank, because only the app's special columns have one.
export async function addColumn(productionId, doc, label) {
  const lastPosition = Math.max(0, ...doc.columns.map((c) => c.position));
  const { data, error } = await supabase
    .from("document_column")
    .insert({
      production_id: productionId,
      document_id: doc.id,
      column_title: label,
      position: lastPosition + 1,
    })
    .select("id, column_title, position, field_key")
    .single(); // one object instead of a list of one
  if (error) throw error;
  return toColumn(data);
}

// Deletes one row. The database deletes its cells too ("on delete cascade").
// Returns false if nothing was deleted: when a policy blocks a delete, there's
// no error, just no rows.
export async function deleteRow(rowId) {
  const { data, error } = await supabase
    .from("document_row")
    .delete()
    .eq("id", rowId) // without this, it would delete every row you can edit
    .select("id"); // return what was deleted, so it can be checked
  if (error) throw error;
  return data.length > 0;
}

// Deletes a document, along with its columns, rows and cells.
export async function deleteDocument(documentId) {
  const { data, error } = await supabase
    .from("document")
    .delete()
    .eq("id", documentId)
    .select("id");
  if (error) throw error;
  return data.length > 0;
}

// Every department in the production, for the menus. Documents alone aren't
// enough, because some departments may only have ones this person can't see.
export async function loadDepartments(productionId) {
  const { data, error } = await supabase
    .from("production_department")
    .select("department ( department_name )")
    .eq("production_id", productionId);
  if (error) throw error;
  return data.map((d) => d.department.department_name).sort();
}
