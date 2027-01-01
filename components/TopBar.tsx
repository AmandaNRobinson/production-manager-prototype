"use client";

import Link from "next/link";
import { roleBadgeStyle, useAppState, useCurrentPerson } from "@/lib/state";
import { IconBell, IconBars } from "./icons";
import UserMenu from "./UserMenu";
import styles from "./TopBar.module.css";

export type TopBarProps = {
  page: string;
  parent?: { href: string; label: string };
};

export default function TopBar({ page, parent }: TopBarProps) {
  const { dispatch } = useAppState();
  const currentPerson = useCurrentPerson();

  return (
    <header className={styles.bar}>
      <button
        type="button"
        className={styles.menuBtn}
        onClick={() => dispatch({ type: "TOGGLE_SIDEBAR" })}
        aria-label="Open menu"
      >
        <IconBars width={16} height={16} />
      </button>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <ol>
          <li>
            <Link href="/">Antigone</Link>
          </li>
          {parent && (
            <li>
              <span aria-hidden="true">›</span>
              <Link href={parent.href}>{parent.label}</Link>
            </li>
          )}
          <li className={styles.current}>
            <span aria-hidden="true">›</span>
            <strong aria-current="page" title={page}>
              {page}
            </strong>
          </li>
        </ol>
      </nav>
      <div className={styles.right}>
        <div className={styles.roles}>
          {currentPerson.roles.map((r) => (
            <span
              key={r.title}
              className={`pill ${styles.role}`}
              style={roleBadgeStyle(r.department)}
            >
              {r.title}
            </span>
          ))}
        </div>
        <div className={styles.bell} title="Notifications">
          <IconBell width={17} height={17} />
        </div>
        <UserMenu name={currentPerson.name} />
      </div>
    </header>
  );
}
