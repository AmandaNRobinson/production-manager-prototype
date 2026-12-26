import { useRef, useState } from "react";
import { addColumn as addColumnToDatabase, addRow as addRowToDatabase } from "./documents";
import { useAppState, useCurrentPerson } from "./state";

// Adds a row or column to a document, then updates the app. Both functions
// return true if it worked, so the page knows whether to close the new row or
// column, or keep it open for another try.
export function useAdd() {
  const { dispatch } = useAppState();
  const { productionId } = useCurrentPerson();
  const [isAdding, setIsAdding] = useState(false); // for showing on the page
  const busy = useRef(false); // the same, but it changes right away
  const [addError, setAddError] = useState("");

  // `save` does the request, then dispatches what came back.
  async function run(what, save) {
    // Ignore a second Enter while the first saves, or it would be added twice.
    if (busy.current) return false;
    busy.current = true;
    setIsAdding(true);
    setAddError("");
    try {
      await save();
      return true;
    } catch (error) {
      console.error(`Couldn't add the ${what}:`, error.message);
      setAddError(
        error.code === "42501" // Postgres's code for "permission denied"
          ? `The new ${what} wasn't saved, because you don't have permission to edit this document.`
          : `The new ${what} wasn't saved. Check your connection and try again.`
      );
      return false;
    } finally {
      busy.current = false;
      setIsAdding(false);
    }
  }

  // `values` is what was typed, by column key: { piece: "Wool coat", ... }
  function addRow(doc, values) {
    return run("row", async () => {
      const id = await addRowToDatabase(doc, values);
      dispatch({ type: "ADD_ENTRY", documentId: doc.id, entry: { ...values, id } });
    });
  }

  function addColumn(doc, label) {
    return run("column", async () => {
      const column = await addColumnToDatabase(productionId, doc, label);
      dispatch({ type: "ADD_COLUMN", documentId: doc.id, column });
    });
  }

  const clearAddError = () => setAddError("");

  return { addRow, addColumn, isAdding, addError, clearAddError };
}
