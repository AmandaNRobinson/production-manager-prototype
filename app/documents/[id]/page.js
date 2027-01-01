"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import DepartmentPill from "@/components/DepartmentPill";
import LinkPicker from "@/components/LinkPicker";
import LinkList from "@/components/LinkList";
import ColumnSettings from "@/components/ColumnSettings";
import Select from "@/components/Select";
import { TypeSelect } from "@/components/ColumnTypeFields";
import {
  IconArrowUp,
  IconCheck,
  IconLink,
  IconLock,
  IconPencil,
  IconPlus,
  IconTrash,
  IconXmark,
} from "@/components/icons";
import {
  useAppState,
  useCurrentPerson,
  isExec,
  documentDepartments,
  statusPillStyle,
  privateDocAudience,
  permissionDescription,
  alwaysEditText,
  PERMISSION_OPTIONS,
  allEntriesById,
  displayEntry,
  sourceDocument,
  isPrivateCell,
  linksTo,
  activePeople,
  personName,
  timeAgo,
} from "@/lib/state";
import {
  areOptionsLocked,
  CHECKED,
  compareValues,
  fitsType,
  IN_PROGRESS,
  isCheckbox,
  nextCheckboxValue,
  withOption,
} from "@/lib/columnTypes";
import { findChanges } from "@/lib/documentChanges";
import { useSaveCell } from "@/lib/useSaveCell";
import { useSaveDocument } from "@/lib/useSaveDocument";
import { countLinks, loadHiddenLinks } from "@/lib/documents";
import { linkWarning, useDelete } from "@/lib/useDelete";
import { useWarnBeforeLeaving } from "@/lib/useWarnBeforeLeaving";
import { usePreference } from "@/lib/usePreference";
import styles from "./page.module.css";

const OTHER = "__other__"; // the "Other…" choice, which is never saved

// A menu of the column's options. "Other…" swaps it for a text box, for typing
// a new one.
function DropdownField({ column, value, onChange, onCommit, autoFocus }) {
  const [valueBefore, setValueBefore] = useState(null); // set while typing a new value
  const [wentBack, setWentBack] = useState(false);
  const typing = valueBefore !== null;
  const textBox = useRef(null);

  // Select the old value, so typing replaces it. onFocus wouldn't work, because
  // React doesn't call it for autoFocus.
  useEffect(() => {
    if (typing) textBox.current.select();
  }, [typing]);

  if (typing || column.options.length === 0) {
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
  const locked = areOptionsLocked(column);
  // The current value needs an option, even if it was removed from the column.
  const options =
    selected && !column.options.includes(selected) ? [selected, ...column.options] : column.options;

  return (
    <Select
      className={styles.entryInput}
      label={column.label}
      value={selected}
      options={[
        { value: "", label: "—" },
        ...(locked ? [] : [{ value: OTHER, label: "Other…", dividerAfter: true }]),
        ...options,
      ]}
      autoFocus={autoFocus || wentBack}
      onChange={(choice) => {
        if (choice === OTHER) {
          setValueBefore(value);
          return;
        }
        onChange(choice);
        onCommit?.(choice);
      }}
    />
  );
}

// A menu of the people in the production. It keeps the name, not an id, like
// the text these columns may already have.
function PersonField({ column, people, value, onChange, onCommit, autoFocus }) {
  const names = value && !people.includes(value) ? [value, ...people] : people;
  return (
    <Select
      className={styles.entryInput}
      label={column.label}
      value={value}
      options={[{ value: "", label: "—" }, ...names]}
      autoFocus={autoFocus}
      onChange={(name) => {
        onChange(name);
        onCommit?.(name);
      }}
    />
  );
}

// Each click moves to the next step. An old value that isn't one of the steps
// is shown beside the box until then.
function CheckboxField({ column, value, onChange, autoFocus, isSaving }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={value === CHECKED ? true : value === IN_PROGRESS ? "mixed" : false}
      aria-label={value ? `${column.label}: ${value}` : column.label}
      aria-busy={isSaving}
      className={styles.checkboxBtn}
      autoFocus={autoFocus}
      onClick={() => !isSaving && onChange(nextCheckboxValue(column, value))}
    >
      <CheckboxMark column={column} value={value} />
    </button>
  );
}

