"use client";

import { useEffect, useState } from "react";
import type { Todo } from "@/lib/types";
import type { useChangeTodo } from "@/lib/useTodos";
import { IconXmark } from "./icons";
import styles from "./TodoUndo.module.css";

const SHOWN_FOR = 10000; // milliseconds

type TodoUndoProps = { changes: ReturnType<typeof useChangeTodo> };

// A message at the bottom of the screen after a to-do is marked done, in case it
// was an accident. The outside is always on the page, because screen readers only
// announce what's added to a role="status" that was already there.
export default function TodoUndo({ changes }: TodoUndoProps) {
  const { justFinished } = changes;
  return (
    <div className={styles.corner} role="status">
      {justFinished && <Message key={justFinished.id} todo={justFinished} changes={changes} />}
    </div>
  );
}

// `todo` still has the status it had before it was done.
function Message({ todo, changes }: TodoUndoProps & { todo: Todo }) {
  const { changeStatus, isChanging, dismissFinished } = changes;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [failed, setFailed] = useState(false);
  const saving = isChanging(todo.id);
  const waiting = hovered || focused || saving;

  // It goes away by itself, but not while someone is using it.
  useEffect(() => {
    if (waiting) return;
    const timer = setTimeout(dismissFinished, SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [waiting, dismissFinished]);

  async function undo() {
    if (saving) return;
    setFailed(false);
    const saved = await changeStatus(todo, todo.status); // this also closes the message
    if (!saved) setFailed(true);
  }

  return (
    <div
      className={styles.message}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <span className={styles.text}>
        {failed ? `Couldn't undo. “${todo.title}” is still done.` : `Marked “${todo.title}” done.`}
      </span>
      {/* Not `disabled`, which would lose the keyboard's place. */}
      <button type="button" className={styles.undo} onClick={undo} aria-disabled={saving}>
        {failed ? "Try again" : "Undo"}
      </button>
      <button
        type="button"
        className={styles.close}
        onClick={dismissFinished}
        aria-label="Close message"
      >
        <IconXmark width={14} height={14} />
      </button>
    </div>
  );
}
