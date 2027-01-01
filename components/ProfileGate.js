"use client";

import { useEffect, useState } from "react";
import { loadDepartments, loadDocuments } from "@/lib/documents";
import { loadEvents } from "@/lib/events";
import { loadPeople } from "@/lib/people";
import { loadPreferences } from "@/lib/preferences";
import { AppStateProvider } from "@/lib/state";
import { supabase } from "@/lib/supabase";
import { THEMES, chooseTheme } from "@/lib/theme";
import { saveTimeZoneChoice } from "@/lib/timeZone";
import { loadTodos } from "@/lib/todos";
import { GUEST_PREFERENCES, PreferencesProvider } from "@/lib/usePreference";
import { readFromSession } from "@/lib/useSessionState";
import styles from "./LoginForm.module.css";

// The app works without these, so if they can't be loaded it uses the defaults.
async function loadPreferencesIfPossible(personId, isGuest) {
  if (isGuest) return readFromSession(personId, GUEST_PREFERENCES) ?? {};
  try {
    return await loadPreferences(personId);
  } catch (error) {
    console.error("Couldn't load your preferences:", error.message);
    return {};
  }
}

// The browser has its own copy of these two settings, so the page has the right
// colors before anyone is logged in. Replace it with what's in their account. If
// they never chose, this leaves the browser's copy alone.
function applySettings({ theme, timeZone }) {
  if (THEMES.some((t) => t.value === theme)) chooseTheme(theme);
  if (timeZone) saveTimeZoneChoice(timeZone);
}

// Everything the app needs from Supabase before it can show a page.
async function loadProfile(userId, isGuest) {
  const { people, currentPerson } = await loadPeople(userId);
  if (!currentPerson) return { people, currentPerson };

  const [documents, departments, todos, events, preferences] = await Promise.all([
    loadDocuments(currentPerson.productionId),
    loadDepartments(currentPerson.productionId),
    loadTodos(currentPerson.productionId),
    loadEvents(currentPerson.productionId),
    loadPreferencesIfPossible(currentPerson.id, isGuest),
  ]);
  // The database refuses anything a guest tries to change (see 04_demo.sql in
  // the guide), so treat every document as view-only to hide the edit buttons.
  if (isGuest) {
    for (const doc of documents) doc.canEdit = false;
    for (const todo of todos) todo.canEdit = false;
    for (const event of events) event.canEdit = false;
  }
  return { people, currentPerson, documents, departments, todos, events, preferences };
}

// Runs after login. Finds out which person this account belongs to and loads
// their production, then shows the app. Pages can rely on there being a
// current person.
export default function ProfileGate({ userId, isGuest, children }) {
  const [profile, setProfile] = useState(null); // null means "still loading"
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false; // ignore the answer if this has been replaced
    loadProfile(userId, isGuest)
      .then((result) => {
        if (cancelled) return;
        if (result.preferences) applySettings(result.preferences);
        setProfile(result);
      })
      .catch((error) => {
        console.error("Couldn't load the workspace:", error.message);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, isGuest, attempt]);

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
        title="You're not in a production"
        text="You're logged in, but this account isn't linked to a current member of a production. If that's a mistake, ask your stage manager or producer."
      />
    );
  }

  return (
    <AppStateProvider
      people={profile.people}
      currentPersonId={profile.currentPerson.id}
      documents={profile.documents}
      departments={profile.departments}
      todos={profile.todos}
      events={profile.events}
    >
      <PreferencesProvider saved={profile.preferences} isGuest={isGuest}>
        {children}
      </PreferencesProvider>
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
