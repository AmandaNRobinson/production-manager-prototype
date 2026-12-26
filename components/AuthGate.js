"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import LoginForm from "./LoginForm";

export default function AuthGate({ children }) {
  const [session, setSession] = useState(undefined); // undefined means "still checking"

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <p>Loading…</p>;
  if (session === null) return <LoginForm />;
  return children;
}