import { useState } from "react";
import { saveCell as saveCellToDatabase } from "./documents";
import { useAppState, useCurrentPerson } from "./state";
import { codeOf, messageOf } from "./errors";

// Saves one cell, then updates the app. Used by the document page and the
// borrowing tracker. It also gives the page what it needs to show progress:
// `isSaving(entryId, key)`, `isSavingAny`, and `saveError`, which is "" when all is well.
export function useSaveCell() {
  const { state, dispatch } = useAppState();
  const { productionId } = useCurrentPerson();
  // One for each cell being saved.
  const [saving, setSaving] = useState<{ entryId: string; key: string }[]>([]);
  const [saveError, setSaveError] = useState("");

  async function saveCell(documentId: string, entryId: string, key: string, value: string) {
    const doc = state.documents.find((d) => d.id === documentId);
    const entry = doc?.entries.find((e) => e.id === entryId);
    const column = doc?.columns.find((c) => c.key === key);
    if (!entry || !column) throw new Error("There's no such cell.");
    if (value === (entry[key] ?? "")) return; // nothing changed

    const thisCell = { entryId, key };
    setSaving((cells) => [...cells, thisCell]);
    setSaveError("");
    try {
      // 1. Save to the database, and wait for it to finish.
      await saveCellToDatabase({
        productionId,
        documentId,
        rowId: entryId,
        columnId: column.id,
        value,
      });
      // 2. It worked, so show the new value.
      dispatch({
        type: "UPDATE_ENTRY",
        documentId,
        entryId,
        patch: { [key]: value },
        savedAt: new Date().toISOString(),
      });
    } catch (error) {
      // 3. It didn't, so the old value stays and the person is told why.
      console.error("Couldn't save the cell:", messageOf(error));
      const what = value ? `“${value}”` : "That change";
      setSaveError(
        codeOf(error) === "42501" // Postgres's code for "permission denied"
          ? `${what} wasn't saved, because you don't have permission to edit this document.`
          : `${what} wasn't saved. Check your connection and try again.`
      );
    } finally {
      // Other cells may still be saving, so only remove this one.
      setSaving((cells) => cells.filter((cell) => cell !== thisCell));
    }
  }

  const isSaving = (entryId: string, key: string) =>
    saving.some((cell) => cell.entryId === entryId && cell.key === key);

  return { saveCell, isSaving, isSavingAny: saving.length > 0, saveError };
}
