"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import { IconCheck, IconLock, IconPencil, IconPlus, IconTrash, IconXmark } from "@/components/icons";
import {
  useAppState,
  allDepartments,
  departmentPillStyle,
  statusPillStyle,
  STATUS_OPTIONS,
  privateDocAudience,
} from "@/lib/state";
import { useAdd } from "@/lib/useAdd";
import { useDelete } from "@/lib/useDelete";
import { useSaveCell } from "@/lib/useSaveCell";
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

// Title, department and privacy, shown above the table while editing.
function DocumentDetails({ doc }) {
  const { state, dispatch } = useAppState();
  const [title, setTitle] = useState(doc.title);
  const departments = allDepartments(state).filter((d) => d !== "All departments");
  // A document without a department still needs its current value in the menu.
  if (!departments.includes(doc.department)) departments.unshift(doc.department);

  function update(patch) {
    dispatch({ type: "UPDATE_DOCUMENT", documentId: doc.id, patch });
  }

  function commitTitle() {
    const newTitle = title.trim() || doc.title; // a blank title goes back to the old one
    setTitle(newTitle);
    if (newTitle !== doc.title) update({ title: newTitle });
  }

  return (
    <div className={styles.details}>
      <label className={`${styles.detailField} ${styles.titleField}`}>
        Title
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => e.key === "Enter" && commitTitle()}
        />
      </label>
      <label className={styles.detailField}>
        Department
        <select value={doc.department} onChange={(e) => update({ department: e.target.value })}>
          {departments.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </label>
      <label className={styles.privacyField}>
        <input
          type="checkbox"
          checked={doc.visibility === "private"}
          onChange={(e) => update({ visibility: e.target.checked ? "private" : "shared" })}
        />
        Private — only visible to {privateDocAudience(doc.department)}
      </label>
    </div>
  );
}

// The check and X beside a row or column that's being added.
function AddActions({ what, onSave, onCancel, saving }) {
  return (
    <div className={styles.addActions}>
      <button
        type="button"
        className={styles.confirmBtn}
        onClick={onSave}
        disabled={saving}
        aria-label={`Save new ${what}`}
        title={`Save new ${what}`}
      >
        <IconCheck width={12} height={12} />
      </button>
      <button
        type="button"
        className={styles.iconBtn}
        onClick={onCancel}
        disabled={saving}
        aria-label={`Cancel new ${what}`}
        title="Cancel"
      >
        <IconXmark width={12} height={12} />
      </button>
    </div>
  );
}

