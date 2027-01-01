"use client";

import { useState } from "react";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import MeetingForm from "@/components/MeetingForm";
import { activePeople, canScheduleMeetings, useAppState, useCurrentPerson } from "@/lib/state";
import styles from "./page.module.css";

export default function TeamPage() {
  const { state } = useAppState();
  const currentPerson = useCurrentPerson();
  const [meetingWith, setMeetingWith] = useState<string | null>(null); // a person's id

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
              {canScheduleMeetings(currentPerson) && p.id !== currentPerson.id && (
                <div>
                  <button className="btn btn-secondary" onClick={() => setMeetingWith(p.id)}>
                    Schedule meeting
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {meetingWith && (
        <MeetingForm defaultPersonId={meetingWith} onClose={() => setMeetingWith(null)} />
      )}
    </PageShell>
  );
}
