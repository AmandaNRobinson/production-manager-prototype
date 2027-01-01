import { useRef, useState } from "react";
import { findChanges } from "./documentChanges";
import {
  createDocument as createDocumentInDatabase,
  loadDocument,
  saveDocument as saveDocumentToDatabase,
} from "./documents";
import { useAppState, useCurrentPerson } from "./state";
import { codeOf, messageOf } from "./errors";
import type { NewDocument, ProductionDocument } from "./types";

const isPermissionError = (error: unknown) => codeOf(error) === "42501"; // Postgres's code for it

// Creates a document. Used by the New document form.
export function useCreateDocument() {
  const { dispatch } = useAppState();
  const { productionId } = useCurrentPerson();
  const [isCreating, setIsCreating] = useState(false); // for showing on the form
  const busy = useRef(false); // the same, but it changes right away
  const [createError, setCreateError] = useState("");

  // Returns the new document's id, or null if it didn't work.
  async function createDocument(details: NewDocument) {
    if (busy.current) return null; // or a double click would create two
    busy.current = true;
    setIsCreating(true);
    setCreateError("");
    let id: string | null = null;
    try {
      id = await createDocumentInDatabase(productionId, details);
      // Load it back, because the app needs the ids of its columns too.
      const document = await loadDocument(id);
      if (!document) throw new Error("The new document couldn't be found.");
      dispatch({ type: "ADD_DOCUMENT", document });
      return id;
    } catch (error) {
      console.error("Couldn't create the document:", messageOf(error));
      if (id) {
        // It was saved, so trying again would make a second one.
        setCreateError("The document was created, but couldn't be opened. Reload the page to see it.");
      } else if (isPermissionError(error)) {
        setCreateError("The document wasn't created, because you don't have permission.");
      } else {
        setCreateError("The document wasn't created. Check your connection and try again.");
      }
      return null;
    } finally {
      busy.current = false;
      setIsCreating(false);
    }
  }

  return { createDocument, isCreating, createError };
}

// Saves everything changed in edit mode at once. Used by the document page.
export function useSaveDocument() {
  const { dispatch } = useAppState();
  const [isSaving, setIsSaving] = useState(false); // for showing on the page
  const busy = useRef(false); // the same, but it changes right away
  const [saveError, setSaveError] = useState("");

  // Returns true if the changes were saved, so the page knows whether to close
  // edit mode or keep the draft for another try.
  async function saveDocument(saved: ProductionDocument, draft: ProductionDocument) {
    const changes = findChanges(saved, draft);
    if (!changes) return true; // nothing to save
    if (busy.current) return false; // or a double click would add rows twice
    busy.current = true;
    setIsSaving(true);
    setSaveError("");
    let wasSaved = false;
    try {
      await saveDocumentToDatabase(saved.id, changes);
      wasSaved = true;
      // Load it back, because new rows and columns have ids now, and this
      // person's own access may have changed.
      const document = await loadDocument(saved.id);
      dispatch(
        document
          ? { type: "UPDATE_DOCUMENT", documentId: saved.id, patch: document }
          : { type: "HIDE_DOCUMENT", documentId: saved.id } // saved, but they can't see it now
      );
    } catch (error) {
      console.error("Couldn't save the document:", messageOf(error));
      if (wasSaved) {
        setSaveError("Your changes were saved, but couldn't be shown. Reload the page to see them.");
      } else if (isPermissionError(error)) {
        setSaveError(
          changes.linked_rows
            ? "Nothing was saved, because you can't edit this document or can't open one you linked to."
            : "Nothing was saved, because you don't have permission to edit this document."
        );
      } else if (codeOf(error) === "23503") {
        // Postgres's code for pointing at something that doesn't exist
        setSaveError(
          "Nothing was saved, because someone else deleted a row or column you changed or linked to. Copy anything you need, then cancel and reload the page."
        );
      } else {
        setSaveError("Nothing was saved. Check your connection and try again.");
      }
    } finally {
      busy.current = false;
      setIsSaving(false);
    }
    return wasSaved;
  }

  const clearSaveError = () => setSaveError("");

  return { saveDocument, isSaving, saveError, clearSaveError };
}
