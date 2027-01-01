import { useState } from "react";
import { askConfirm } from "./confirm";
import { countLinks, deleteDocument as deleteDocumentFromDatabase } from "./documents";
import { useAppState } from "./state";
import { messageOf } from "./errors";

// What the confirmation says about rows that link to what's being deleted.
export function linkWarning(count: number) {
  if (count === 0) return "";
  return count === 1
    ? " 1 linked row uses this. It will stay, but the details it shows from here will go blank."
    : ` ${count} linked rows use this. They'll stay, but the details they show from here will go blank.`;
}

// Asks first, deletes a document, then updates the app. It also gives the page
// `isDeleting(id)` and `deleteError`, which is "" when all is well.
// `deleteDocument` returns true if the document was deleted, and false if not.
export function useDelete() {
  const { dispatch } = useAppState();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");

  async function deleteDocument(documentId: string, name: string) {
    setDeletingId(documentId);
    setDeleteError("");
    try {
      // If this fails, stop, so nothing is deleted without the warning.
      const links = await countLinks(documentId);
      const confirmed = await askConfirm({
        title: `Delete “${name}”?`,
        message: `This removes all of its entries.${linkWarning(links)}`,
        confirmText: "Delete",
        danger: true,
      });
      if (!confirmed) return false;

      const deleted = await deleteDocumentFromDatabase(documentId);
      if (deleted) {
        dispatch({ type: "DELETE_DOCUMENT", documentId });
      } else {
        // No error, but nothing was deleted either: the access rules hid it.
        setDeleteError(
          `“${name}” wasn't deleted. You may not have permission, or someone may have already deleted it.`
        );
      }
      return deleted;
    } catch (error) {
      console.error("Couldn't delete:", messageOf(error));
      setDeleteError(`“${name}” wasn't deleted. Check your connection and try again.`);
      return false;
    } finally {
      // Another delete may have started since, so only clear this one.
      setDeletingId((current) => (current === documentId ? null : current));
    }
  }

  const isDeleting = (id: string) => deletingId === id;

  return { deleteDocument, isDeleting, deleteError };
}
