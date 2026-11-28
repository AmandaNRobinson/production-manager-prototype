"use client";

import { useState } from "react";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import TodoForm from "@/components/TodoForm";
import { useAppState } from "@/lib/state";
import styles from "./page.module.css";

export default function TeamPage() {
  const { state } = useAppState();
  const [requestFor, setRequestFor] = useState(null);

  return (
    <PageShell page="Team & roles">
      <PageHeader title="Team & roles" subtitle="The people and preferences behind the production." />

      <div className="card" style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 17, marginBottom: 4 }}>Your production team</h2>
        <p style={{ color: "var(--ink-soft)", fontSize: 14 }}>Who to ask, and what they do</p>
      </div>

      <div className={styles.grid}>
        {state.people.map((p) => (
          <div className="card" key={p.id}>
            <div className={styles.personCard}>
              <div className={styles.name}>{p.name}</div>
              <div className={styles.roleLine}>
                <strong>{p.title ?? p.role}</strong> · {p.bio}
              </div>
              <div>
                <button className="btn btn-secondary" onClick={() => setRequestFor(p.id)}>
                  Request meeting
                </button>
              </div>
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
