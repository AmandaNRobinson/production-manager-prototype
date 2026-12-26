"use client";

import { roleBadgeStyle, useAppState, useCurrentPerson } from "@/lib/state";
import { IconBell, IconBars } from "./icons";
import UserMenu from "./UserMenu";
import styles from "./TopBar.module.css";

export default function TopBar({ page }) {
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
      <div className={styles.breadcrumb}>
        <span>Antigone</span>
        <span>›</span>
        <strong>{page}</strong>
      </div>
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
