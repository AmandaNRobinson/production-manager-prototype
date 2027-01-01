import { useCallback, useRef, useState } from "react";
import { askConfirm } from "./confirm";
import type { Action } from "./state";
import { personWithTodo, useAppState, useCurrentPerson } from "./state";
import {
  createTodo,
  deleteTodo as deleteTodoFromDatabase,
  loadTodo,
  setTodoStatus,
  updateTodo,
} from "./todos";
import { useSessionState } from "./useSessionState";
import { codeOf, messageOf } from "./errors";
import type { Todo, TodoDetails, TodoStatus } from "./types";

// The address of a to-do on the To-do page, which scrolls to it.
export const todoHref = (todo: Pick<Todo, "id">) => `/todo#todo-${todo.id}`;

// The To-do page remembers its filters, so they could hide a to-do. This returns a
// function that opens a list with the to-do on it, in all departments. The filter
// they saved stays as it was. Call it just before going to todoHref.
export function useRevealTodo() {
  const { state } = useAppState();
  const [, setPerson] = useSessionState<string>("todo:person");
  const [, setShowAllDepartments] = useSessionState<boolean>("todo:showAllDepartments");
  const [, setShowCompleted] = useSessionState<boolean>("todo:showCompleted");

  return function revealTodo(todo: Todo) {
    setPerson(personWithTodo(state, todo) ?? "all"); // only Exec can choose "all"
    setShowAllDepartments(true);
    if (todo.status === "Done") setShowCompleted(true); // it's in the section that starts closed
  };
}

// Creates a to-do, or saves changes to one. Used by the to-do form.
export function useSaveTodo() {
  const { dispatch } = useAppState();
  const { productionId } = useCurrentPerson();
  const [isSaving, setIsSaving] = useState(false); // for showing on the form
  const busy = useRef(false); // the same, but it changes right away
  const [saveError, setSaveError] = useState("");

  // `todoId` is the one to change, or undefined for a new one. Returns true if
  // the form can close.
  async function saveTodo(todoId: string | undefined, details: TodoDetails) {
    if (busy.current) return false; // or a double click would create two
    busy.current = true;
    setIsSaving(true);
    setSaveError("");
    let savedId: string | null = null;
    try {
      if (todoId) {
        await updateTodo(todoId, details);
        savedId = todoId;
      } else {
        savedId = await createTodo(productionId, details);
      }
      // Load it back, because this person's own access may have changed.
      const todo = await loadTodo(savedId);
      if (!todo) dispatch({ type: "DELETE_TODO", todoId: savedId }); // deleted since, or not theirs to see anymore
      else if (todoId) dispatch({ type: "UPDATE_TODO", todoId, patch: todo });
      else dispatch({ type: "ADD_TODO", todo });
      return true;
    } catch (error) {
      console.error("Couldn't save the to-do:", messageOf(error));
      if (savedId) {
        // It was saved, so trying again could make a second one.
        setSaveError("The to-do was saved, but couldn't be shown. Close this and reload the page to see it.");
      } else if (codeOf(error) === "42501") {
        // Postgres's code for "permission denied"
        setSaveError(
          todoId
            ? "Nothing was saved. You may not have permission, or someone may have deleted this to-do."
            : "The to-do wasn't created, because you don't have permission."
        );
      } else if (codeOf(error) === "23503") {
        // Postgres's code for pointing at something that doesn't exist
        setSaveError(
          "Nothing was saved, because someone's role or place in the production has changed. Reload the page and try again."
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

  return { saveTodo, isSaving, saveError };
}

// Changes a to-do's status, or deletes it. Used by the pages that list to-dos.
// It also gives the page `isChanging(id)` and `todoError`, which is "" when all
// is well. `justFinished` is the last to-do marked done, as it was before that, or
// null. TodoUndo uses it to offer to change it back.
export function useChangeTodo() {
  const { dispatch } = useAppState();
  const [changing, setChanging] = useState<string[]>([]); // the ids being saved
  const [todoError, setTodoError] = useState("");
  const [justFinished, setJustFinished] = useState<Todo | null>(null);
  const dismissFinished = useCallback(() => setJustFinished(null), []);

  // `save` returns false if the database didn't change anything. This returns
  // whether it was changed.
  async function change(
    todo: Todo,
    save: () => Promise<boolean>,
    action: Action,
    problem: string
  ) {
    setChanging((ids) => [...ids, todo.id]);
    setTodoError("");
    try {
      if (await save()) {
        dispatch(action);
        // Once it's reopened or deleted, there's nothing to undo.
        setJustFinished((finished) => (finished?.id === todo.id ? null : finished));
        return true;
      }
      setTodoError(
        `“${todo.title}” ${problem}. You may not have permission, or someone may have already deleted it.`
      );
    } catch (error) {
      console.error("Couldn't change the to-do:", messageOf(error));
      setTodoError(`“${todo.title}” ${problem}. Check your connection and try again.`);
    } finally {
      // Others may still be saving, so only remove this one.
      setChanging((ids) => ids.filter((id) => id !== todo.id));
    }
    return false;
  }

  async function changeStatus(todo: Todo, status: TodoStatus) {
    const saved = await change(
      todo,
      () => setTodoStatus(todo.id, status),
      { type: "UPDATE_TODO", todoId: todo.id, patch: { status } },
      "wasn't changed"
    );
    if (saved && status === "Done") setJustFinished(todo);
    return saved;
  }

  async function deleteTodo(todo: Todo) {
    const confirmed = await askConfirm({
      title: `Delete “${todo.title}”?`,
      message: "You can't undo this.",
      confirmText: "Delete",
      danger: true,
    });
    if (!confirmed) return;
    await change(
      todo,
      () => deleteTodoFromDatabase(todo.id),
      { type: "DELETE_TODO", todoId: todo.id },
      "wasn't deleted"
    );
  }

  const isChanging = (id: string) => changing.includes(id);

  return { changeStatus, deleteTodo, isChanging, todoError, justFinished, dismissFinished };
}
