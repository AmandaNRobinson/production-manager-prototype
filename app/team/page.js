"use client";

import { useState } from "react";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import TodoForm from "@/components/TodoForm";
import { activePeople, CAN_CHANGE_SCHEDULE, useAppState } from "@/lib/state";
import styles from "./page.module.css";

export default function TeamPage() {
  const { state } = useAppState();
  const [requestFor, setRequestFor] = useState(null);

  return (
    <PageShell page="Team & roles">
      <PageHeader title="Team & roles" />

      <div className="card" style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 17, marginBottom: 4 }}>Your production team</h2>
        <p style={{ color: "var(--ink-soft)", fontSize: 14 }}>Who to ask, and what they do</p>
      </div>

      <div className={styles.grid}>
        {activePeople(state).map((p) => (
          <div className="card" key={p.id}>
            <div className={styles.personCard}>
              <div className={styles.name}>{p.name}</div>
              <div>
                {p.roles.length === 0 && <div className={styles.roleLine}>{p.role}</div>}
                {p.roles.map((r) => (
                  <div className={styles.roleLine} key={r.title}>
                    <strong>{r.title}</strong>
                    {r.department && ` · ${r.department}`}
                  </div>
                ))}
              </div>
              {CAN_CHANGE_SCHEDULE && (
                <div>
                  <button className="btn btn-secondary" onClick={() => setRequestFor(p.id)}>
                    Request meeting
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {requestFor && (
        <TodoForm meeting defaultAssigneeId={requestFor} onClose={() => setRequestFor(null)} />
      )}
    </PageShell>
  );
}
