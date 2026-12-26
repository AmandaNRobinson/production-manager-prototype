"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import { IconLock, IconTrash } from "@/components/icons";
import {
  useAppState,
  useCurrentPerson,
  departmentPillStyle,
  statusPillStyle,
  STATUS_OPTIONS,
  canViewDocument,
  privateDocAudience,
} from "@/lib/state";
import styles from "./page.module.css";

function EntryField({ column, value, onChange, onCommit, autoFocus }) {
  if (column.key === "status") {
    return (
      <select
        className={styles.entryInput}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => {
          onChange(e.target.value);
          onCommit?.(e.target.value);
        }}
      >
        <option value="">—</option>
        {STATUS_OPTIONS.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    );
  }
  if (column.key === "returnBy" || column.key === "returnedOn") {
    return (
      <input
        className={styles.entryInput}
        type="date"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => onCommit?.(value)}
        onKeyDown={(e) => e.key === "Enter" && onCommit?.(value)}
      />
    );
  }
  if (column.key === "quantity") {
    return (
      <input
        className={styles.entryInput}
        type="number"
        min="0"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => onCommit?.(value)}
        onKeyDown={(e) => e.key === "Enter" && onCommit?.(value)}
      />
    );
  }
  return (
    <input
      className={styles.entryInput}
      value={value}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => onCommit?.(value)}
      onKeyDown={(e) => e.key === "Enter" && onCommit?.(value)}
    />
  );
}

