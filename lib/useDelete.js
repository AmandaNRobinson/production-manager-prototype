import { useState } from "react";
import { deleteDocument as deleteDocumentFromDatabase } from "./documents";
import { useAppState } from "./state";

// Deletes a document, then updates the app. It also gives the page
// `isDeleting(id)` and `deleteError`, which is "" when all is well.
export function useDelete() {
  const { dispatch } = useAppState();
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  async function deleteDocument(documentId, name) {
    setDeletingId(documentId);
    setDeleteError("");
    try {
      const deleted = await deleteDocumentFromDatabase(documentId);
      if (deleted) {
        dispatch({ type: "DELETE_DOCUMENT", documentId });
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
      setDeletingId((current) => (current === documentId ? null : current));
    }
  }

  const isDeleting = (id) => deletingId === id;

  return { deleteDocument, isDeleting, deleteError };
}
