"use client";

import { useMemo, useState } from "react";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import {
  useAppState,
  allDepartments,
  borrowingSources,
  getBorrowedEntries,
  departmentPillStyle,
  statusPillStyle,
} from "@/lib/state";
import styles from "./page.module.css";

function BorrowedTable({ rows, emptyText }) {
  if (rows.length === 0) {
    return <div className={styles.empty}>{emptyText}</div>;
  }
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th>Item</th>
          <th>Department</th>
          <th>Source</th>
          <th>Responsible</th>
          <th>Return by</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td>{r.item}</td>
            <td>
              <span className="pill" style={departmentPillStyle(r.department)}>
                {r.department}
              </span>
            </td>
            <td>{r.source}</td>
            <td>{r.responsible}</td>
            <td>{r.returnBy || "—"}</td>
            <td>
              <span className="pill" style={statusPillStyle(r.status)}>
                {r.status}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function BorrowingPage() {
  const { state } = useAppState();
  const [department, setDepartment] = useState("All departments");
  const [source, setSource] = useState("All sources");

  const rows = useMemo(
    () => getBorrowedEntries(state, { department, source }),
    [state, department, source]
  );

  const activeRows = useMemo(() => rows.filter((r) => r.status !== "Returned"), [rows]);
  const returnedRows = useMemo(() => rows.filter((r) => r.status === "Returned"), [rows]);

  return (
    <PageShell page="Borrowing tracker">
      <PageHeader title="Borrowing tracker" subtitle="Every borrowed piece, and where it needs to go back." />

      <div className={styles.tableCard}>
        <div className={styles.head}>
          <h2>Borrowed items</h2>
          <div className={styles.headActions}>
            <select value={department} onChange={(e) => setDepartment(e.target.value)}>
              {allDepartments(state).map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              {borrowingSources(state).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <span className={styles.hint}>Filters work together</span>
          </div>
        </div>

        <BorrowedTable rows={activeRows} emptyText="No borrowed items match these filters." />
      </div>

      <div className={styles.sectionGap} />

      <div className={styles.tableCard}>
        <div className={styles.head}>
          <h2>Returned</h2>
          <span className="pill" style={{ background: "var(--surface)" }}>
            {returnedRows.length} items
          </span>
        </div>

        <BorrowedTable rows={returnedRows} emptyText="Nothing returned yet." />
      </div>
    </PageShell>
  );
}
