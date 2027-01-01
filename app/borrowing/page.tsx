"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import Select from "@/components/Select";
import SortableHeading, { ResetSortHeading } from "@/components/SortableHeading";
import DepartmentPill from "@/components/DepartmentPill";
import type { BorrowedEntry } from "@/lib/state";
import {
  useAppState,
  documentDepartments,
  borrowingSources,
  getBorrowedEntries,
  statusPillStyle,
  STATUS_OPTIONS,
} from "@/lib/state";
import { useSaveCell } from "@/lib/useSaveCell";
import { usePreference } from "@/lib/usePreference";
import type { SortDirection } from "@/lib/types";
import styles from "./page.module.css";

type SortKey =
  | "item"
  | "quantity"
  | "department"
  | "source"
  | "responsible"
  | "returnBy"
  | "status"
  | "returnedOn";
type DateKey = "returnBy" | "returnedOn";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "item", label: "Item" },
  { key: "quantity", label: "Quantity" },
  { key: "department", label: "Department" },
  { key: "source", label: "Source" },
  { key: "responsible", label: "Responsible" },
  { key: "returnBy", label: "Return by" },
  { key: "status", label: "Status" },
  { key: "returnedOn", label: "Date returned" },
];
const SORT_KEYS = COLUMNS.map((c) => c.key);
const STATUS_FILTERS = ["All statuses", ...STATUS_OPTIONS];

// Department and status are each other's secondary sort, so picking one
// groups rows by it while still showing where each item sits on the
// other axis (e.g. sorting by Department keeps each department's rows in
// status order, so it's clear where everything stands in the process).
const PAIRED_SECONDARY: Partial<Record<SortKey, SortKey>> = { department: "status", status: "department" };

function compareBy(key: SortKey, a: BorrowedEntry, b: BorrowedEntry) {
  if (key === "status") {
    return STATUS_OPTIONS.indexOf(a.status ?? "") - STATUS_OPTIONS.indexOf(b.status ?? "");
  }
  if (key === "quantity") {
    return (Number(a.quantity) || 0) - (Number(b.quantity) || 0);
  }
  const av = (a[key] ?? "").toString();
  const bv = (b[key] ?? "").toString();
  return av.localeCompare(bv);
}

function sortRows(rows: BorrowedEntry[], sortKey: SortKey, sortDir: SortDirection) {
  const secondaryKey = PAIRED_SECONDARY[sortKey];
  const sorted = [...rows].sort((a, b) => {
    let cmp = compareBy(sortKey, a, b);
    if (cmp === 0 && secondaryKey) cmp = compareBy(secondaryKey, a, b);
    return cmp;
  });
  return sortDir === "asc" ? sorted : sorted.reverse();
}

