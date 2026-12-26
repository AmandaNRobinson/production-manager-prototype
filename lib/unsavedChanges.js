// Keeps track of whether a page has unsaved changes, and asks before they're
// thrown away. It isn't a React hook, because logging out and the Back button
// need it too. Pages use it through useWarnBeforeLeaving.
let hasUnsavedChanges = false;
let pageIndex; // where the page is in the tab's history

// Older browsers can't say, so this may be undefined.
const historyIndex = () => window.navigation?.currentEntry?.index;

export function setUnsavedChanges(value) {
  hasUnsavedChanges = value;
  if (value) pageIndex = historyIndex();
}

// Returns true if it's fine to leave.
export function confirmLeaving() {
  return !hasUnsavedChanges || window.confirm("Leave without saving your changes?");
}

// Checks before the Back and Forward buttons. instrumentation-client.js calls
// this once, because it has to start listening before Next.js does: whichever
// listens first hears about it first.
export function watchBackButton() {
  let returning = false; // true while undoing a Back

  window.addEventListener("popstate", (e) => {
    // By now the address has changed, but the page hasn't, because Next.js
    // changes it when it gets this event. To stay, keep the event from Next.js
    // and move the address back to where it was.
    if (returning) {
      returning = false;
      e.stopImmediatePropagation();
      return;
    }
    if (confirmLeaving()) return;
    e.stopImmediatePropagation();
    returning = true;
    window.history.go(pageIndex - historyIndex() || 1); // if it can't say, assume it was Back
  });
}
