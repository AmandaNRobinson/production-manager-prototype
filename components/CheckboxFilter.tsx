"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./CheckboxFilter.module.css";

type CheckboxFilterProps = {
  noun: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
};

// A dropdown of checkboxes, for showing several kinds of thing at once.
// `selected` lists the checked options, and only those show, so an empty list
// shows nothing. `noun` is plural, such as "departments".
export default function CheckboxFilter({ noun, options, selected, onChange }: CheckboxFilterProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // While the list is open, close it on Escape or a click anywhere else.
  useEffect(() => {
    if (!open) return;

    function handlePointerDown(e: PointerEvent) {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function toggle(option: string) {
    onChange(
      options.filter((o) => (o === option ? !selected.includes(o) : selected.includes(o)))
    );
  }

  let summary = `${selected.length} ${noun}`;
  if (selected.length === 0) summary = `No ${noun}`;
  else if (selected.length === options.length) summary = `All ${noun}`;
  else if (selected.length === 1) summary = selected[0];

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        type="button"
        ref={buttonRef}
        className={styles.button}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`Filter ${noun}: ${summary}`}
      >
        {summary}
      </button>

      {open && (
        <div className={styles.menu} role="group" aria-label={`Show ${noun}`}>
          {options.map((option) => (
            <label key={option} className={styles.option}>
              <input
                type="checkbox"
                checked={selected.includes(option)}
                onChange={() => toggle(option)}
              />
              {option}
            </label>
          ))}
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.action}
              onClick={() => onChange(options)}
              disabled={selected.length === options.length}
            >
              Select all
            </button>
            <button
              type="button"
              className={styles.action}
              onClick={() => onChange([])}
              disabled={selected.length === 0}
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
