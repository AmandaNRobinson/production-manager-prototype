"use client";

import { useAppState, useCurrentPerson } from "@/lib/state";
import { IconBell, IconBars } from "./icons";
import UserMenu from "./UserMenu";
import styles from "./TopBar.module.css";

export default function TopBar({ page }) {
  const { state, dispatch } = useAppState();
  const currentPerson = useCurrentPerson();

  function handleRoleChange(e) {
    const role = e.target.value;
    const person = state.people.find((p) => p.role === role);
    if (person) dispatch({ type: "SET_CURRENT_PERSON", personId: person.id });
  }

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
        <label className={styles.roleField}>
          <span className={styles.roleLabel}>Viewing as</span>
          <select
            className={styles.roleSelect}
            value={currentPerson.role}
            onChange={handleRoleChange}
          >
            {state.people.map((p) => (
              <option key={p.id} value={p.role}>
                {p.role}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.bell} title="Notifications">
          <IconBell width={17} height={17} />
        </div>
        <UserMenu name={currentPerson.name} />
      </div>
    </header>
  );
}
