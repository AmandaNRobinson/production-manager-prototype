import { useRouter } from "next/navigation";
import { supabase } from "./supabase";

// Returns a function that logs the person out. Used by the avatar menu and
// the settings page.
export function useLogOut() {
  const router = useRouter();

  // AuthGate notices the session is gone and shows the login form, but it
  // doesn't change the address. Go home so the next login starts there.
  return async function logOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      window.alert("Couldn't log you out. Check your connection and try again.");
      return;
    }
    router.replace("/");
  };
}
