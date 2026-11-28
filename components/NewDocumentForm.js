"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAppState, allDepartments } from "@/lib/state";
import styles from "./EventForm.module.css";

const KIND_COLUMNS = {
  "Piece list": [
    { key: "piece", label: "Piece" },
    { key: "character", label: "Character" },
    { key: "source", label: "Source" },
    { key: "returnBy", label: "Return by" },
    { key: "status", label: "Status" },
  ],
  "Build list": [
    { key: "piece", label: "Piece" },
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

export default function NewDocumentForm({ editingDocument, onClose }) {
  const { state, dispatch } = useAppState();
  const router = useRouter();
  const departments = allDepartments(state).filter((d) => d !== "All departments");

  const [title, setTitle] = useState(editingDocument?.title ?? "");
  const [department, setDepartment] = useState(
    editingDocument?.department ?? departments[0] ?? "Exec"
  );
  const [kind, setKind] = useState(editingDocument?.kind ?? "Piece list");

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingDocument) {
      dispatch({
        type: "UPDATE_DOCUMENT",
        documentId: editingDocument.id,
        patch: { title, department },
      });
      onClose();
      return;
    }
    const id = `d-${Date.now()}`;
    dispatch({
      type: "ADD_DOCUMENT",
      document: {
        id,
        title,
        department,
        kind,
        columns: KIND_COLUMNS[kind],
        entries: [],
      },
    });
    onClose();
    router.push(`/documents/${id}`);
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <form className={styles.panel} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h2>{editingDocument ? "Edit document" : "New document"}</h2>

        <div className={styles.field}>
          <label>Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label>Department</label>
            <select value={department} onChange={(e) => setDepartment(e.target.value)}>
              {departments.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </div>
          {!editingDocument && (
            <div className={styles.field}>
              <label>Kind</label>
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                {Object.keys(KIND_COLUMNS).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className={styles.actions}>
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
