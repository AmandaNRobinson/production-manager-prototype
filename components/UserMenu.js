"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { IconGear, IconLogOut } from "./icons";
import styles from "./UserMenu.module.css";

function initials(name) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function UserMenu({ name }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);

  // While the menu is open, close it on Escape or a click anywhere else.
  useEffect(() => {
    if (!open) return;

    function handlePointerDown(e) {
      if (!wrapperRef.current?.contains(e.target)) setOpen(false);
    }
    function handleKeyDown(e) {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // On success there's nothing else to do: AuthGate notices the session is
  // gone and shows the login form.
  async function handleLogOut() {
    setOpen(false);
    const { error } = await supabase.auth.signOut();
    if (error) window.alert("Couldn't log you out. Check your connection and try again.");
  }

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        type="button"
        ref={buttonRef}
        className={styles.avatar}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`Account menu for ${name}`}
        title={name}
      >
        {initials(name)}
      </button>

      {open && (
        <div className={styles.menu}>
          <Link href="/settings" className={styles.item} onClick={() => setOpen(false)}>
            <IconGear width={15} height={15} />
            My settings
          </Link>
          <button type="button" className={styles.item} onClick={handleLogOut}>
            <IconLogOut width={15} height={15} />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
