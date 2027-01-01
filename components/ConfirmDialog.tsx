"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Question } from "@/lib/confirm";
import { answer, cancelConfirm, getQuestion, subscribe } from "@/lib/confirm";
import modal from "./EventForm.module.css";
import styles from "./ConfirmDialog.module.css";

// Shows whatever lib/confirm.ts is asking. It's in the layout, so every page has it.
export default function ConfirmDialog() {
  const question = useSyncExternalStore(subscribe, getQuestion, () => null);
  return question && <Dialog question={question} />;
}

function Dialog({ question }: { question: Question }) {
  const { title, message, confirmText, cancelText, danger } = question;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // Menus and other pop-ups close on Escape or a click elsewhere, and listen on
    // the document. Keep these from reaching them, so only this closes.
    const keepHere = (e: Event) => e.stopPropagation();
    dialog.addEventListener("keydown", keepHere);
    dialog.addEventListener("pointerdown", keepHere);
    dialog.showModal(); // above everything else, and keeps the keyboard inside
    return () => {
      dialog.removeEventListener("keydown", keepHere);
      dialog.removeEventListener("pointerdown", keepHere);
      dialog.close(); // puts the focus back where it was
    };
  }, []);

  // Start on the safe button, so pressing Enter by accident doesn't delete anything.
  useEffect(() => {
    (danger ? cancelRef : confirmRef).current?.focus();
  }, [question, danger]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby={message ? "confirm-message" : undefined}
      onCancel={(e) => {
        e.preventDefault(); // Escape: let React close it
        cancelConfirm();
      }}
      // The panel covers the whole dialog, so this is a click outside it.
      onClick={(e) => e.target === e.currentTarget && cancelConfirm()}
    >
      <div className={modal.panel}>
        <h2 id="confirm-title" className={styles.title}>
          {title}
        </h2>
        {message && (
          <p id="confirm-message" className={styles.message}>
            {message}
          </p>
        )}
        <div className={modal.actions}>
          {cancelText && (
            <button
              type="button"
              ref={cancelRef}
              className="btn btn-secondary"
              onClick={cancelConfirm}
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            ref={confirmRef}
            className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
            onClick={() => answer(true)}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </dialog>
  );
}
