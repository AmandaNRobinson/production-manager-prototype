import { useEffect } from "react";

// While `active`, asks before a link or a reload throws away unsaved changes.
// The browser's Back button isn't covered, because Next.js can't pause it.
export function useWarnBeforeLeaving(active) {
  useEffect(() => {
    if (!active) return;

    // Reloading or closing the tab. The browser shows its own message.
    function handleUnload(e) {
      e.preventDefault();
    }

    // Links inside the app don't reload the page, so they need their own check.
    function handleClick(e) {
      const link = e.target.closest?.("a[href]");
      const opensElsewhere = e.metaKey || e.ctrlKey || e.shiftKey || link?.target === "_blank";
      if (!link || opensElsewhere) return;
      if (!window.confirm("Leave without saving your changes?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    }

    window.addEventListener("beforeunload", handleUnload);
    window.addEventListener("click", handleClick, true); // true: run before the link does
    return () => {
      window.removeEventListener("beforeunload", handleUnload);
      window.removeEventListener("click", handleClick, true);
    };
  }, [active]);
}
