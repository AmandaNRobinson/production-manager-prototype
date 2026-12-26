"use client";

import { useEffect, useState } from "react";
import { loadPeople } from "@/lib/people";
import { AppStateProvider } from "@/lib/state";
import { supabase } from "@/lib/supabase";
import styles from "./LoginForm.module.css";

// Runs after login. Finds out which person this account belongs to, then
// shows the app. Pages can rely on there being a current person.
export default function ProfileGate({ userId, children }) {
  const [profile, setProfile] = useState(null); // null means "still loading"
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false; // ignore the answer if this has been replaced
    loadPeople(userId)
      .then((result) => !cancelled && setProfile(result))
      .catch((error) => {
        console.error("Couldn't load people:", error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  if (failed) {
    return (
      <Message title="Something went wrong" text="Your workspace couldn't be loaded.">
        <button
          className="btn btn-primary"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
        >
          Try again
        </button>
      </Message>
    );
  }

  if (!profile) return <main className={styles.page}>Loading…</main>;

  if (!profile.currentPerson) {
    return (
      <Message
        title="Almost there"
        text="You're logged in, but this account isn't linked to anyone in a production yet."
      />
    );
  }

  return (
    <AppStateProvider people={profile.people} currentPersonId={profile.currentPerson.id}>
      {children}
    </AppStateProvider>
  );
}

function Message({ title, text, children }) {
  return (
    <main className={styles.page}>
      <div className={styles.panel}>
        <h1>{title}</h1>
        <p className={styles.subtitle}>{text}</p>
        <div className={styles.actions}>
          {children}
          <button className="btn btn-secondary" onClick={() => supabase.auth.signOut()}>
            Log out
          </button>
        </div>
      </div>
    </main>
  );
}
