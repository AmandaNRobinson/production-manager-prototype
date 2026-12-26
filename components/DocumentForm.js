"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppState, useCurrentPerson, allDepartments, privateDocAudience } from "@/lib/state";
import { IconXmark } from "./icons";
import formStyles from "./EventForm.module.css";
import styles from "./DocumentForm.module.css";

const KIND_COLUMNS = {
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

function toColumnState(kind) {
  return KIND_COLUMNS[kind].map((c) => ({ ...c, isDefault: true }));
}

function privacyLabel(department) {
  return `Private — only visible to ${privateDocAudience(department)}`;
}

export default function DocumentForm({ editingDocument, onClose }) {
  const { state, dispatch } = useAppState();
  const currentPerson = useCurrentPerson();
  const router = useRouter();
  const departments = allDepartments(state).filter((d) => d !== "All departments");
  const nextUid = useRef(0);

  const [title, setTitle] = useState(editingDocument?.title ?? "");
  const [department, setDepartment] = useState(
    editingDocument?.department ?? departments[0] ?? "Exec"
  );
  const [kind, setKind] = useState(editingDocument?.kind ?? "Piece list");
  const [columns, setColumns] = useState(() => toColumnState("Piece list"));
  const [isPrivate, setIsPrivate] = useState(editingDocument?.visibility === "private");

  function handleKindChange(newKind) {
    setKind(newKind);
    setColumns(toColumnState(newKind));
  }

  function updateColumnLabel(index, label) {
    setColumns((cols) =>
      cols.map((c, i) => (i === index ? { ...c, label, isDefault: false } : c))
    );
  }

  function removeColumn(index) {
    setColumns((cols) => cols.filter((_, i) => i !== index));
  }

  function addColumn() {
    nextUid.current += 1;
    setColumns((cols) => [
      ...cols,
      { key: `col-${Date.now()}-${nextUid.current}`, label: "", isDefault: false },
    ]);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const visibility = isPrivate ? "private" : "shared";
    if (editingDocument) {
      dispatch({
        type: "UPDATE_DOCUMENT",
        documentId: editingDocument.id,
        patch: { title, department, visibility },
      });
      onClose();
      return;
    }
    const finalColumns = columns
      .filter((c) => c.label.trim())
      .map(({ key, label }) => ({ key, label: label.trim() }));
    const id = `d-${Date.now()}`;
    dispatch({
      type: "ADD_DOCUMENT",
      document: {
        id,
        creatorId: currentPerson.id,
        title,
        department,
        kind,
        visibility,
        columns: finalColumns,
        entries: [],
      },
    });
    onClose();
    router.push(`/documents/${id}`);
  }

  return (
    <div className={formStyles.backdrop} onClick={onClose}>
      <form
        className={formStyles.panel}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <h2>{editingDocument ? "Edit document" : "New document"}</h2>

        <div className={formStyles.field}>
          <label>Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>

        <div className={formStyles.row}>
          <div className={formStyles.field}>
            <label>Department</label>
            <select value={department} onChange={(e) => setDepartment(e.target.value)}>
              {departments.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </div>
          {!editingDocument && (
            <div className={formStyles.field}>
              <label>Kind</label>
              <select value={kind} onChange={(e) => handleKindChange(e.target.value)}>
                {Object.keys(KIND_COLUMNS).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <label className={styles.checkboxRow}>
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={(e) => setIsPrivate(e.target.checked)}
          />
          {privacyLabel(department)}
        </label>

        {!editingDocument && (
          <div className={formStyles.field}>
            <label>Columns</label>
            <p className={styles.hint}>
              Starting from {kind}&rsquo;s usual columns — rename or remove any of them, or
              add your own. Greyed-out ones are just defaults waiting to be written over.
            </p>
            <div className={styles.columnList}>
              {columns.map((col, i) => (
                <div className={styles.columnRow} key={col.key}>
                  <input
                    className={col.isDefault ? styles.columnInputDefault : ""}
                    value={col.label}
                    placeholder="Column name"
                    onChange={(e) => updateColumnLabel(i, e.target.value)}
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
              ))}
            </div>
            <button type="button" className={styles.addColBtn} onClick={addColumn}>
              + Add column
            </button>
          </div>
        )}

        <div className={formStyles.actions}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {editingDocument ? "Save changes" : "Create document"}
          </button>
        </div>
      </form>
    </div>
  );
}
