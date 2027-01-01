"use client";

import { CAN_CHANGE_TODOS, nextTodoStatus } from "@/lib/state";
import type { Todo, TodoStatus } from "@/lib/types";
import { IconCheck } from "./icons";
import styles from "./TodoStatus.module.css";

type TodoStatusButtonProps = {
  todo: Todo;
  onChange: (todo: Todo, status: TodoStatus) => void;
  saving: boolean;
  className?: string;
};

// A circle that's empty, half full or checked. Clicking it moves the to-do to
// its next status, and "Done" goes back to "To do". It only shows the status to
// anyone who can't change it. `onChange` gets the to-do and its new status, and
// `saving` is true while that's being saved (see useChangeTodo).
export function TodoStatusButton({ todo, onChange, saving, className = "" }: TodoStatusButtonProps) {
  const next = nextTodoStatus(todo.status);
  const canChange = CAN_CHANGE_TODOS && todo.canEdit;

  return (
    <button
      type="button"
      className={`${styles.circle} ${className}`}
      data-status={todo.status}
      disabled={!canChange || saving}
      onClick={() => onChange(todo, next)}
      aria-label={`${todo.title}: ${todo.status}${canChange ? `. Change to ${next}` : ""}`}
      title={canChange ? `Change to ${next}` : todo.status}
    >
      {todo.status === "Done" && <IconCheck width={12} height={12} />}
    </button>
  );
}

// `solid` makes it stand out on a tinted background.
export function TodoStatusPill({ status, solid = false }: { status: TodoStatus; solid?: boolean }) {
  return (
    <span className={`pill ${styles.pill} ${solid ? styles.solid : ""}`} data-status={status}>
      {status}
    </span>
  );
}
