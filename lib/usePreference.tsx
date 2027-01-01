"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  deletePreference,
  deleteViewPreferences,
  savePreference,
  viewPrefix,
} from "./preferences";
import type { TodoSort } from "./state";
import { TODO_SORTS, useCurrentPerson } from "./state";
import { saveForSession } from "./useSessionState";
import { messageOf } from "./errors";
import type { Preferences } from "./types";

type PreferencesValue = {
  preferences: Preferences;
  setPreference: (name: string, value: unknown) => void;
  resetViews: () => Promise<void>;
};

const PreferencesContext = createContext<PreferencesValue | null>(null);

// Where a guest's preferences are kept, because they can't save to the database.
export const GUEST_PREFERENCES = "preferences";

// Saves happen one at a time, in order. Otherwise, after two quick clicks the
// first could finish last and win.
let lastSave: Promise<unknown> = Promise.resolve();

function saveNext<T>(save: () => Promise<T>) {
  const result = lastSave.then(save);
  lastSave = result.catch(() => {}); // one that fails doesn't stop the next
  return result;
}

// Waits for changes that are still being saved. Logging out uses it, because
// nothing can be saved afterwards. It gives up after a few seconds, so a bad
// connection can't keep someone logged in.
export function finishSaving() {
  return Promise.race([lastSave, new Promise((resolve) => setTimeout(resolve, 3000))]);
}

// Holds the preferences that ProfileGate loaded. They're separate from the rest
// of the app's state, so changing a filter doesn't make every page redo its work.
export function PreferencesProvider({
  saved,
  isGuest,
  children,
}: {
  saved: Preferences;
  isGuest: boolean;
  children: ReactNode;
}) {
  const { id: personId, productionId } = useCurrentPerson();
  const [preferences, setPreferences] = useState(saved);

  useEffect(() => {
    if (isGuest) saveForSession(personId, GUEST_PREFERENCES, preferences);
  }, [isGuest, personId, preferences]);

  const value = useMemo(() => {
    // Shows the change right away and saves it in the background. If that fails,
    // it still works until they reload, so they aren't interrupted about it.
    function setPreference(name: string, value: unknown) {
      setPreferences(({ [name]: _old, ...others }) =>
        value === undefined ? others : { ...others, [name]: value }
      );
      if (isGuest) return;
      saveNext(() =>
        value === undefined
          ? deletePreference(personId, name)
          : savePreference(personId, name, value)
      ).catch((error) => console.error(`Couldn't save the preference ${name}:`, messageOf(error)));
    }

    // Puts every filter and sort back to its default. Throws if it can't.
    async function resetViews() {
      const isView = ([name]: [string, unknown]) => name.startsWith(viewPrefix(productionId));
      const removed = Object.fromEntries(Object.entries(preferences).filter(isView));
      setPreferences((all) =>
        Object.fromEntries(Object.entries(all).filter((entry) => !isView(entry)))
      );
      if (isGuest) return;
      try {
        await saveNext(() => deleteViewPreferences(personId, productionId));
      } catch (error) {
        setPreferences((all) => ({ ...removed, ...all }));
        throw error;
      }
    }

    return { preferences, setPreference, resetViews };
  }, [preferences, personId, productionId, isGuest]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error("usePreferences must be used within PreferencesProvider");
  return context;
}

// Like useState, but the choice is saved to the person's account. For filters and
// sorting. `name` must be different for every choice. If `options` is given, a
// saved choice that isn't one of them anymore is ignored. Choosing undefined goes
// back to the default. For things that should start fresh at the next login, such
// as the calendar's month, use useSessionState.
export function usePreference<T>(name: string): [T | undefined, (value: T | undefined) => void];
export function usePreference<T>(
  name: string,
  defaultValue: T,
  options?: readonly T[]
): [T, (value: T | undefined) => void];
export function usePreference<T>(
  name: string,
  defaultValue?: T,
  options?: readonly T[]
): [T | undefined, (value: T | undefined) => void] {
  const { productionId } = useCurrentPerson();
  const { preferences, setPreference } = usePreferences();
  const fullName = `${viewPrefix(productionId)}${name}`;
  const chosen = preferences[fullName] as T | undefined;

  const isUsable = chosen !== undefined && (!options || options.includes(chosen));
  return [isUsable ? chosen : defaultValue, (value) => setPreference(fullName, value)];
}

// How someone likes their to-dos sorted, as one of TODO_SORTS, and a function to
// change it that takes its value. The To-do page and the overview share it.
export function useTodoSort(): [TodoSort, (value: string) => void] {
  const values = TODO_SORTS.map((s) => s.value);
  const [value, setValue] = usePreference("todo:sort", "dueDate", values);
  return [TODO_SORTS.find((s) => s.value === value) ?? TODO_SORTS[0], setValue];
}

// The same as usePreference, for a CheckboxFilter. It saves what's unchecked, so a department or
// event type that's added later shows up instead of being hidden.
export function useCheckedPreference(
  name: string,
  defaultChecked: string[],
  options: string[]
): [string[], (checked: string[]) => void] {
  const [unchecked, setUnchecked] = usePreference<string[]>(name);

  function choose(checked: string[]) {
    // An event type isn't an option while no events have it. Keep it unchecked.
    const notShown = (unchecked ?? []).filter((o) => !options.includes(o));
    setUnchecked([...notShown, ...options.filter((o) => !checked.includes(o))]);
  }

  return [unchecked ? options.filter((o) => !unchecked.includes(o)) : defaultChecked, choose];
}
