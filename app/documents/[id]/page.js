"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import LinkPicker from "@/components/LinkPicker";
import LinkList from "@/components/LinkList";
import { IconCheck, IconLink, IconLock, IconPencil, IconPlus, IconTrash, IconXmark } from "@/components/icons";
import {
  useAppState,
  useCurrentPerson,
  isExec,
  allDepartments,
  dropdownField,
  existingValues,
  departmentPillStyle,
  statusPillStyle,
  STATUS_OPTIONS,
  privateDocAudience,
  permissionDescription,
  alwaysEditText,
  PERMISSION_OPTIONS,
  allEntriesById,
  displayEntry,
  sourceDocument,
  isPrivateCell,
  linksTo,
} from "@/lib/state";
import { findChanges } from "@/lib/documentChanges";
import { useSaveDocument } from "@/lib/useSaveDocument";
import { countLinks, loadHiddenLinks } from "@/lib/documents";
import { linkWarning } from "@/lib/useDelete";
import { useWarnBeforeLeaving } from "@/lib/useWarnBeforeLeaving";
import styles from "./page.module.css";

const OTHER = "__other__"; // the "Other…" choice, which is never saved

// A menu of the values already used in the production. "Other…" swaps it for a
// text box, for typing a new one.
function ExistingValueField({ column, documents, value, onChange, onCommit, autoFocus }) {
  const [valueBefore, setValueBefore] = useState(null); // set while typing a new value
  const [wentBack, setWentBack] = useState(false);
  const options = existingValues(documents, dropdownField(column));
  const typing = valueBefore !== null;
  const textBox = useRef(null);

  // Select the old value, so typing replaces it. onFocus wouldn't work, because
  // React doesn't call it for autoFocus.
  useEffect(() => {
    if (typing) textBox.current.select();
  }, [typing]);

  if (typing || options.length === 0) {
    return (
      <div className={styles.otherField}>
        <input
          ref={textBox}
          className={styles.entryInput}
          value={value}
          aria-label={column.label}
          placeholder={typing ? "New value" : undefined}
          autoFocus={typing || autoFocus}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => onCommit?.(value)}
          onKeyDown={(e) => e.key === "Enter" && onCommit?.(value)}
        />
        {typing && (
          <button
            type="button"
            className={styles.iconBtn}
            onMouseDown={(e) => e.preventDefault()} // or the text box would lose focus and commit
            onClick={() => {
              onChange(valueBefore);
              setValueBefore(null);
              setWentBack(true);
            }}
            aria-label="Back to list"
            title="Back to list"
          >
            <IconXmark width={12} height={12} />
          </button>
        )}
      </div>
    );
  }

  const selected = value.trim();
  // The current value needs an option, even if no saved row uses it any more.
  if (selected && !options.includes(selected)) options.unshift(selected);

  return (
    <select
      className={styles.entryInput}
      value={selected}
      aria-label={column.label}
      autoFocus={autoFocus || wentBack}
      onChange={(e) => {
        if (e.target.value === OTHER) {
          setValueBefore(value);
          return;
        }
        onChange(e.target.value);
        onCommit?.(e.target.value);
      }}
    >
      <option value="">—</option>
      <option value={OTHER}>Other…</option>
      <hr />
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}