// The box itself, without any behavior.
function CheckboxMark({ column, value }) {
  const fits = fitsType(value, column, []);
  return (
    <span className={styles.checkboxValue}>
      <span
        className={`${styles.checkbox} ${value === CHECKED ? styles.checked : ""} ${
          fits && value === IN_PROGRESS ? styles.inProgress : ""
        }`}
        aria-hidden="true"
      >
        {value === CHECKED && <IconCheck width={11} height={11} />}
      </span>
      {(column.type === "checkbox_progress" || !fits) && value}
    </span>
  );
}

const INPUT_TYPES = { number: "number", date: "date" };

// The right kind of field for a column's type. `onCommit` is called when
// someone finishes with it.
function EntryField({ column, people, value, onChange, onCommit, autoFocus }) {
  const props = { column, value, onChange, onCommit, autoFocus };
  if (column.type === "dropdown") return <DropdownField {...props} />;
  if (column.type === "person") return <PersonField {...props} people={people} />;
  if (isCheckbox(column.type)) return <CheckboxField {...props} />;

  const fieldProps = {
    className: styles.entryInput,
    value,
    "aria-label": column.label,
    autoFocus,
    onChange: (e) => onChange(e.target.value),
    onBlur: () => onCommit?.(value),
  };
  if (column.type === "long_text") return <textarea {...fieldProps} rows={3} />;

  return (
    <input
      {...fieldProps}
      type={INPUT_TYPES[column.type] ?? "text"}
      min={column.key === "quantity" ? "0" : undefined}
      step={column.type === "number" ? "any" : undefined}
      // Number boxes can't show an old value that isn't a number.
      placeholder={column.type === "number" && value ? value : undefined}
      onKeyDown={(e) => e.key === "Enter" && onCommit?.(value)}
    />
  );
}

// Title, department and access, shown above the table while editing.
function DocumentDetails({ doc, onChange }) {
  const { state } = useAppState();
  const departments = documentDepartments(state);

  return (
    <div className={styles.details}>
      <label className={`${styles.detailField} ${styles.titleField}`}>
        Title
        <input value={doc.title} onChange={(e) => onChange({ title: e.target.value })} />
      </label>
      <label className={styles.detailField}>
        Department
        <Select
          label="Department"
          value={doc.department}
          options={departments}
          onChange={(department) => onChange({ department })}
        />
      </label>
      <label className={styles.detailField}>
        Everyone else can
        <Select
          label="Everyone else can"
          value={doc.publicPermission}
          options={PERMISSION_OPTIONS}
          onChange={(publicPermission) => onChange({ publicPermission })}
        />
      </label>
      <p className={styles.accessHint}>{alwaysEditText(doc.department)}</p>
    </div>
  );
}

// A cell's value. Statuses get a colored label.
function CellValue({ column, value }) {
  if (isCheckbox(column.type)) {
    return (
      <>
        <CheckboxMark column={column} value={value ?? ""} />
        <span className={styles.srOnly}>{!value ? "Not done" : column.type === "checkbox" && value === CHECKED && value}</span>
      </>
    );
  }
  if (!value) return "—";
  if (column.type === "long_text") return <span className={styles.longText}>{value}</span>;
  if (column.key !== "status") return value;
  return (
    <span className="pill" style={statusPillStyle(value)}>
      {value}
    </span>
  );
}

