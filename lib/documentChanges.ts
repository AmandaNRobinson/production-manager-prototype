import { columnDetails } from "./columnTypes";
import { FULL_PRODUCTION } from "./documents";
import type { ColumnDetails, DocumentChanges, ProductionDocument } from "./types";

// Compares an edited draft with the saved document. Returns only what's
// different, in the shape save_document expects, or null if nothing is.
//
// Sending only the changes means that saving doesn't undo something another
// person changed elsewhere in the document.
export function findChanges(
  saved: ProductionDocument,
  draft: ProductionDocument
): DocumentChanges | null {
  const savedEntries = new Map(saved.entries.map((e) => [e.id, e]));
  const savedColumns = new Map(saved.columns.map((c) => [c.id, c]));
  const draftEntryIds = new Set(draft.entries.map((e) => e.id));

  // Rows and columns that aren't saved yet have temporary ids, like "new-1".
  // The database swaps in the real ones.
  const addedEntries = draft.entries.filter((e) => !savedEntries.has(e.id));
  const newRows = addedEntries.filter((e) => !e.sourceRowId).map((e) => e.id);
  const linkedRows = addedEntries
    .filter((e) => e.sourceRowId)
    .map((e) => ({ id: e.id, source_document: e.sourceDocumentId, source_row: e.sourceRowId }));
  const newColumns = draft.columns
    .filter((c) => !savedColumns.has(c.id))
    .map((c) => ({ id: c.id, title: c.label, ...columnDetails(c) }));
  const changedColumns = draft.columns
    .filter((c) => {
      const before = savedColumns.get(c.id);
      return before && !sameDetails(before, c);
    })
    .map((c) => ({ id: c.id, ...columnDetails(c) }));
  const deletedRows = saved.entries.filter((e) => !draftEntryIds.has(e.id)).map((e) => e.id);

  const cells: NonNullable<DocumentChanges["cells"]> = [];
  for (const entry of draft.entries) {
    for (const column of draft.columns) {
      const value = entry[column.key] ?? "";
      if (value !== (savedEntries.get(entry.id)?.[column.key] ?? "")) {
        cells.push({ row: entry.id, column: column.id, value });
      }
    }
  }

  const changes: DocumentChanges = {};
  const title = draft.title.trim() || saved.title; // a blank title keeps the old one
  if (title !== saved.title) changes.name = title;
  if (draft.publicPermission !== saved.publicPermission) {
    changes.public_permission = draft.publicPermission;
  }
  if (draft.department !== saved.department) {
    // The database has no department stored for "Full production", so send null.
    const [from, to] = [saved.department, draft.department].map((d) =>
      d === FULL_PRODUCTION ? null : d
    );
    changes.department = { from, to };
  }
  if (deletedRows.length > 0) changes.deleted_rows = deletedRows;
  if (newColumns.length > 0) changes.new_columns = newColumns;
  if (changedColumns.length > 0) changes.changed_columns = changedColumns;
  if (newRows.length > 0) changes.new_rows = newRows;
  if (linkedRows.length > 0) changes.linked_rows = linkedRows;
  if (cells.length > 0) changes.cells = cells;

  return Object.keys(changes).length > 0 ? changes : null;
}

// Whether two versions of a column have the same type and options.
function sameDetails(a: ColumnDetails, b: ColumnDetails) {
  return JSON.stringify(columnDetails(a)) === JSON.stringify(columnDetails(b));
}