function EntryField({ column, documents, value, onChange, onCommit, autoFocus }) {
  if (dropdownField(column)) {
    return (
      <ExistingValueField
        column={column}
        documents={documents}
        value={value}
        onChange={onChange}
        onCommit={onCommit}
        autoFocus={autoFocus}
      />
    );
  }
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

// Title, department and access, shown above the table while editing.
function DocumentDetails({ doc, onChange }) {
  const { state } = useAppState();
  const departments = allDepartments(state).filter((d) => d !== "All departments");
  // A document without a department still needs its current value in the menu.
  if (!departments.includes(doc.department)) departments.unshift(doc.department);

  return (
    <div className={styles.details}>
      <label className={`${styles.detailField} ${styles.titleField}`}>
        Title
        <input value={doc.title} onChange={(e) => onChange({ title: e.target.value })} />
      </label>
      <label className={styles.detailField}>
        Department
        <select value={doc.department} onChange={(e) => onChange({ department: e.target.value })}>
          {departments.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </label>
      <label className={styles.detailField}>
        Everyone else can
        <select
          value={doc.publicPermission}
          onChange={(e) => onChange({ publicPermission: e.target.value })}
        >
          {PERMISSION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <p className={styles.accessHint}>{alwaysEditText(doc.department)}</p>
    </div>
  );
}

// A cell's value. Statuses get a colored label.
function CellValue({ column, value }) {
  if (!value) return "—";
  if (column.key !== "status") return value;
  return (
    <span className="pill" style={statusPillStyle(value)}>
      {value}
    </span>
  );
}

// The check and X beside a row or column that's being added.
function AddActions({ what, onAdd, onCancel }) {
  return (
    <div className={styles.addActions}>
      <button
        type="button"
        className={styles.confirmBtn}
        onClick={onAdd}
        aria-label={`Add new ${what}`}
        title={`Add new ${what}`}
      >
        <IconCheck width={12} height={12} />
      </button>
      <button
        type="button"
        className={styles.iconBtn}
        onClick={onCancel}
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
  const { edit } = use(searchParams);
  const router = useRouter();
  const { state } = useAppState();
  const currentPerson = useCurrentPerson();
  const savedDoc = state.documents.find((d) => d.id === id);
  // Edit mode lives in the URL (?edit=1), so the documents list can link to it.
  // The address can be typed by anyone, so check that they can edit too.
  const editMode = edit === "1" && savedDoc?.canEdit;
  // Edits change this copy, and nothing is saved until Save. It's null until
  // the first edit, and Cancel just throws it away.
  const [draftDoc, setDraftDoc] = useState(null);
  const doc = (editMode && draftDoc) || savedDoc;
  const lastNewId = useRef(0); // for giving new rows and columns temporary ids
  const { saveDocument, isSaving, saveError, clearSaveError } = useSaveDocument();

  const [sortKey, setSortKey] = useState(doc?.columns[0]?.key);
  const [sortDir, setSortDir] = useState("asc");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({}); // the row being added
  const [editingCell, setEditingCell] = useState(null); // { entryId, key } | null
  const [cellDraft, setCellDraft] = useState("");
  const [addingColumn, setAddingColumn] = useState(false);
  const [pickingLink, setPickingLink] = useState(false);
  const [checkingRow, setCheckingRow] = useState(false); // looking for links before deleting a row
  const [rowError, setRowError] = useState("");
  const [hiddenLinks, setHiddenLinks] = useState(new Map()); // row id -> how many
  const [showingLinks, setShowingLinks] = useState(null); // the entry whose links are listed

  useEffect(() => {
    let current = true;
    loadHiddenLinks(id)
      .then((counts) => current && setHiddenLinks(counts))
      // The links this person can open still show without these.
      .catch((error) => console.error("Couldn't count private links:", error.message));
    return () => {
      current = false;
    };
  }, [id]);
  const [newColumnLabel, setNewColumnLabel] = useState("");

  const sortedEntries = useMemo(() => {
    if (!doc) return [];

    const entriesById = allEntriesById(state.documents);
    const copy = doc.entries.map((e) => displayEntry(e, entriesById));

    copy.sort((a, b) => {
      const av = (a[sortKey] ?? "").toString();
      const bv = (b[sortKey] ?? "").toString();
      const cmp = av.localeCompare(bv, undefined, { numeric: true }); // 2 before 10
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [doc, sortKey, sortDir, state.documents]);

  // A cell, row or column that's still being typed counts as a change too.
  const cellStarted =
    editMode &&
    editingCell !== null &&
    cellDraft !== (doc.entries.find((e) => e.id === editingCell.entryId)?.[editingCell.key] ?? "");
  const rowStarted =
    editMode && adding && doc.columns.some((c) => (draft[c.key] ?? "") !== blankRow()[c.key]);
  const columnStarted = editMode && addingColumn && newColumnLabel.trim() !== "";
  const hasChanges =
    editMode && (cellStarted || rowStarted || columnStarted || findChanges(savedDoc, doc) !== null);
  useWarnBeforeLeaving(hasChanges);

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
    setDraftDoc(null);
    // A new column gets a different key once it's saved, so don't sort by the old one.
    if (!savedDoc.columns.some((c) => c.key === sortKey)) setSortKey(savedDoc.columns[0]?.key);
    setEditingCell(null);
    setRowError("");
    cancelRow();
    cancelColumn();
    router.replace(`/documents/${savedDoc.id}`, { scroll: false });
  }

  function cancelEditing() {
    if (hasChanges && !window.confirm("Discard your changes?")) return;
    clearSaveError();
    stopEditing();
  }

  async function saveEditing() {
    // Include a cell, row or column that's still being typed.
    let edited = doc;
    if (cellStarted) edited = withCell(edited, editingCell, cellDraft);
    if (rowStarted) edited = withRow(edited, draft);
    if (columnStarted) edited = withColumn(edited, newColumnLabel.trim());
    if (!confirmAccess(edited)) return;

    // Keep these in the draft, so nothing is lost if saving fails.
    setDraftDoc(edited);
    setEditingCell(null);
    cancelRow();
    cancelColumn();
    if (await saveDocument(savedDoc, edited)) stopEditing();
  }

  // Only some people can always edit (see alwaysEditText), so check before
  // someone else locks themselves out.
  function confirmAccess(edited) {
    const accessChanged =
      edited.department !== savedDoc.department ||
      edited.publicPermission !== savedDoc.publicPermission;
    const keepsEditing =
      edited.publicPermission === "edit" ||
      savedDoc.creatorId === currentPerson.id ||
      isExec(currentPerson) ||
      currentPerson.departments.includes(edited.department);
    if (!accessChanged || keepsEditing) return true;
    const loss =
      edited.publicPermission === "none"
        ? "you may not be able to open this document again"
        : "you may only be able to view this document";
    return window.confirm(
      `${alwaysEditText(edited.department)} You're none of these, so ${loss} once you save. Save anyway?`
    );
  }

  // Each of these returns a changed copy of a document.
  function newId() {
    lastNewId.current += 1;
    return `new-${lastNewId.current}`;
  }

  function withCell(document, { entryId, key }, value) {
    const entries = document.entries.map((e) => (e.id === entryId ? { ...e, [key]: value } : e));
    return { ...document, entries };
  }

  function withRow(document, values) {
    return { ...document, entries: [...document.entries, { ...values, id: newId() }] };
  }

  function withColumn(document, label) {
    const columnId = newId();
    const column = { id: columnId, key: `col-${columnId}`, label };
    return { ...document, columns: [...document.columns, column] };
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

  function addRow() {
    setDraftDoc(withRow(doc, draft));
    setAdding(false);
  }

  // The new row has no values of its own, only where to find them.
  function addLink(item) {
    setDraftDoc(withRow(doc, { sourceDocumentId: item.documentId, sourceRowId: item.rowId }));
    setPickingLink(false);
  }

  function cancelRow() {
    setAdding(false);
  }

  function startEditCell(entry, column) {
    setEditingCell({ entryId: entry.id, key: column.key });
    setCellDraft(entry[column.key] ?? "");
  }

  function commitCell(value) {
    if (!editingCell) return;
    setDraftDoc(withCell(doc, editingCell, value));
    setEditingCell(null);
  }

  async function handleDeleteRow(entry) {
    if (checkingRow) return;
    setRowError("");
    let links = 0;
    // Nothing can link to a row that isn't saved yet.
    if (savedDoc.entries.some((e) => e.id === entry.id)) {
      setCheckingRow(true);
      try {
        links = await countLinks(savedDoc.id, entry.id);
      } catch (error) {
        console.error("Couldn't check for links:", error.message);
        setRowError("The row wasn't deleted. Check your connection and try again.");
        return;
      } finally {
        setCheckingRow(false);
      }
    }
    const name = entry[doc.columns[0].key];
    const row = name ? `row "${name}"` : "this row";
    if (window.confirm(`Delete ${row}?${linkWarning(links)}`)) {
      // Start from the newest draft, which may have changed during the check.
      setDraftDoc((draft) => {
        const latest = draft ?? savedDoc;
        return { ...latest, entries: latest.entries.filter((e) => e.id !== entry.id) };
      });
    }
  }

  function addColumn() {
    if (!newColumnLabel.trim()) return;
    setDraftDoc(withColumn(doc, newColumnLabel.trim()));
    cancelColumn();
  }

  function cancelColumn() {
    setNewColumnLabel("");
    setAddingColumn(false);
  }

  // Enter adds the new row or column, and Escape cancels it.
  function handleAddKeys(e, add, cancel) {
    if (e.key === "Escape") cancel();
    if (e.key === "Enter" && e.target.tagName === "INPUT") add();
  }

  const linkCount = (rowId) =>
    linksTo(state.documents, rowId).length + (hiddenLinks.get(rowId) ?? 0);

  // The new column gets its own space in every row while it's being named, so
  // the delete buttons stay to its right.
  const namingColumn = editMode && addingColumn;

  // Where the menus get their values. This document's unsaved edits count too.
  const documents = state.documents.map((d) => (d.id === doc.id ? doc : d));

  return (
    <PageShell page={savedDoc.title}>
      <PageHeader
        title={savedDoc.title}
        subtitle={`${doc.department} · ${doc.entries.length} ${
          doc.entries.length === 1 ? "entry" : "entries"
        } · ${permissionDescription(doc.publicPermission)}`}
        action={
          editMode ? (
            <div className={styles.editActions}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={cancelEditing}
                disabled={isSaving || checkingRow}
              >
                <IconXmark width={14} height={14} /> Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={saveEditing}
                disabled={isSaving || checkingRow}
              >
                <IconCheck width={14} height={14} /> {isSaving ? "Saving…" : "Save"}
              </button>
            </div>
          ) : (
            doc.canEdit && (
              <button type="button" className="btn btn-primary" onClick={startEditing}>
                <IconPencil width={14} height={14} /> Edit
              </button>
            )
          )
        }
      />

      {/* "inert" stops more edits during a save, or a check for links. */}
      <div className={styles.tableCard} inert={isSaving || checkingRow}>
        {editMode && (
          <DocumentDetails doc={doc} onChange={(patch) => setDraftDoc({ ...doc, ...patch })} />
        )}
        {(saveError || rowError) && (
          <p className="error-message" role="alert">
            {saveError || rowError}
          </p>
        )}

        <div className={styles.toolbar}>
          <div className={styles.crumbs}>
            <Link href="/documents">All documents /</Link>
            <span className="pill" style={departmentPillStyle(doc.department)}>
              {doc.department}
            </span>
            {doc.publicPermission === "none" && (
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
            ? "Click a cell to edit it, or a column heading to sort. Use the pluses to add a row or column, or link an item from another document. Nothing is saved until you click Save."
            : "Click a cell or column heading to sort by that column, and again to flip the order. Sorting changes only your view."}
          {sortedEntries.some((e) => e.sourceRowId && !e.sourceHidden) &&
            " Cells with a link icon come from another document. Click one to open it."}
          {doc.entries.some((e) => linkCount(e.id) > 0) &&
            " The number beside a row shows how many links it has. Click it to see them."}
        </p>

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
                      onKeyDown={(e) => handleAddKeys(e, addColumn, cancelColumn)}
                      placeholder="Column name"
                      aria-label="Column name"
                      autoFocus
                    />
                  </th>
                )}
                {editMode && (
                  <th className={`${styles.actionCell} ${styles.addColumnCell}`}>
                    {addingColumn ? (
                      <AddActions what="column" onAdd={addColumn} onCancel={cancelColumn} />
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
                  <td>
                    <div className={styles.rowNumber}>
                      {i + 1}
                      {linkCount(entry.id) > 0 && (
                        <button
                          type="button"
                          className={styles.linkCount}
                          onClick={() => setShowingLinks(entry)}
                          aria-label={`See links to this item (${linkCount(entry.id)})`}
                          title="See links to this item"
                        >
                          <IconLink width={12} height={12} aria-hidden="true" />
                          {linkCount(entry.id)}
                        </button>
                      )}
                    </div>
                  </td>
                  {doc.columns.map((c) => {
                    const isEditing =
                      editMode &&
                      editingCell?.entryId === entry.id && editingCell.key === c.key;
                    if (isEditing) {
                      return (
                        <td key={c.key}>
                          <EntryField
                            column={c}
                            documents={documents}
                            value={cellDraft}
                            onChange={setCellDraft}
                            onCommit={commitCell}
                            autoFocus
                          />
                        </td>
                      );
                    }
                    // A linked value can only be changed in the document it
                    // comes from, so its cell goes there, even while editing.
                    const source = sourceDocument(state.documents, entry, c.key);
                    if (source) {
                      return (
                        <td key={c.key} className={styles.linkedCell}>
                          <Link href={`/documents/${source.id}`} title={`Linked from ${source.title}`}>
                            <IconLink width={13} height={13} aria-hidden="true" />
                            <CellValue column={c} value={entry[c.key]} />
                          </Link>
                        </td>
                      );
                    }
                    if (isPrivateCell(entry, c)) {
                      // Say so once, in the first of these cells.
                      const isFirst = c === doc.columns.find((col) => isPrivateCell(entry, col));
                      return (
                        <td key={c.key} className={styles.privateCell}>
                          {isFirst ? (
                            <span title="Linked from a document you can't open">
                              <IconLock width={12} height={12} aria-hidden="true" /> Private item
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      );
                    }
                    return (
                      <td
                        key={c.key}
                        className={styles.clickableCell}
                        onClick={() => (editMode ? startEditCell(entry, c) : sortBy(c.key))}
                      >
                        <CellValue column={c} value={entry[c.key]} />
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
                        aria-label="Delete row"
                      >
                        <IconTrash width={14} height={14} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {editMode && adding && (
                <tr onKeyDown={(e) => handleAddKeys(e, addRow, cancelRow)}>
                  <td>{sortedEntries.length + 1}</td>
                  {doc.columns.map((c, i) => (
                    <td key={c.key}>
                      <EntryField
                        column={c}
                        documents={documents}
                        value={draft[c.key] ?? ""}
                        onChange={(v) => setDraft((d) => ({ ...d, [c.key]: v }))}
                        autoFocus={i === 0}
                      />
                    </td>
                  ))}
                  {namingColumn && <td />}
                  <td className={styles.actionCell}>
                    <AddActions what="row" onAdd={addRow} onCancel={cancelRow} />
                  </td>
                </tr>
              )}
              {editMode && !adding && (
                <tr>
                  <td colSpan={doc.columns.length + (namingColumn ? 3 : 2)} className={styles.addRowCell}>
                    <div className={styles.addRowActions}>
                      <button
                        type="button"
                        className={styles.addRowBtn}
                        onClick={startAdd}
                        aria-label="Add row"
                        title="Add row"
                      >
                        <IconPlus width={12} height={12} />
                      </button>
                      <button type="button" className={styles.linkBtn} onClick={() => setPickingLink(true)}>
                        <IconLink width={13} height={13} /> Link an item
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showingLinks && (
        <LinkList
          name={showingLinks[doc.columns[0].key] || "this item"}
          links={linksTo(state.documents, showingLinks.id)}
          hiddenCount={hiddenLinks.get(showingLinks.id) ?? 0}
          onClose={() => setShowingLinks(null)}
        />
      )}

      {editMode && pickingLink && (
        <LinkPicker doc={doc} onPick={addLink} onClose={() => setPickingLink(false)} />
      )}
    </PageShell>
  );
}
