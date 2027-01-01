import { useEffect } from "react";
import { confirmLeaving, setUnsavedChanges } from "./unsavedChanges";

// While `active`, asks before leaving the page throws away unsaved changes.
// This covers links and reloading. Turning on setUnsavedChanges also covers the
// Back button (see unsavedChanges.ts) and logging out (see useLogOut.ts).
export function useWarnBeforeLeaving(active: boolean) {
  useEffect(() => {
    if (!active) return;
    setUnsavedChanges(true);
    let leaving = false; // true while clicking a link again

    // Reloading or closing the tab. The browser shows its own message.
    function handleUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
    }

    // Links inside the app don't reload the page, so they need their own check.
    async function handleClick(e: MouseEvent) {
      if (leaving) return;
      const link =
        e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      const opensElsewhere = e.metaKey || e.ctrlKey || e.shiftKey || link?.target === "_blank";
      if (!link || opensElsewhere) return;
      // The click can't wait for an answer, so stop it, and click again if it's yes.
      e.preventDefault();
      e.stopPropagation();
      if (!(await confirmLeaving())) return;
      leaving = true;
      link.click();
      leaving = false;
    }

    window.addEventListener("beforeunload", handleUnload);
    window.addEventListener("click", handleClick, true); // true: run before the link does
    return () => {
      setUnsavedChanges(false);
      window.removeEventListener("beforeunload", handleUnload);
      window.removeEventListener("click", handleClick, true);
    };
  }, [active]);
}
