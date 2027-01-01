"use client";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { clearSessionState } from "@/lib/useSessionState";
import LoginForm from "./LoginForm";
import ProfileGate from "./ProfileGate";
import styles from "./LoginForm.module.css";

export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined); // undefined means "still checking"

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) clearSessionState(); // the next login starts on this month's calendar
      setSession(session);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <main className={styles.page}>Loading…</main>;
  if (session === null) return <LoginForm />;

  // The key makes everything start fresh if a different account logs in.
  return (
    <ProfileGate
      key={session.user.id}
      userId={session.user.id}
      isAnonymous={session.user.is_anonymous ?? false}
    >
      {children}
    </ProfileGate>
  );
}