// A column's title, with an arrow for sorting. Clicking the rest of the heading
// opens the column's settings while editing, and sorts otherwise. `sorted` is
// "asc", "desc" or null.
function ColumnHeading({ column, sorted, onSort, onOpenSettings }) {
  const next = sorted === "asc" ? "descending" : "ascending";
  return (
    <th
      className={styles.heading}
      aria-sort={sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined}
      onClick={onOpenSettings ?? onSort}
    >
      <div className={styles.headingContent}>
        {/* Its clicks are handled by the heading. It's a button for the keyboard. */}
        <button
          type="button"
          className={styles.headingTitle}
          title={onOpenSettings ? "Change column type" : undefined}
        >
          {column.label}
        </button>
        <button
          type="button"
          className={`${styles.sortBtn} ${sorted ? styles.sorted : ""} ${
            sorted === "desc" ? styles.descending : ""
          }`}
          onClick={(e) => {
            e.stopPropagation(); // or the heading would handle it too
            onSort();
          }}
          aria-label={`Sort by ${column.label}, ${next}`}
          title={`Sort ${next}`}
        >
          <IconArrowUp width={11} height={11} aria-hidden="true" />
        </button>
      </div>
    </th>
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
  // Checkboxes work outside edit mode too, where each click saves right away.
  const {
    saveCell,
    isSaving: isSavingCell,
    isSavingAny: isSavingCells,
    saveError: cellError,
  } = useSaveCell();
  const { deleteDocument, deleteError } = useDelete();
  const [deleting, setDeleting] = useState(false); // stays true until the list opens

  // The column and direction are one choice, such as "desc:status", so if the
  // column is deleted, neither is used.
  const [sort, setSort] = usePreference(
    `document:${id}:sort`,
    `asc:${doc?.columns[0]?.key ?? ""}`,
    doc?.columns.flatMap((c) => [`asc:${c.key}`, `desc:${c.key}`])
  );
  const sortDir = sort.startsWith("desc:") ? "desc" : "asc";
  const sortKey = sort.slice(sort.indexOf(":") + 1);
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
  const [newColumnType, setNewColumnType] = useState("text");
  const [settingsKey, setSettingsKey] = useState(null); // the column whose settings are open

  const sortedEntries = useMemo(() => {
    if (!doc) return [];

    const entriesById = allEntriesById(state.documents);
    const copy = doc.entries.map((e) => displayEntry(e, entriesById));

    const sortColumn = doc.columns.find((c) => c.key === sortKey);
    copy.sort((a, b) => {
      const cmp = compareValues(sortColumn, a[sortKey] ?? "", b[sortKey] ?? "");
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [doc, sortKey, sortDir, state.documents]);

  // Once the document is deleted, go to the list. "replace" keeps the Back button
  // from returning here. An effect only runs while this page is open, so it won't
  // move someone who has already gone somewhere else.
  const wasDeleted = deleting && !savedDoc;
  useEffect(() => {
    if (wasDeleted) router.replace("/documents");
  }, [wasDeleted, router]);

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

  if (wasDeleted) {
    return (
      <PageShell page="Documents">
        <p>Deleting…</p>
      </PageShell>
    );
  }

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
    const flips = key === sortKey && sortDir === "asc";
    setSort(`${flips ? "desc" : "asc"}:${key}`);
  }

  // Back to how the document first opens: by its first column.
  function resetSort() {
    setSort(undefined);
  }

  async function handleDelete() {
    setDeleting(true);
    if (!(await deleteDocument(savedDoc.id, savedDoc.title))) setDeleting(false); // it asks first
  }

  function startEditing() {
    router.replace(`/documents/${doc.id}?edit=1`, { scroll: false });
  }

  function stopEditing() {
    setDraftDoc(null);
    // A new column gets a different key once it's saved, so don't sort by the old one.
    if (!savedDoc.columns.some((c) => c.key === sortKey)) resetSort();
    setEditingCell(null);
    setSettingsKey(null);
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
    if (columnStarted) edited = withColumn(edited, newColumnLabel.trim(), newColumnType);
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
    // Unchanged, so don't bring back an option that was removed.
    const before = document.entries.find((e) => e.id === entryId)?.[key] ?? "";
    if (value === before) return document;
    const entries = document.entries.map((e) => (e.id === entryId ? { ...e, [key]: value } : e));
    return withNewOptions({ ...document, entries }, { [key]: value });
  }

  function withRow(document, values) {
    const entries = [...document.entries, { ...values, id: newId() }];
    return withNewOptions({ ...document, entries }, values);
  }

  // Values typed with "Other…" join their column's options.
  function withNewOptions(document, values) {
    const columns = document.columns.map((c) => {
      if (c.type !== "dropdown" || areOptionsLocked(c)) return c;
      const options = withOption(c.options, values[c.key] ?? "");
      return options === c.options ? c : { ...c, options };
    });
    return { ...document, columns };
  }

  function withColumn(document, label, type) {
    const columnId = newId();
    const column = { id: columnId, key: `col-${columnId}`, label, type, options: [] };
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

  // Outside edit mode, clicking a cell opens edit mode too.
  function startEditCell(entry, column) {
    if (!editMode) {
      if (isSavingCells) return; // the same as the Edit button
      if (window.getSelection().toString()) return; // they're selecting text to copy
      startEditing();
    }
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
    const edited = withColumn(doc, newColumnLabel.trim(), newColumnType);
    setDraftDoc(edited);
    // These have more to choose: the options, or the checkbox style.
    if (newColumnType === "dropdown" || newColumnType === "checkbox") {
      setSettingsKey(edited.columns.at(-1).key);
    }
    cancelColumn();
  }

  function cancelColumn() {
    setNewColumnLabel("");
    setNewColumnType("text");
    setAddingColumn(false);
  }

  function changeColumn(key, details) {
    const columns = doc.columns.map((c) => (c.key === key ? { ...c, ...details } : c));
    setDraftDoc({ ...doc, columns });
    setSettingsKey(null);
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

  const names = (people) => [...new Set(people.map((p) => p.name))];
  const people = names(activePeople(state)); // for the person menus
  const errorMessage = editMode ? saveError || rowError : deleteError || cellError;
  const settingsColumn = editMode && doc.columns.find((c) => c.key === settingsKey);

  return (
    <PageShell page={savedDoc.title} parent={{ href: "/documents", label: "Documents" }}>
      <PageHeader
        title={savedDoc.title}
        subtitle={
          <span className={styles.meta}>
            {doc.department} · {doc.entries.length} {doc.entries.length === 1 ? "entry" : "entries"}{" "}
            · {permissionDescription(doc.publicPermission)}
            <br />
            Created by {personName(state, doc.creatorId)} · Edited {timeAgo(savedDoc.lastEdited)}
          </span>
        }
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
              <div className={styles.editActions}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleDelete}
                  disabled={deleting || isSavingCells}
                >
                  <IconTrash width={14} height={14} /> {deleting ? "Deleting…" : "Delete"}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={startEditing}
                  disabled={deleting || isSavingCells} // or the draft could start with an old value
                >
                  <IconPencil width={14} height={14} /> Edit
                </button>
              </div>
            )
          )
        }
      />

      {/* "inert" stops more edits during a save, a delete, or a check for links. */}
      <div className={styles.tableCard} inert={isSaving || checkingRow || deleting}>
        {editMode && (
          <DocumentDetails doc={doc} onChange={(patch) => setDraftDoc({ ...doc, ...patch })} />
        )}
        {errorMessage && (
          <p className="error-message" role="alert">
            {errorMessage}
          </p>
        )}

        <div className={styles.toolbar}>
          <div className={styles.crumbs}>
            <Link href="/documents">All documents /</Link>
            <DepartmentPill department={doc.department} />
            {doc.publicPermission === "none" && (
              <span
                className={styles.lockIcon}
                title={`Private — only visible to ${privateDocAudience(doc.department)}`}
              >
                <IconLock width={14} height={14} />
              </span>
            )}
          </div>
        </div>

        <p className={styles.hint}>
          {editMode
            ? "Click a cell to edit it, a column heading to change its type, or the arrow beside it to sort. Click # to reset the sorting. Use the pluses to add a row or column, or link an item from another document. Nothing is saved until you click Save."
            : `${doc.canEdit ? "Click a cell to edit it. " : ""}Click a column heading to sort by it, and again to flip the order. Click # to reset the sorting. Sorting changes only your view.`}
          {!editMode &&
            doc.canEdit &&
            doc.columns.some((c) => isCheckbox(c.type)) &&
            " Checkboxes save as soon as you click them."}
          {sortedEntries.some((e) => e.sourceRowId && !e.sourceHidden) &&
            " Rows with a link icon have an item from another document. Click the item to open it."}
          {doc.entries.some((e) => linkCount(e.id) > 0) &&
            " The number beside a row shows how many links it has. Click it to see them."}
        </p>

        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.heading} onClick={resetSort}>
                  {/* Its clicks are handled by the heading, like a column's title. */}
                  <button
                    type="button"
                    className={styles.headingTitle}
                    aria-label="Reset sorting"
                    title="Reset sorting"
                  >
                    #
                  </button>
                </th>
                {doc.columns.map((c) => (
                  <ColumnHeading
                    key={c.key}
                    column={c}
                    sorted={c.key === sortKey ? sortDir : null}
                    onSort={() => sortBy(c.key)}
                    onOpenSettings={editMode ? () => setSettingsKey(c.key) : undefined}
                  />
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
                    <TypeSelect
                      className={styles.newColumnType}
                      column={{ type: newColumnType, options: [], label: newColumnLabel }}
                      onChange={({ type }) => setNewColumnType(type)}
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
                            people={people}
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
                      // The row's linked cells look like one link. The first has
                      // the icon, and is the only one the Tab key stops at.
                      const isFirst =
                        c === doc.columns.find((col) => sourceDocument(state.documents, entry, col.key));
                      return (
                        <td
                          key={c.key}
                          className={`${styles.linkedCell} ${isFirst ? styles.linkedName : ""}`}
                        >
                          <Link
                            href={`/documents/${source.id}`}
                            title={`Linked from ${source.title}`}
                            tabIndex={isFirst ? undefined : -1}
                          >
                            {isFirst && <IconLink width={13} height={13} aria-hidden="true" />}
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
                    if (doc.canEdit && isCheckbox(c.type)) {
                      return (
                        <td key={c.key}>
                          <CheckboxField
                            column={c}
                            value={entry[c.key] ?? ""}
                            isSaving={!editMode && isSavingCell(entry.id, c.key)}
                            onChange={(value) =>
                              editMode
                                ? setDraftDoc(withCell(doc, { entryId: entry.id, key: c.key }, value))
                                : saveCell(doc.id, entry.id, c.key, value)
                            }
                          />
                        </td>
                      );
                    }
                    return (
                      <td
                        key={c.key}
                        className={`${styles.cell} ${doc.canEdit ? styles.clickableCell : ""}`}
                        onClick={doc.canEdit ? () => startEditCell(entry, c) : undefined}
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
                        people={people}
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

      {settingsColumn && (
        <ColumnSettings
          key={settingsColumn.key}
          column={settingsColumn}
          values={doc.entries.map((e) => e[settingsColumn.key] ?? "").filter(Boolean)}
          people={names(state.people)}
          onDone={(details) => changeColumn(settingsColumn.key, details)}
          onClose={() => setSettingsKey(null)}
        />
      )}

      {editMode && pickingLink && (
        <LinkPicker doc={doc} onPick={addLink} onClose={() => setPickingLink(false)} />
      )}
    </PageShell>
  );
}
