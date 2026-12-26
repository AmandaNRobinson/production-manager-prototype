import { useState } from "react";
import { useCurrentPerson } from "./state";

const PREFIX = "production-manager:view:";

// Like useState, but the choice is remembered until the person logs out or
// closes the tab. For filters, sorting and similar. `name` must be different
// for every choice. If `options` is given, a remembered choice that isn't one of
// them anymore is ignored. Only for pages inside AuthGate, because
// sessionStorage doesn't exist on the server.
export function useSessionState(name, defaultValue, options) {
  const key = `${PREFIX}${useCurrentPerson().id}:${name}`;
  const [chosen, setChosen] = useState(() => read(key)); // undefined until they choose

  function choose(value) {
    setChosen(value);
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage is blocked or full. The choice still works until they leave the page.
    }
  }

  const isUsable = chosen !== undefined && (!options || options.includes(chosen));
  return [isUsable ? chosen : defaultValue, choose];
}

function read(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) ?? undefined;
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