export default function DocumentDetailPage({ params, searchParams }) {
  const { id } = use(params);
  // Edit mode lives in the URL (?edit=1), so the documents list can link to it.
  const editMode = use(searchParams).edit === "1";
  const router = useRouter();
  const { state } = useAppState();
  const doc = state.documents.find((d) => d.id === id);
  const { saveCell, isSaving, saveError } = useSaveCell();
  const { deleteRow, isDeleting, deleteError } = useDelete();
  const { addRow, addColumn, isAdding, addError, clearAddError } = useAdd();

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
      const cmp = av.localeCompare(bv, undefined, { numeric: true }); // 2 before 10
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [doc, sortKey, sortDir]);

  if (!doc) {
    return (
      <PageShell page="Documents">
        <p>This document doesn&rsquo;t exist, or your account can&rsquo;t open it.</p>
        <Link href="/documents" className="btn btn-secondary">
          Back to documents
        </Link>
      </PageShell>
    );
  }

  // Sorts by a column, or flips the direction if it's already sorted by it.
  function sortBy(key) {
    if (key === sortKey) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function startEditing() {
    router.replace(`/documents/${doc.id}?edit=1`, { scroll: false });
  }

  function stopEditing() {
    const blank = blankRow();
    const rowStarted = adding && doc.columns.some((c) => draft[c.key] !== blank[c.key]);
    const columnStarted = addingColumn && newColumnLabel.trim();
    if (
      (rowStarted || columnStarted) &&
      !window.confirm(`Discard the ${rowStarted ? "row" : "column"} you haven't added yet?`)
    ) {
      return;
    }
    cancelRow();
    cancelColumn();
    setEditingCell(null);
    router.replace(`/documents/${doc.id}`, { scroll: false });
  }

  function blankRow() {
    const blank = {};
    for (const col of doc.columns) blank[col.key] = col.key === "status" ? "Draft" : "";
    return blank;
  }

  function startAdd() {
    setDraft(blankRow());
    setAdding(true);
  }

  // If a save fails, the row stays open so nothing typed is lost.
  async function saveRow() {
    if (await addRow(doc, draft)) setAdding(false);
  }

  function cancelRow() {
    setAdding(false);
    clearAddError();
  }

  function startEditCell(entry, column) {
    setEditingCell({ entryId: entry.id, key: column.key });
    setCellDraft(entry[column.key] ?? "");
  }

  function commitCell(value) {
    if (!editingCell) return;
    saveCell(doc.id, editingCell.entryId, editingCell.key, value);
    setEditingCell(null);
  }

  function handleDeleteRow(entry) {
    const name = entry[doc.columns[0].key] || "this entry";
    if (window.confirm(`Delete row "${name}"?`)) {
      deleteRow(doc.id, entry.id, name);
    }
  }

  async function saveColumn() {
    if (!newColumnLabel.trim()) return;
    if (await addColumn(doc, newColumnLabel.trim())) cancelColumn();
  }

  function cancelColumn() {
    setNewColumnLabel("");
    setAddingColumn(false);
    clearAddError();
  }

  // Enter adds the new row or column, and Escape cancels it.
  function handleAddKeys(e, save, cancel) {
    if (isAdding) return; // already saving
    if (e.key === "Escape") cancel();
    if (e.key === "Enter" && e.target.tagName === "INPUT") save();
  }

  // The new column gets its own space in every row while it's being named, so
  // the delete buttons stay to its right.
  const namingColumn = editMode && addingColumn;

  return (
    <PageShell page={doc.title}>
      <PageHeader
        title={doc.title}
        subtitle={`${doc.department} · ${doc.entries.length} ${
          doc.entries.length === 1 ? "entry" : "entries"
        } · ${doc.visibility === "private" ? "Private document" : "Shared document"}`}
        action={
          editMode ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={stopEditing}
              disabled={isAdding}
            >
              <IconCheck width={14} height={14} /> Done
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={startEditing}>
              <IconPencil width={14} height={14} /> Edit
            </button>
          )
        }
      />

      <div className={styles.tableCard}>
        {editMode && <DocumentDetails key={doc.id} doc={doc} />}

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

        <p className={styles.hint}>
          {editMode
            ? "Click a cell to edit it, or a column heading to sort. Use the pluses to add a row or column."
            : "Click a cell or column heading to sort by that column, and again to flip the order. Sorting changes only your view."}
        </p>
        {saveError && (
          <p className="error-message" role="alert">
            {saveError}
          </p>
        )}
        {addError && (
          <p className="error-message" role="alert">
            {addError}
          </p>
        )}
        {deleteError && (
          <p className="error-message" role="alert">
            {deleteError}
          </p>
        )}

        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                {doc.columns.map((c) => (
                  <th key={c.key} onClick={() => sortBy(c.key)}>
                    {c.label}
                  </th>
                ))}
                {namingColumn && (
                  <th className={styles.newColumnCell}>
                    <input
                      value={newColumnLabel}
                      onChange={(e) => setNewColumnLabel(e.target.value)}
                      onKeyDown={(e) => handleAddKeys(e, saveColumn, cancelColumn)}
                      placeholder="Column name"
                      aria-label="Column name"
                      autoFocus
                    />
                  </th>
                )}
                {editMode && (
                  <th className={`${styles.actionCell} ${styles.addColumnCell}`}>
                    {addingColumn ? (
                      <AddActions what="column" onSave={saveColumn} onCancel={cancelColumn} saving={isAdding} />
                    ) : (
                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => setAddingColumn(true)}
                        aria-label="Add column"
                        title="Add column"
                      >
                        <IconPlus width={12} height={12} />
                      </button>
                    )}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {sortedEntries.map((entry, i) => (
                <tr key={entry.id}>
                  <td>{i + 1}</td>
                  {doc.columns.map((c) => {
                    const isEditing =
                      editMode &&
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
                        className={styles.clickableCell}
                        onClick={() => (editMode ? startEditCell(entry, c) : sortBy(c.key))}
                      >
                        {isSaving(entry.id, c.key) ? (
                          "Saving…"
                        ) : c.key === "status" && entry[c.key] ? (
                          <span className="pill" style={statusPillStyle(entry[c.key])}>
                            {entry[c.key]}
                          </span>
                        ) : (
                          entry[c.key] || "—"
                        )}
                      </td>
                    );
                  })}
                  {namingColumn && <td />}
                  {editMode && (
                    <td className={styles.actionCell}>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => handleDeleteRow(entry)}
                        disabled={isDeleting(entry.id)}
                        aria-label="Delete row"
                      >
                        <IconTrash width={14} height={14} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {editMode && adding && (
                <tr onKeyDown={(e) => handleAddKeys(e, saveRow, cancelRow)}>
                  <td>{sortedEntries.length + 1}</td>
                  {doc.columns.map((c, i) => (
                    <td key={c.key}>
                      <EntryField
                        column={c}
                        value={draft[c.key] ?? ""}
                        onChange={(v) => setDraft((d) => ({ ...d, [c.key]: v }))}
                        autoFocus={i === 0}
                      />
                    </td>
                  ))}
                  {namingColumn && <td />}
                  <td className={styles.actionCell}>
                    <AddActions what="row" onSave={saveRow} onCancel={cancelRow} saving={isAdding} />
                  </td>
                </tr>
              )}
              {editMode && !adding && (
                <tr>
                  <td colSpan={doc.columns.length + (namingColumn ? 3 : 2)} className={styles.addRowCell}>
                    <button
                      type="button"
                      className={styles.addRowBtn}
                      onClick={startAdd}
                      aria-label="Add row"
                      title="Add row"
                    >
                      <IconPlus width={12} height={12} />
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </PageShell>
  );
}
