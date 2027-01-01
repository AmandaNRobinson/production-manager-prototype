import { useRouter } from "next/navigation";
import { showAlert } from "./confirm";
import { supabase } from "./supabase";
import { confirmLeaving } from "./unsavedChanges";
import { finishSaving } from "./usePreference";

// Returns a function that logs the person out. Used by the avatar menu and
// the settings page.
export function useLogOut() {
  const router = useRouter();

  // AuthGate notices the session is gone and shows the login form, but it
  // doesn't change the address. Go home so the next login starts there.
  return async function logOut() {
    if (!(await confirmLeaving())) return; // there are unsaved changes, and they want to stay
    await finishSaving(); // a filter they just changed
    const { error } = await supabase.auth.signOut();
    if (error) {
      await showAlert({
        title: "Couldn't log you out",
        message: "Check your connection and try again.",
      });
      return;
    }
    router.replace("/");
  };
}
