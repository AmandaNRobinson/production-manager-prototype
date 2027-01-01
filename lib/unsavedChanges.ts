// Keeps track of whether a page has unsaved changes, and asks before they're
// thrown away. It isn't a React hook, because logging out and the Back button
// need it too. Pages use it through useWarnBeforeLeaving.
import { askConfirm, cancelConfirm } from "./confirm";

let hasUnsavedChanges = false;
let pageIndex: number | undefined; // where the page is in the tab's history

// Older browsers can't say, so this may be undefined.
const historyIndex = () => window.navigation?.currentEntry?.index;

export function setUnsavedChanges(value: boolean) {
  hasUnsavedChanges = value;
  if (value) pageIndex = historyIndex();
}

// Gives true if it's fine to leave. Use it with "await", because it may have to ask.
export async function confirmLeaving() {
  if (!hasUnsavedChanges) return true;
  return askConfirm({
    title: "Leave without saving?",
    message: "Your changes will be lost.",
    confirmText: "Leave",
    cancelText: "Stay",
    danger: true,
  });
}

// Checks before the Back and Forward buttons. instrumentation-client.ts calls
// this once, because it has to start listening before Next.js does: whichever
// listens first hears about it first.
export function watchBackButton() {
  let undoing = 0; // how far a Back or Forward went, while undoing it
  let leaving = false; // true while doing it again, once they've said to leave

  window.addEventListener("popstate", async (e) => {
    if (leaving) {
      leaving = false;
      return;
    }
    // By now the address has changed, but the page hasn't, because Next.js
    // changes it when it gets this event. To stay, keep the event from Next.js
    // and move the address back to where it was. That's another popstate, and
    // then it's safe to ask.
    if (undoing) {
      const distance = undoing;
      undoing = 0;
      e.stopImmediatePropagation();
      if (await confirmLeaving()) {
        leaving = true;
        window.history.go(distance);
      }
      return;
    }
    cancelConfirm(); // a question about this page shouldn't stay open on another
    if (!hasUnsavedChanges) return;
    e.stopImmediatePropagation();
    undoing = Number(historyIndex()) - Number(pageIndex) || -1; // if it can't say, assume it was Back
    window.history.go(-undoing);
  });
}
