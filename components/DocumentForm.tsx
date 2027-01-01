"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  useAppState,
  documentDepartments,
  alwaysEditText,
  startingOptions,
  PERMISSION_OPTIONS,
} from "@/lib/state";
import { defaultType } from "@/lib/columnTypes";
import { useCreateDocument } from "@/lib/useSaveDocument";
import { useFieldErrors } from "@/lib/useFieldErrors";
import type { ColumnDraft, Permission, ProductionDocument } from "@/lib/types";
import ColumnTypeFields, { TypeSelect } from "./ColumnTypeFields";
import type { ColumnPatch } from "./ColumnTypeFields";
import FieldError from "./FieldError";
import { IconXmark } from "./icons";
import Select from "./Select";
import formStyles from "./EventForm.module.css";
import styles from "./DocumentForm.module.css";

// `isDefault` is true until someone renames it.
type FormColumn = ColumnDraft & { key: string; isDefault: boolean };

const KIND_COLUMNS: Record<string, { key: string; label: string }[]> = {
  "Piece list": [
    { key: "piece", label: "Piece" },
    { key: "quantity", label: "Quantity" },
    { key: "character", label: "Character" },
    { key: "source", label: "Source" },
    { key: "returnBy", label: "Return by" },
    { key: "status", label: "Status" },
    { key: "returnedOn", label: "Date returned" },
  ],
  "Build list": [
    { key: "piece", label: "Piece" },
    { key: "quantity", label: "Quantity" },
    { key: "location", label: "Location" },
    { key: "source", label: "Source" },
    { key: "status", label: "Status" },
  ],
  Notes: [
    { key: "scene", label: "Scene" },
    { key: "note", label: "Note" },
    { key: "owner", label: "Owner" },
  ],
};

function toColumnState(kind: string, documents: ProductionDocument[]): FormColumn[] {
  // Renaming a usual column keeps its fieldKey, so the app still knows it's the
  // status, for example.
  return KIND_COLUMNS[kind].map((c) => {
    const type = defaultType(c.key);
    const options = type === "dropdown" ? startingOptions(documents, c.key) : [];
    return { ...c, fieldKey: c.key, type, options, isDefault: true };
  });
}

export default function DocumentForm({ onClose }: { onClose: () => void }) {
  const { state } = useAppState();
  const { createDocument, isCreating, createError } = useCreateDocument();
  const router = useRouter();
  const departments = documentDepartments(state);
  const nextUid = useRef(0);

  const [title, setTitle] = useState("");
  const { errors, formProps, fieldProps } = useFieldErrors({
    "document-title": "Enter a title.",
  });
  const [department, setDepartment] = useState(departments[0]);
  const [kind, setKind] = useState("Piece list");
  const [columns, setColumns] = useState(() => toColumnState("Piece list", state.documents));
  const [publicPermission, setPublicPermission] = useState<Permission>("edit");

  function handleKindChange(newKind: string) {
    setKind(newKind);
    setColumns(toColumnState(newKind, state.documents));
  }

  function updateColumnLabel(index: number, label: string) {
    setColumns((cols) =>
      cols.map((c, i) => (i === index ? { ...c, label, isDefault: false } : c))
    );
  }

  // For its type and options (see ColumnTypeFields).
  function updateColumn(index: number, patch: ColumnPatch) {
    setColumns((cols) => cols.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  function removeColumn(index: number) {
    setColumns((cols) => cols.filter((_, i) => i !== index));
  }

  function addColumn() {
    nextUid.current += 1;
    setColumns((cols) => [
      ...cols,
      {
        key: `col-${Date.now()}-${nextUid.current}`,
        label: "",
        type: "text",
        options: [],
        isDefault: false,
      },
    ]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const finalColumns = columns
      .filter((c) => c.label.trim())
      .map((c) => ({ ...c, label: c.label.trim() }));
    const id = await createDocument({
      title: title.trim(),
      department,
      kind,
      publicPermission,
      columns: finalColumns,
    });
    if (!id) return; // it failed, so keep the form open with what was typed
    onClose();
    router.push(`/documents/${id}?edit=1`);
  }

  return (
    <div className={formStyles.backdrop} onClick={isCreating ? undefined : onClose}>
      <form
        className={formStyles.panel}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        {...formProps}
      >
        <h2>New document</h2>

        <div className={formStyles.field}>
          <label htmlFor="document-title">Title</label>
          <input
            {...fieldProps("document-title")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            pattern=".*\S.*" // not just spaces
            required
          />
          <FieldError id="document-title" errors={errors} />
        </div>

        <div className={formStyles.row}>
          <div className={formStyles.field}>
            <label>Department</label>
            <Select
              label="Department"
              value={department}
              options={departments}
              onChange={setDepartment}
            />
          </div>
          <div className={formStyles.field}>
            <label>Kind</label>
            <Select
              label="Kind"
              value={kind}
              options={Object.keys(KIND_COLUMNS)}
              onChange={handleKindChange}
            />
          </div>
        </div>

        <div className={formStyles.field}>
          <label htmlFor="document-permission">Everyone else can</label>
          <Select
            id="document-permission"
            value={publicPermission}
            options={PERMISSION_OPTIONS}
            onChange={setPublicPermission}
          />
          <p className={styles.hint}>{alwaysEditText(department)}</p>
        </div>

        <div className={formStyles.field}>
          <label>Columns</label>
          <p className={styles.hint}>
            Starting from {kind}&rsquo;s usual columns — rename or remove any of them, or
            add your own. Greyed-out ones are just defaults waiting to be written over. The
            menu beside each name sets what goes in it.
          </p>
          <div className={styles.columnList}>
            {columns.map((col, i) => (
              <div key={col.key}>
                <div className={styles.columnRow}>
                  <input
                    className={col.isDefault ? styles.columnInputDefault : ""}
                    value={col.label}
                    placeholder="Column name"
                    onChange={(e) => updateColumnLabel(i, e.target.value)}
                  />
                  <TypeSelect
                    className={styles.columnType}
                    column={col}
                    onChange={(patch) => updateColumn(i, patch)}
                  />
                  <button
                    type="button"
                    className={styles.removeColBtn}
                    onClick={() => removeColumn(i)}
                    aria-label={`Remove ${col.label || "column"}`}
                  >
                    <IconXmark width={12} height={12} />
                  </button>
                </div>
                <ColumnTypeFields
                  column={col}
                  onChange={(patch) => updateColumn(i, patch)}
                />
              </div>
            ))}
          </div>
          <button type="button" className={styles.addColBtn} onClick={addColumn}>
            + Add column
          </button>
        </div>

        {createError && (
          <p className="error-message" role="alert">
            {createError}
          </p>
        )}

        <div className={formStyles.actions}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={isCreating}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isCreating}>
            {isCreating ? "Creating…" : "Create document"}
          </button>
        </div>
      </form>
    </div>
  );
}
