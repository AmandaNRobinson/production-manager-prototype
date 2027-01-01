"use client";

import { useEffect, useState } from "react";
import { areOptionsLocked, columnDetails, fitsType, isTypeLocked } from "@/lib/columnTypes";
import type { Column, ColumnDetails } from "@/lib/types";
import ColumnTypeFields, { TypeSelect } from "./ColumnTypeFields";
import type { ColumnPatch } from "./ColumnTypeFields";
import modal from "./EventForm.module.css";
import styles from "./ColumnSettings.module.css";

type ColumnSettingsProps = {
  column: Column;
  values: string[];
  people: string[];
  onDone: (details: ColumnDetails) => void;
  onClose: () => void;
};

// A pop-up for changing a column's type and options. `values` are the ones in
// the column now, and `people` is a list of names. `onDone` gets the new type
// and options.
export default function ColumnSettings({ column, values, people, onDone, onClose }: ColumnSettingsProps) {
  const [draft, setDraft] = useState(column);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const update = (patch: ColumnPatch) => setDraft((d) => ({ ...d, ...patch }));
  const details = columnDetails(draft);
  const misfits = values.filter((v) => !fitsType(v, details, people)).length;

  return (
    <div className={modal.backdrop} onClick={onClose}>
      <div
        className={modal.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="column-settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="column-settings-title">{column.label}</h2>

        <div className={modal.field}>
          <label htmlFor="column-type">Column type</label>
          <TypeSelect id="column-type" column={draft} values={values} onChange={update} />
        </div>
        {isTypeLocked(column) && (
          <p className={styles.hint}>
            The Borrowing tracker uses this column, so its type{" "}
            {areOptionsLocked(column) && "and options "}can&rsquo;t be changed.
          </p>
        )}
        <ColumnTypeFields
          key={draft.type === "dropdown" ? "options" : "other"}
          column={draft}
          onChange={update}
          startOpen
        />

        {misfits > 0 && (
          <p className={`${modal.warning} ${styles.misfits}`} role="status">
            {misfits === 1 ? "1 cell doesn’t" : `${misfits} cells don’t`}{" "}
            {draft.type === "dropdown" ? "match these options" : "fit this type"}.
            Nothing is erased: the old text stays until someone edits the cell.
          </p>
        )}

        <div className={modal.actions}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onDone(details)}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
