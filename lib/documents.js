import { columnDetails } from "./columnTypes";
import { supabase } from "./supabase";

// One row per document, with its departments, columns, rows and cells nested
// inside. The database only returns documents this person is allowed to see.
// can_edit is a database function that works like a column (see the guide).
const DOCUMENT_QUERY = `
  id, creator_id, name, document_type, public_permission, last_edited, can_edit,
  document_department ( production_department ( department ( department_name ) ) ),
  document_column ( id, column_title, position, field_key, column_type, options ),
  document_row ( id, position, source_document_id, source_row_id, document_cell ( column_id, value ) )
`;

// The department shown for a document that isn't in just one, such as a strike
// checklist, because it affects everyone. The database stores no department for
// these, so it's swapped for null when saving.
export const FULL_PRODUCTION = "Full production";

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
    fieldKey: column.field_key, // null for columns people added themselves
    label: column.column_title ?? "",
    position: column.position,
    type: column.column_type, // see columnTypes.js
    options: column.options, // the choices, if it's a dropdown
  };
}

// Turns a database row into the shape the pages use.
export function toDocument(row) {
  const columns = [...row.document_column].sort(byPosition);
  const keyById = new Map(columns.map((c) => [c.id, keyFor(c)]));

  const entries = [...row.document_row].sort(byPosition).map((r) => {
    const entry = { id: String(r.id) };
    if (r.source_row_id) {
      entry.sourceRowId = String(r.source_row_id);
      entry.sourceDocumentId = String(r.source_document_id);
    }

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
    lastEdited: row.last_edited, // kept up to date by triggers
    title: row.name ?? "Untitled",
    department: departments[0] ?? FULL_PRODUCTION,
    kind: row.document_type,
    publicPermission: row.public_permission, // "none", "view" or "edit"
    canEdit: row.can_edit, // whether this person can edit it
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

// Loads one document, such as one that was just saved. Returns null if this
// person can't see it.
export async function loadDocument(documentId) {
  const { data, error } = await supabase
    .from("document")
    .select(DOCUMENT_QUERY)
    .eq("id", documentId)
    .maybeSingle(); // one object, or null if there isn't one
  if (error) throw error;
  return data && toDocument(data);
}

// Creates a document with its department (if any) and columns, and returns its new id.
// This changes three tables, so a database function does it: either everything
// is saved or nothing is. See create_document in the guide.
export async function createDocument(
  productionId,
  { title, department, kind, publicPermission, columns }
) {
  const { data, error } = await supabase.rpc("create_document", {
    p_production_id: productionId,
    p_name: title,
    p_document_type: kind,
    p_public_permission: publicPermission,
    p_department: department === FULL_PRODUCTION ? null : department,
    // In order. Columns people add themselves have no field_key.
    p_columns: columns.map((c) => ({
      title: c.label,
      field_key: c.fieldKey ?? null,
      ...columnDetails(c),
    })),
  });
  if (error) throw error;
  return String(data);
}

// Saves everything changed in edit mode. `changes` comes from findChanges in
// documentChanges.js. This touches several tables, so it's a database function
// too: either everything is saved or nothing is. See save_document in the guide.
export async function saveDocument(documentId, changes) {
  const { error } = await supabase.rpc("save_document", {
    p_document_id: documentId,
    p_changes: changes,
  });
  if (error) throw error;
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

// Deletes a document. The database deletes its columns, rows and cells too ("on
// delete cascade"). Returns false if nothing was deleted: when a policy blocks a
// delete, there's no error, just no rows.
export async function deleteDocument(documentId) {
  const { data, error } = await supabase
    .from("document")
    .delete()
    .eq("id", documentId) // without this, it would delete every document you can edit
    .select("id"); // return what was deleted, so it can be checked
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

// How many rows in other documents link to this row, or to any row in this
// document if rowId is left out.
export async function countLinks(documentId, rowId) {
  const { data, error } = await supabase.rpc("count_links", {
    p_document_id: documentId,
    p_row_id: rowId,
  });
  if (error) throw error;
  return data;
}

// How many links to each row are in documents this person can't open, as a Map
// from row id to count. Rows without any are left out.
export async function loadHiddenLinks(documentId) {
  const { data, error } = await supabase.rpc("hidden_links", { p_document_id: documentId });
  if (error) throw error;
  return new Map(data.map((r) => [String(r.row_id), r.links]));
}
