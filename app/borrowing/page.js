"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import DepartmentPill from "@/components/DepartmentPill";
import {
  useAppState,
  documentDepartments,
  borrowingSources,
  getBorrowedEntries,
  statusPillStyle,
  STATUS_OPTIONS,
} from "@/lib/state";
import { useSaveCell } from "@/lib/useSaveCell";
import { useSessionState } from "@/lib/useSessionState";
import styles from "./page.module.css";

const SORT_OPTIONS = [
  { key: "item", label: "Item" },
  { key: "quantity", label: "Quantity" },
  { key: "department", label: "Department" },
  { key: "source", label: "Source" },
  { key: "responsible", label: "Responsible" },
  { key: "returnBy", label: "Return by" },
  { key: "status", label: "Status" },
  { key: "returnedOn", label: "Date returned" },
];
const SORT_KEYS = SORT_OPTIONS.map((o) => o.key);
const STATUS_FILTERS = ["All statuses", ...STATUS_OPTIONS];

// Department and status are each other's secondary sort, so picking one
// groups rows by it while still showing where each item sits on the
// other axis (e.g. sorting by Department keeps each department's rows in
// status order, so it's clear where everything stands in the process).
const PAIRED_SECONDARY = { department: "status", status: "department" };

function compareBy(key, a, b) {
  if (key === "status") {
    return STATUS_OPTIONS.indexOf(a.status) - STATUS_OPTIONS.indexOf(b.status);
  }
  if (key === "quantity") {
    return (Number(a.quantity) || 0) - (Number(b.quantity) || 0);
  }
  const av = (a[key] ?? "").toString();
  const bv = (b[key] ?? "").toString();
  return av.localeCompare(bv);
}

function sortRows(rows, sortKey, sortDir) {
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
  const [department, setDepartment] = useSessionState(
    "borrowing:department",
    "All departments",
    departmentOptions
  );
  const [source, setSource] = useSessionState(
    "borrowing:source",
    "All sources",
    borrowingSources(state)
  );
  const [status, setStatus] = useSessionState("borrowing:status", "All statuses", STATUS_FILTERS);
  const [sortKey, setSortKey] = useSessionState("borrowing:sortKey", "department", SORT_KEYS);
  const [sortDir, setSortDir] = useSessionState("borrowing:sortDir", "asc");
  const [editingId, setEditingId] = useState(null);
  const [draftDate, setDraftDate] = useState("");
  const [editingQtyId, setEditingQtyId] = useState(null);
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
  const isEditing = editingId !== null || editingQtyId !== null;

  function startEdit(row) {
    setEditingId(row.id);
    setDraftDate(row.returnedOn ?? "");
  }

  function commitEdit(row) {
    saveCell(row.documentId, row.id, "returnedOn", draftDate);
    setEditingId(null);
  }

  function startEditQty(row) {
    setEditingQtyId(row.id);
    setDraftQty(row.quantity ?? "");
  }

  function commitEditQty(row) {
    saveCell(row.documentId, row.id, "quantity", draftQty);
    setEditingQtyId(null);
  }

  return (
    <PageShell page="Borrowing tracker">
      <PageHeader title="Borrowing tracker" subtitle="Sources, return dates, and status for borrowed items." />

      <div className={styles.tableCard}>
        <div className={styles.head}>
          <h2>Borrowed items</h2>
          <div className={styles.headActions}>
            <select value={department} onChange={(e) => setDepartment(e.target.value)}>
              {departmentOptions.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              {borrowingSources(state).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUS_FILTERS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select value={sortKey} onChange={(e) => setSortKey(e.target.value)}>
              {SORT_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>
                  Sort by {o.label}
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
            <span className={styles.hint}>Filters work together. Click a row to open its document.</span>
          </div>
        </div>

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
                  <th>Item</th>
                  <th>Quantity</th>
                  <th>Department</th>
                  <th>Source</th>
                  <th>Responsible</th>
                  <th>Return by</th>
                  <th>Status</th>
                  <th>Date returned</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={styles.linkedRow}>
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
                      <DepartmentPill department={r.department} fallback="—" />
                    </td>
                    <td>{r.source}</td>
                    <td>{r.responsible}</td>
                    <td>{r.returnBy || "—"}</td>
                    <td>
                      {r.status ? (
                        <span className="pill" style={statusPillStyle(r.status)}>
                          {r.status}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    {editingId === r.id ? (
                      <td className={styles.aboveLink}>
                        <input
                          type="date"
                          autoFocus
                          value={draftDate}
                          onChange={(e) => setDraftDate(e.target.value)}
                          onBlur={() => commitEdit(r)}
                          onKeyDown={(e) => e.key === "Enter" && commitEdit(r)}
                        />
                      </td>
                    ) : (
                      <td
                        className={r.canEditReturnedOn ? `${styles.aboveLink} ${styles.editableCell}` : undefined}
                        onClick={r.canEditReturnedOn ? () => startEdit(r) : undefined}
                      >
                        {isSaving(r.id, "returnedOn") ? "Saving…" : r.returnedOn || "—"}
                      </td>
                    )}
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
