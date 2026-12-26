"use client";

import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import { useCurrentPerson } from "@/lib/state";
import styles from "./page.module.css";

export default function SettingsPage() {
  const currentPerson = useCurrentPerson();

  return (
    <PageShell page="My settings">
      <PageHeader title="My settings" />

      <div className="card">
        <h2 style={{ fontSize: 17, marginBottom: 20 }}>Your profile</h2>

        <dl className={styles.profile}>
          <div>
            <dt>Name</dt>
            <dd>{currentPerson.name}</dd>
          </div>
          <div>
            <dt>{currentPerson.roles.length > 1 ? "Roles" : "Role"}</dt>
            {currentPerson.roles.length === 0 && <dd>{currentPerson.role}</dd>}
            {currentPerson.roles.map((r) => (
              <dd key={r.title}>
                {r.title}
                {r.department && <span className={styles.department}> · {r.department}</span>}
              </dd>
            ))}
          </div>
        </dl>

        <p className={styles.note}>
          Your roles decide which private documents you can see and what each page shows first.
        </p>
      </div>
    </PageShell>
  );
}
