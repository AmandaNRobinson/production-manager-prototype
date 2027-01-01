"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLogOut } from "@/lib/useLogOut";
import { IconGear, IconLogOut } from "./icons";
import styles from "./UserMenu.module.css";

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function UserMenu({ name }: { name: string }) {
  const logOut = useLogOut();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // While the menu is open, close it on Escape or a click anywhere else.
  useEffect(() => {
    if (!open) return;

    function handlePointerDown(e: PointerEvent) {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function handleKeyDown(e: KeyboardEvent) {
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

  function handleLogOut() {
    setOpen(false);
    logOut();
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