export default function DocumentDetailPage({ params }) {
  const { id } = use(params);
  const { state, dispatch } = useAppState();
  const currentPerson = useCurrentPerson();
  const doc = state.documents.find((d) => d.id === id);

  const [sortKey, setSortKey] = useState(doc?.columns[0]?.key);
  const [sortDir, setSortDir] = useState("asc");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({});
  const [editingCell, setEditingCell] = useState(null); // { entryId, key } | null
  const [cellDraft, setCellDraft] = useState("");
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnLabel, setNewColumnLabel] = useState("");

  const sortedEntries = useMemo(() => {
    if (!doc) return [];
    const copy = [...doc.entries];
    copy.sort((a, b) => {
      const av = (a[sortKey] ?? "").toString();
      const bv = (b[sortKey] ?? "").toString();
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });
    return copy;
  }, [doc, sortKey, sortDir]);

  if (!doc) {
    return (
      <PageShell page="Documents">
        <p>Document not found.</p>
        <Link href="/documents" className="btn btn-secondary">
          Back to documents
        </Link>
      </PageShell>
    );
  }

  if (!canViewDocument(currentPerson, doc)) {
    return (
      <PageShell page="Documents">
        <p>
          This document is private to {privateDocAudience(doc.department)}, so your account
          can&rsquo;t open it.
        </p>
        <Link href="/documents" className="btn btn-secondary">
          Back to documents
        </Link>
      </PageShell>
    );
  }

  function startAdd() {
    const blank = {};
    for (const col of doc.columns) blank[col.key] = col.key === "status" ? "Draft" : "";
    setDraft(blank);
    setAdding(true);
  }

  function saveRow() {
    dispatch({
      type: "ADD_ENTRY",
      documentId: doc.id,
      entry: { id: `en-${Date.now()}`, ...draft },
    });
    setAdding(false);
  }

  function startEditCell(entry, column) {
    setEditingCell({ entryId: entry.id, key: column.key });
    setCellDraft(entry[column.key] ?? "");
  }

  function commitCell(value) {
    if (!editingCell) return;
    dispatch({
      type: "UPDATE_ENTRY",
      documentId: doc.id,
      entryId: editingCell.entryId,
      patch: { [editingCell.key]: value },
    });
    setEditingCell(null);
  }

  function deleteRow(entry) {
    if (window.confirm(`Delete row "${entry[doc.columns[0].key] || "this entry"}"?`)) {
      dispatch({ type: "DELETE_ENTRY", documentId: doc.id, entryId: entry.id });
    }
  }

  function saveColumn() {
    if (!newColumnLabel.trim()) return;
    dispatch({
      type: "ADD_COLUMN",
      documentId: doc.id,
      column: { key: `col-${Date.now()}`, label: newColumnLabel.trim() },
    });
    setNewColumnLabel("");
    setAddingColumn(false);
  }

  return (
    <PageShell page={doc.title}>
      <PageHeader
        title={doc.title}
        subtitle={`${doc.department} · ${doc.entries.length} ${
          doc.entries.length === 1 ? "entry" : "entries"
        } · ${doc.visibility === "private" ? "Private document" : "Shared document"}`}
      />

      <div className={styles.tableCard}>
        <div className={styles.toolbar}>
          <div className={styles.crumbs}>
            <Link href="/documents">All documents /</Link>
            <span className="pill" style={departmentPillStyle(doc.department)}>
              {doc.department}
            </span>
            {doc.visibility === "private" && (
              <span
                className={styles.lockIcon}
                title={`Private — only visible to ${privateDocAudience(doc.department)}`}
              >
                <IconLock width={14} height={14} />
              </span>
            )}
          </div>
          <div className={styles.sortControls}>
            <select value={sortKey} onChange={(e) => setSortKey(e.target.value)}>
              {doc.columns.map((c) => (
                <option key={c.key} value={c.key}>
                  Sort by {c.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSortDir(sortDir === "asc" ? "desc" : "asc")}
            >
              {sortDir === "asc" ? "Ascending" : "Descending"}
            </button>
          </div>
        </div>

        <p className={styles.hint}>Click a cell or column heading to edit. Sorting changes only your view.</p>

        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                {doc.columns.map((c) => (
                  <th key={c.key} onClick={() => setSortKey(c.key)}>
                    {c.label}
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {sortedEntries.map((entry, i) => (
                <tr key={entry.id}>
                  <td>{i + 1}</td>
                  {doc.columns.map((c) => {
                    const isEditing =
                      editingCell?.entryId === entry.id && editingCell.key === c.key;
                    if (isEditing) {
                      return (
                        <td key={c.key}>
                          <EntryField
                            column={c}
                            value={cellDraft}
                            onChange={setCellDraft}
                            onCommit={commitCell}
                            autoFocus
                          />
                        </td>
                      );
                    }
                    return (
                      <td
                        key={c.key}
                        className={styles.editableCell}
                        onClick={() => startEditCell(entry, c)}
                      >
                        {c.key === "status" && entry[c.key] ? (
                          <span className="pill" style={statusPillStyle(entry[c.key])}>
                            {entry[c.key]}
                          </span>
                        ) : (
                          entry[c.key] || "—"
                        )}
                      </td>
                    );
                  })}
                  <td className={styles.rowDelete}>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => deleteRow(entry)}
                      aria-label="Delete row"
                    >
                      <IconTrash width={14} height={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {adding && (
                <tr>
                  <td>{sortedEntries.length + 1}</td>
                  {doc.columns.map((c) => (
                    <td key={c.key}>
                      <EntryField
                        column={c}
                        value={draft[c.key] ?? ""}
                        onChange={(v) => setDraft((d) => ({ ...d, [c.key]: v }))}
                      />
                    </td>
                  ))}
                  <td />
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.bottomActions}>
          {adding ? (
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-primary" onClick={saveRow}>
                Save row
              </button>
              <button className="btn btn-secondary" onClick={() => setAdding(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button className="btn btn-secondary" onClick={startAdd}>
              + Add row
            </button>
          )}

          {addingColumn ? (
            <div style={{ display: "flex", gap: 10 }}>
              <input
                value={newColumnLabel}
                onChange={(e) => setNewColumnLabel(e.target.value)}
                placeholder="Column name"
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && saveColumn()}
              />
              <button className="btn btn-primary" onClick={saveColumn}>
                Add column
              </button>
              <button className="btn btn-secondary" onClick={() => setAddingColumn(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button className="btn btn-secondary" onClick={() => setAddingColumn(true)}>
              + Add column
            </button>
          )}
        </div>
      </div>
    </PageShell>
  );
}
