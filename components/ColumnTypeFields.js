"use client";

import { useId, useState } from "react";
import {
  areOptionsLocked,
  CHECKBOX_STYLES,
  isCheckbox,
  isTypeLocked,
  TYPE_OPTIONS,
  withOption,
} from "@/lib/columnTypes";
import { IconXmark } from "./icons";
import styles from "./ColumnTypeFields.module.css";

// The menu of column types. `onChange` gets what changed, like { type: "date" }.
// `values` are the ones already in the column, which become a new dropdown's options.
export function TypeSelect({ column, values = [], onChange, id }) {
  function changeType(type) {
    const startOptions = type === "dropdown" && column.options.length === 0;
    onChange(startOptions ? { type, options: values.reduce(withOption, []) } : { type });
  }

  return (
    <select
      id={id}
      value={isCheckbox(column.type) ? "checkbox" : column.type}
      onChange={(e) => changeType(e.target.value)}
      disabled={isTypeLocked(column)}
      title={isTypeLocked(column) ? "The Borrowing tracker needs this type" : undefined}
      aria-label={id ? undefined : `Type of ${column.label || "column"}`}
    >
      {TYPE_OPTIONS.map((t) => (
        <option key={t.value} value={t.value}>
          {t.label}
        </option>
      ))}
    </select>
  );
}

// The extra choices some types have: a dropdown's options, or a checkbox's
// style. The other types show nothing.
export default function ColumnTypeFields({ column, onChange, startOpen = false }) {
  if (isCheckbox(column.type)) return <CheckboxStyle column={column} onChange={onChange} />;
  if (column.type === "dropdown" && !areOptionsLocked(column)) {
    return <OptionsEditor column={column} onChange={onChange} startOpen={startOpen} />;
  }
  return null;
}

function CheckboxStyle({ column, onChange }) {
  const name = useId();
  return (
    <fieldset className={styles.checkboxStyle}>
      <legend className={styles.legend}>Checkbox style for {column.label || "this column"}</legend>
      {CHECKBOX_STYLES.map((s) => (
        <label key={s.value} className={styles.choice}>
          <input
            type="radio"
            name={name}
            checked={column.type === s.value}
            onChange={() => onChange({ type: s.value })}
          />
          {s.label}
        </label>
      ))}
    </fieldset>
  );
}

function OptionsEditor({ column, onChange, startOpen }) {
  const [open, setOpen] = useState(startOpen || column.options.length === 0);
  // Kept with the column, so an option that's typed but not added is still
  // saved (see columnDetails).
  const pending = column.pendingOption ?? "";

  function addOption() {
    onChange({ options: withOption(column.options, pending), pendingOption: "" });
  }

  return (
    <details
      className={styles.options}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>Options ({column.options.length})</summary>
      {column.options.length > 0 && (
        <ul className={styles.optionList}>
          {column.options.map((option) => (
            <li key={option}>
              <span>{option}</span>
              <button
                type="button"
                onClick={() => onChange({ options: column.options.filter((o) => o !== option) })}
                aria-label={`Remove option ${option}`}
                title="Remove option"
              >
                <IconXmark width={10} height={10} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.addOption}>
        <input
          value={pending}
          onChange={(e) => onChange({ pendingOption: e.target.value })}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // or it would submit the form around it
            addOption();
          }}
          placeholder="New option"
          aria-label={`New option for ${column.label || "column"}`}
        />
        <button type="button" onClick={addOption} disabled={!pending.trim()}>
          Add
        </button>
      </div>
    </details>
  );
}
