"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./MonthPicker.module.css";

const MONTHS = Array.from({ length: 12 }, (_, month) => {
  const date = new Date(2026, month, 1); // any year works
  return {
    short: date.toLocaleDateString("en-US", { month: "short" }),
    long: date.toLocaleDateString("en-US", { month: "long" }),
  };
});

type MonthPickerProps = {
  year: number;
  month: number;
  today: string;
  onChange: (year: number, month: number) => void;
};

// The calendar's month, as a button that opens a menu for jumping to another one.
// Months count from 0, like JavaScript's. `today` is a date such as "2026-12-31".
// `onChange` gets the new year and month.
export default function MonthPicker({ year, month, today, onChange }: MonthPickerProps) {
  const [open, setOpen] = useState(false);
  const [menuYear, setMenuYear] = useState(year); // the one whose months are listed
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const thisYear = Number(today.slice(0, 4));
  const thisMonth = Number(today.slice(5, 7)) - 1;

  // While the menu is open, close it on Escape or a click anywhere else.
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

  function toggle() {
    setMenuYear(year); // start from the month that's showing
    setOpen(!open);
  }

  function choose(newYear: number, newMonth: number) {
    onChange(newYear, newMonth);
    setOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <h2>
        <button
          type="button"
          ref={buttonRef}
          className={styles.trigger}
          onClick={toggle}
          aria-expanded={open}
          title="Choose a month"
        >
          {MONTHS[month].long} {year}
        </button>
      </h2>

      {open && (
        <div className={styles.menu} role="group" aria-label="Choose a month">
          <div className={styles.yearRow}>
            <button
              type="button"
              className={styles.yearBtn}
              onClick={() => setMenuYear(menuYear - 1)}
              aria-label="Previous year"
            >
              ←
            </button>
            <span className={styles.year} aria-live="polite">
              {menuYear}
            </span>
            <button
              type="button"
              className={styles.yearBtn}
              onClick={() => setMenuYear(menuYear + 1)}
              aria-label="Next year"
            >
              →
            </button>
          </div>

          <div className={styles.months}>
            {MONTHS.map(({ short, long }, i) => {
              const isThisMonth = menuYear === thisYear && i === thisMonth;
              return (
                <button
                  type="button"
                  key={long}
                  className={`${styles.month} ${isThisMonth ? styles.thisMonth : ""}`}
                  onClick={() => choose(menuYear, i)}
                  aria-label={`${long} ${menuYear}`}
                  aria-pressed={menuYear === year && i === month}
                  aria-current={isThisMonth ? "date" : undefined}
                >
                  {short}
                </button>
              );
            })}
          </div>

          <div className={styles.footer}>
            <button
              type="button"
              className={styles.action}
              onClick={() => choose(thisYear, thisMonth)}
            >
              This month
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
