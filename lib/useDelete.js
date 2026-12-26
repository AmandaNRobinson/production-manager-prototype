import { useState } from "react";
import {
  deleteDocument as deleteDocumentFromDatabase,
  deleteRow as deleteRowFromDatabase,
} from "./documents";
import { useAppState } from "./state";

// Deletes a row or a whole document, then updates the app. It also gives the
// page `isDeleting(id)` and `deleteError`, which is "" when all is well.
export function useDelete() {
  const { dispatch } = useAppState();
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  // Both deletes work the same way: `request` is the delete to run, and
  // `action` is what to dispatch once it has worked.
  async function run({ id, name, request, action }) {
    setDeletingId(id);
    setDeleteError("");
    try {
      const deleted = await request(id);
      if (deleted) {
        dispatch(action);
      } else {
        // No error, but nothing was deleted either: the access rules hid it.
        setDeleteError(
          `“${name}” wasn't deleted. You may not have permission, or someone may have already deleted it.`
        );
      }
    } catch (error) {
      console.error("Couldn't delete:", error.message);
      setDeleteError(`“${name}” wasn't deleted. Check your connection and try again.`);
    } finally {
      // Another delete may have started since, so only clear this one.
      setDeletingId((current) => (current === id ? null : current));
    }
  }

  function deleteRow(documentId, entryId, name) {
    return run({
      id: entryId,
      name,
      request: deleteRowFromDatabase,
      action: { type: "DELETE_ENTRY", documentId, entryId },
    });
  }

  function deleteDocument(documentId, name) {
    return run({
      id: documentId,
      name,
      request: deleteDocumentFromDatabase,
      action: { type: "DELETE_DOCUMENT", documentId },
    });
  }

  const isDeleting = (id) => deletingId === id;

  return { deleteRow, deleteDocument, isDeleting, deleteError };
}
