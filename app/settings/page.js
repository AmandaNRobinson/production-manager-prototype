"use client";

import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import { useAppState, useCurrentPerson } from "@/lib/state";
import styles from "./page.module.css";

export default function SettingsPage() {
  const { state, dispatch } = useAppState();
  const currentPerson = useCurrentPerson();

  function setPerson(id) {
    dispatch({ type: "SET_CURRENT_PERSON", personId: id });
  }

  return (
    <PageShell page="My settings">
      <PageHeader title="My settings" subtitle="The people and preferences behind the production." />

      <div className="card">
        <h2 style={{ fontSize: 17, marginBottom: 4 }}>Your workspace preferences</h2>
        <p style={{ color: "var(--ink-soft)", fontSize: 14, marginBottom: 20 }}>
          Switch roles and people to walk through the interview scenarios. Shared records stay
          the same while your view changes.
        </p>

        <div className={styles.field}>
          <label>Role</label>
          <select
            value={currentPerson.role}
            onChange={(e) => {
              const p = state.people.find((p) => p.role === e.target.value);
              if (p) setPerson(p.id);
            }}
          >
            {state.people.map((p) => (
              <option key={p.id} value={p.role}>
                {p.role}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label>Person</label>
          <select value={currentPerson.id} onChange={(e) => setPerson(e.target.value)}>
            {state.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <p className={styles.note}>
          Interactive prototype · Changes last for this session. No live accounts or external
          notifications.
        </p>
      </div>
    </PageShell>
  );
}
