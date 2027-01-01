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
import type { ColumnDetails, ColumnDraft, ColumnType } from "@/lib/types";
import { IconXmark } from "./icons";
import Select from "./Select";
import styles from "./ColumnTypeFields.module.css";

// What changed about a column.
export type ColumnPatch = Partial<Pick<ColumnDraft, "type" | "options" | "pendingOption">>;

type TypeSelectProps = {
  column: ColumnDraft;
  values?: string[];
  onChange: (patch: Pick<ColumnDetails, "type"> & ColumnPatch) => void;
  id?: string;
  className?: string;
};

type FieldsProps = {
  column: ColumnDraft;
  onChange: (patch: ColumnPatch) => void;
};

// The menu of column types. `onChange` gets what changed, like { type: "date" }.
// `values` are the ones already in the column, which become a new dropdown's options.
export function TypeSelect({ column, values = [], onChange, id, className }: TypeSelectProps) {
  function changeType(type: ColumnType) {
    const startOptions = type === "dropdown" && column.options.length === 0;
    onChange(startOptions ? { type, options: values.reduce<string[]>(withOption, []) } : { type });
  }

  return (
    <Select
      id={id}
      className={className}
      label={id ? undefined : `Type of ${column.label || "column"}`}
      value={isCheckbox(column.type) ? "checkbox" : column.type}
      options={TYPE_OPTIONS}
      onChange={changeType}
      disabled={isTypeLocked(column)}
      title={isTypeLocked(column) ? "The Borrowing tracker needs this type" : undefined}
    />
  );
}

// The extra choices some types have: a dropdown's options, or a checkbox's
// style. The other types show nothing.
export default function ColumnTypeFields({
  column,
  onChange,
  startOpen = false,
}: FieldsProps & { startOpen?: boolean }) {
  if (isCheckbox(column.type)) return <CheckboxStyle column={column} onChange={onChange} />;
  if (column.type === "dropdown" && !areOptionsLocked(column)) {
    return <OptionsEditor column={column} onChange={onChange} startOpen={startOpen} />;
  }
  return null;
}

function CheckboxStyle({ column, onChange }: FieldsProps) {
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

function OptionsEditor({ column, onChange, startOpen }: FieldsProps & { startOpen: boolean }) {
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
