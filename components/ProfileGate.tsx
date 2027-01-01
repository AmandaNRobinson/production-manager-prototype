"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { loadDepartments, loadDocuments } from "@/lib/documents";
import { loadEvents } from "@/lib/events";
import { loadPeople } from "@/lib/people";
import { loadPreferences } from "@/lib/preferences";
import { AppStateProvider, isViewOnly } from "@/lib/state";
import { supabase } from "@/lib/supabase";
import { THEMES, chooseTheme } from "@/lib/theme";
import { saveTimeZoneChoice } from "@/lib/timeZone";
import { loadTodos } from "@/lib/todos";
import { GUEST_PREFERENCES, PreferencesProvider } from "@/lib/usePreference";
import { readFromSession } from "@/lib/useSessionState";
import type { Person, Preferences, ProductionDocument, SavedEvent, Todo } from "@/lib/types";
import { messageOf } from "@/lib/errors";
import styles from "./LoginForm.module.css";

// What's loaded for someone. There's nothing else if they aren't in a production.
type Profile =
  | { people: Person[]; currentPerson: undefined; preferences?: undefined }
  | {
      people: Person[];
      currentPerson: Person;
      viewOnly: boolean;
      documents: ProductionDocument[];
      departments: string[];
      todos: Todo[];
      events: SavedEvent[];
      preferences: Preferences;
    };

// The app works without these, so if they can't be loaded it uses the defaults.
async function loadPreferencesIfPossible(personId: string, isGuest: boolean): Promise<Preferences> {
  if (isGuest) return readFromSession<Preferences>(personId, GUEST_PREFERENCES) ?? {};
  try {
    return await loadPreferences(personId);
  } catch (error) {
    console.error("Couldn't load your preferences:", messageOf(error));
    return {};
  }
}

// The browser has its own copy of these two settings, so the page has the right
// colors before anyone is logged in. Replace it with what's in their account. If
// they never chose, this leaves the browser's copy alone.
function applySettings({ theme, timeZone }: Preferences) {
  const savedTheme = THEMES.find((t) => t.value === theme);
  if (savedTheme) chooseTheme(savedTheme.value);
  if (timeZone && typeof timeZone === "string") saveTimeZoneChoice(timeZone);
}

// Everything the app needs from Supabase before it can show a page.
async function loadProfile(userId: string, isAnonymous: boolean): Promise<Profile> {
  const { people, currentPerson } = await loadPeople(userId);
  if (!currentPerson) return { people, currentPerson };

  // This covers more than "Continue as guest": someone can log in with a password
  // and only have the Guest role, or not have a position yet.
  const viewOnly = isAnonymous || isViewOnly(currentPerson);

  const [documents, departments, todos, events, preferences] = await Promise.all([
    loadDocuments(currentPerson.productionId),
    loadDepartments(currentPerson.productionId),
    loadTodos(currentPerson.productionId),
    loadEvents(currentPerson.productionId),
    loadPreferencesIfPossible(currentPerson.id, viewOnly),
  ]);
  // The database refuses anything they try to change (see 04_demo.sql), so
  // treat everything as view-only to hide the edit buttons.
  if (viewOnly) {
    for (const doc of documents) doc.canEdit = false;
    for (const todo of todos) todo.canEdit = false;
    for (const event of events) event.canEdit = false;
  }
  return { people, currentPerson, viewOnly, documents, departments, todos, events, preferences };
}

type ProfileGateProps = {
  userId: string;
  isAnonymous: boolean; // came in through "Continue as guest"
  children: ReactNode;
};

// Runs after login. Finds out which person this account belongs to and loads
// their production, then shows the app. Pages can rely on there being a
// current person.
export default function ProfileGate({ userId, isAnonymous, children }: ProfileGateProps) {
  const [profile, setProfile] = useState<Profile | null>(null); // null means "still loading"
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false; // ignore the answer if this has been replaced
    loadProfile(userId, isAnonymous)
      .then((result) => {
        if (cancelled) return;
        if (result.preferences) applySettings(result.preferences);
        setProfile(result);
      })
      .catch((error) => {
        console.error("Couldn't load the workspace:", messageOf(error));
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, isAnonymous, attempt]);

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
      <PreferencesProvider saved={profile.preferences} isGuest={profile.viewOnly}>
        {children}
      </PreferencesProvider>
    </AppStateProvider>
  );
}

type MessageProps = {
  title: string;
  text: string;
  children?: ReactNode;
};

function Message({ title, text, children }: MessageProps) {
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
