"use client";

import { useLogOut } from "@/lib/useLogOut";
import styles from "./GuestBanner.module.css";

// Tells guests what they'd get with an account. Logging out ends the guest visit
// and brings back the login page, where they can log in or create one.
export default function GuestBanner() {
  const logOut = useLogOut();

  return (
    <div className={styles.banner}>
      <div className={styles.text}>
        <p>
          <strong>You&rsquo;re viewing as a guest.</strong> Log in or create an account to preview
          the app as a Costume Coordinator. You&rsquo;ll be able to:
        </p>
        {/* What the role adds, from 02_access.sql and the default filters in lib/state.tsx. */}
        <ul>
          <li>Open private Costumes documents that guests can&rsquo;t see</li>
          <li>Edit Costumes documents and create your own</li>
          <li>See pages set up for the role, such as a calendar that starts on crew calls</li>
        </ul>
      </div>
      <button type="button" className="btn btn-primary" onClick={logOut}>
        Log in or sign up
      </button>
    </div>
  );
}
