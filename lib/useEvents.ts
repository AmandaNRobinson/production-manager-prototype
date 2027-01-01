import { useRef, useState } from "react";
import { askConfirm } from "./confirm";
import {
  createEvent,
  deleteEvent as deleteEventFromDatabase,
  loadEvent,
  updateEvent,
} from "./events";
import { useAppState, useCurrentPerson } from "./state";
import { codeOf, messageOf } from "./errors";
import type { CalendarEvent, EventDetails } from "./types";

// Creates an event, or saves changes to one. Used by the event and meeting forms.
export function useSaveEvent() {
  const { state, dispatch } = useAppState();
  const { productionId } = useCurrentPerson();
  const [isSaving, setIsSaving] = useState(false); // for showing on the form
  const busy = useRef(false); // the same, but it changes right away
  const [saveError, setSaveError] = useState("");

  // `eventId` is the one to change, or undefined for a new one. Returns true if
  // the form can close.
  async function saveEvent(eventId: string | undefined, details: EventDetails) {
    if (busy.current) return false; // or a double click would create two
    busy.current = true;
    setIsSaving(true);
    setSaveError("");
    let savedId: string | null = null;
    try {
      if (eventId) {
        await updateEvent(eventId, details, state.timeZone);
        savedId = eventId;
      } else {
        savedId = await createEvent(productionId, details, state.timeZone);
      }
      // Load it back, to show exactly what the database has.
      const event = await loadEvent(savedId);
      if (!event) dispatch({ type: "DELETE_EVENT", eventId: savedId }); // deleted since
      else if (eventId) dispatch({ type: "UPDATE_EVENT", eventId, patch: event });
      else dispatch({ type: "ADD_EVENT", event });
      return true;
    } catch (error) {
      console.error("Couldn't save the event:", messageOf(error));
      if (savedId) {
        // It was saved, so trying again could make a second one.
        setSaveError("The event was saved, but couldn't be shown. Close this and reload the page to see it.");
      } else if (codeOf(error) === "42501") {
        // Postgres's code for "permission denied"
        setSaveError(
          eventId
            ? "Nothing was saved. You may not have permission, or someone may have deleted this event."
            : "The event wasn't created, because you don't have permission."
        );
      } else if (codeOf(error) === "23503") {
        // Postgres's code for pointing at something that doesn't exist
        setSaveError(
          "Nothing was saved, because a person or department is no longer in the production. Reload the page and try again."
        );
      } else {
        setSaveError("Nothing was saved. Check your connection and try again.");
      }
      return false;
    } finally {
      busy.current = false;
      setIsSaving(false);
    }
  }

  return { saveEvent, isSaving, saveError };
}

// Asks first, then deletes an event. It also gives the page `isDeleting(id)` and
// `deleteError`, which is "" when all is well.
export function useDeleteEvent() {
  const { dispatch } = useAppState();
  const [deleting, setDeleting] = useState<string[]>([]); // the ids being deleted
  const [deleteError, setDeleteError] = useState("");

  async function deleteEvent(event: CalendarEvent) {
    const confirmed = await askConfirm({
      title: `Delete “${event.title}”?`,
      message: "You can't undo this.",
      confirmText: "Delete",
      danger: true,
    });
    if (!confirmed) return;
    setDeleting((ids) => [...ids, event.id]);
    setDeleteError("");
    try {
      if (await deleteEventFromDatabase(event.id)) {
        dispatch({ type: "DELETE_EVENT", eventId: event.id });
      } else {
        setDeleteError(
          `“${event.title}” wasn't deleted. You may not have permission, or someone may have already deleted it.`
        );
      }
    } catch (error) {
      console.error("Couldn't delete the event:", messageOf(error));
      setDeleteError(`“${event.title}” wasn't deleted. Check your connection and try again.`);
    } finally {
      setDeleting((ids) => ids.filter((id) => id !== event.id));
    }
  }

  const isDeleting = (id: string) => deleting.includes(id);

  return { deleteEvent, isDeleting, deleteError };
}
