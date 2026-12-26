import { useEffect } from "react";
import { confirmLeaving, setUnsavedChanges } from "./unsavedChanges";

// While `active`, asks before leaving the page throws away unsaved changes.
// This covers links and reloading. Turning on setUnsavedChanges also covers the
// Back button (see unsavedChanges.js) and logging out (see useLogOut.js).
export function useWarnBeforeLeaving(active) {
  useEffect(() => {
    if (!active) return;
    setUnsavedChanges(true);

    // Reloading or closing the tab. The browser shows its own message.
    function handleUnload(e) {
      e.preventDefault();
    }

    // Links inside the app don't reload the page, so they need their own check.
    function handleClick(e) {
      const link = e.target.closest?.("a[href]");
      const opensElsewhere = e.metaKey || e.ctrlKey || e.shiftKey || link?.target === "_blank";
      if (!link || opensElsewhere) return;
      if (!confirmLeaving()) {
        e.preventDefault();
        e.stopPropagation();
      }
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
