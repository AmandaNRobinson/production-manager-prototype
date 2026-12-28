"use client";

import { nextTodoStatus, useAppState } from "@/lib/state";
import { IconCheck } from "./icons";
import styles from "./TodoStatus.module.css";

// A circle that's empty, half full or checked. Clicking it moves the to-do to
// its next status, and "Done" goes back to "To do".
export function TodoStatusButton({ todo, className = "" }) {
  const { dispatch } = useAppState();
  const next = nextTodoStatus(todo.status);

  return (
    <button
      type="button"
      className={`${styles.circle} ${className}`}
      data-status={todo.status}
      onClick={() => dispatch({ type: "UPDATE_TODO", todoId: todo.id, patch: { status: next } })}
      aria-label={`${todo.title}: ${todo.status}. Change to ${next}`}
      title={`Change to ${next}`}
    >
      {todo.status === "Done" && <IconCheck width={12} height={12} />}
    </button>
  );
}

// `solid` makes it stand out on a tinted background.
export function TodoStatusPill({ status, solid = false }) {
  return (
    <span className={`pill ${styles.pill} ${solid ? styles.solid : ""}`} data-status={status}>
      {status}
    </span>
  );
}