export default function BorrowingPage() {
  const { state } = useAppState();
  const { saveCell, isSaving, saveError } = useSaveCell();
  const departmentOptions = ["All departments", ...documentDepartments(state)];
  const [department, setDepartment] = usePreference(
    "borrowing:department",
    "All departments",
    departmentOptions
  );
  const [source, setSource] = usePreference(
    "borrowing:source",
    "All sources",
    borrowingSources(state)
  );
  const [status, setStatus] = usePreference("borrowing:status", "All statuses", STATUS_FILTERS);
  const [sortKey, setSortKey] = usePreference<SortKey>(
    "borrowing:sortKey",
    "department",
    SORT_KEYS
  );
  const [sortDir, setSortDir] = usePreference<SortDirection>("borrowing:sortDir", "asc", [
    "asc",
    "desc",
  ]);
  const [editingDate, setEditingDate] = useState<{ rowId: string; key: DateKey } | null>(null);
  const [draftDate, setDraftDate] = useState("");
  const [editingQtyId, setEditingQtyId] = useState<string | null>(null);
  const [draftQty, setDraftQty] = useState("");

  const rows = useMemo(
    () =>
      sortRows(
        getBorrowedEntries(state, { department, source, status }),
        sortKey,
        sortDir
      ),
    [state, department, source, status, sortKey, sortDir]
  );

  // Row links are off while a cell is being edited, so clicking away finishes
  // the edit without leaving the page.
  const isEditing = editingDate !== null || editingQtyId !== null;

  // Sorts by a column, or flips the direction if it's already sorted by it.
  function sortBy(key: SortKey) {
    setSortDir(key === sortKey && sortDir === "asc" ? "desc" : "asc");
    setSortKey(key);
  }

  // Back to how the page first opens: by department.
  function resetSort() {
    setSortKey(undefined);
    setSortDir(undefined);
  }

  // `key` is the date column: "returnBy" or "returnedOn".
  function startEdit(row: BorrowedEntry, key: DateKey) {
    setEditingDate({ rowId: row.id, key });
    setDraftDate(row[key] ?? "");
  }

  function commitEdit(row: BorrowedEntry, key: DateKey) {
    saveCell(row.documentId, row.id, key, draftDate);
    setEditingDate(null);
  }

  function startEditQty(row: BorrowedEntry) {
    setEditingQtyId(row.id);
    setDraftQty(row.quantity ?? "");
  }

  function commitEditQty(row: BorrowedEntry) {
    saveCell(row.documentId, row.id, "quantity", draftQty);
    setEditingQtyId(null);
  }

  function renderDateCell(row: BorrowedEntry, key: DateKey, canEdit: boolean) {
    if (editingDate?.rowId === row.id && editingDate.key === key) {
      return (
        <td className={styles.aboveLink}>
          <input
            type="date"
            autoFocus
            value={draftDate}
            onChange={(e) => setDraftDate(e.target.value)}
            onBlur={() => commitEdit(row, key)}
            onKeyDown={(e) => e.key === "Enter" && commitEdit(row, key)}
          />
        </td>
      );
    }
    return (
      <td
        className={canEdit ? `${styles.aboveLink} ${styles.editableCell}` : undefined}
        onClick={canEdit ? () => startEdit(row, key) : undefined}
      >
        {isSaving(row.id, key) ? "Saving…" : row[key] || "—"}
      </td>
    );
  }

  return (
    <PageShell page="Borrowing tracker">
      <PageHeader title="Borrowing tracker" subtitle="Sources, return dates, and status for borrowed items." />

      <div className={styles.tableCard}>
        <div className={styles.head}>
          <h2>Borrowed items</h2>
          <div className={styles.filters}>
            <Select
              label="Filter by department"
              small
              value={department}
              options={departmentOptions}
              onChange={setDepartment}
            />
            <Select
              label="Filter by source"
              small
              value={source}
              options={borrowingSources(state)}
              onChange={setSource}
            />
            <Select
              label="Filter by status"
              small
              value={status}
              options={STATUS_FILTERS}
              onChange={setStatus}
            />
          </div>
        </div>
        <p className={styles.hint}>
          Filters work together. Click a column heading to sort by it, and again to flip the order.
          Click # to reset the sorting. Click a row to open its document.
        </p>

        {saveError && (
          <p className="error-message" role="alert">
            {saveError}
          </p>
        )}

        {rows.length === 0 ? (
          <div className={styles.empty}>No borrowed items match these filters.</div>
        ) : (
          <div className={styles.tableScroll}>
            <table className={`${styles.table} ${isEditing ? styles.editing : ""}`}>
              <thead>
                <tr>
                  <ResetSortHeading onReset={resetSort} />
                  {COLUMNS.map((c) => (
                    <SortableHeading
                      key={c.key}
                      label={c.label}
                      sorted={c.key === sortKey ? sortDir : null}
                      onSort={() => sortBy(c.key)}
                    />
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.id} className={styles.linkedRow}>
                    <td>{i + 1}</td>
                    <td>
                      {/* This link covers the whole row, except cells that can be edited. */}
                      <Link
                        href={`/documents/${r.documentId}`}
                        className={styles.rowLink}
                        title={`Open ${r.documentTitle}`}
                      >
                        {r.item || "—"}
                      </Link>
                    </td>
                    {editingQtyId === r.id ? (
                      <td className={styles.aboveLink}>
                        <input
                          type="number"
                          min="0"
                          autoFocus
                          value={draftQty}
                          onChange={(e) => setDraftQty(e.target.value)}
                          onBlur={() => commitEditQty(r)}
                          onKeyDown={(e) => e.key === "Enter" && commitEditQty(r)}
                        />
                      </td>
                    ) : (
                      <td
                        className={r.canEditQuantity ? `${styles.aboveLink} ${styles.editableCell}` : undefined}
                        onClick={r.canEditQuantity ? () => startEditQty(r) : undefined}
                      >
                        {isSaving(r.id, "quantity") ? "Saving…" : r.quantity || "—"}
                      </td>
                    )}
                    <td>
                      <DepartmentPill department={r.department} />
                    </td>
                    <td>{r.source}</td>
                    <td>{r.responsible}</td>
                    {renderDateCell(r, "returnBy", r.canEditReturnBy)}
                    <td>
                      {r.status ? (
                        <span className="pill" style={statusPillStyle(r.status)}>
                          {r.status}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    {renderDateCell(r, "returnedOn", r.canEditReturnedOn)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageShell>
  );
}
