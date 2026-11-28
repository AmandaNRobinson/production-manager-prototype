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

export default function BorrowingPage() {
  const { state } = useAppState();
  const [department, setDepartment] = useState("All departments");
  const [source, setSource] = useState("All sources");

  const rows = useMemo(
    () => getBorrowedEntries(state, { department, source }),
    [state, department, source]
  );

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

        {rows.length === 0 ? (
          <div className={styles.empty}>No borrowed items match these filters.</div>
        ) : (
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
                <tr key={r.id} className={r.status === "Returned" ? styles.rowReturned : ""}>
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
        )}
      </div>
    </PageShell>
  );
}
