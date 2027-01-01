import { useState } from "react";
import { useCurrentPerson } from "./state";

const PREFIX = "production-manager:view:";

const keyFor = (personId, name) => `${PREFIX}${personId}:${name}`;

// Like useState, but the choice is remembered until the person logs out or
// closes the tab. For where someone is, such as the month the calendar shows.
// Filters and sorting last longer, so they use usePreference. `name` must be
// different for every choice. If `options` is given, a remembered choice that
// isn't one of them anymore is ignored. Only for pages inside AuthGate, because
// sessionStorage doesn't exist on the server.
export function useSessionState(name, defaultValue, options) {
  const personId = useCurrentPerson().id;
  const [chosen, setChosen] = useState(() => readFromSession(personId, name)); // undefined until they choose

  function choose(value) {
    setChosen(value);
    saveForSession(personId, name, value);
  }

  const isUsable = chosen !== undefined && (!options || options.includes(chosen));
  return [isUsable ? chosen : defaultValue, choose];
}

export function saveForSession(personId, name, value) {
  try {
    sessionStorage.setItem(keyFor(personId, name), JSON.stringify(value));
  } catch {
    // Storage is blocked or full. The choice still works until they leave the page.
  }
}

export function readFromSession(personId, name) {
  try {
    return JSON.parse(sessionStorage.getItem(keyFor(personId, name))) ?? undefined;
  } catch {
    return undefined;
  }
}

// Forgets every choice. Used when someone logs out.
export function clearSessionState() {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(PREFIX)) sessionStorage.removeItem(key);
    }
  } catch {
    // Storage is blocked, so nothing was remembered.
  }
}
