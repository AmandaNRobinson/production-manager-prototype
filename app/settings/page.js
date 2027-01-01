"use client";

import { useState } from "react";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import { IconLogOut } from "@/components/icons";
import Select from "@/components/Select";
import { useAppState, useCurrentPerson } from "@/lib/state";
import { THEMES, chooseTheme, readTheme } from "@/lib/theme";
import {
  readTimeZoneChoice,
  saveTimeZoneChoice,
  timeZoneOptions,
  zoneFor,
} from "@/lib/timeZone";
import { useLogOut } from "@/lib/useLogOut";
import styles from "./page.module.css";

export default function SettingsPage() {
  const currentPerson = useCurrentPerson();
  const { dispatch } = useAppState();
  const logOut = useLogOut();
  const [theme, setTheme] = useState(readTheme);

  function handleTheme(choice) {
    setTheme(choice);
    chooseTheme(choice);
  }

  const [timeZone, setTimeZone] = useState(readTimeZoneChoice);

  function handleTimeZone(choice) {
    setTimeZone(choice);
    saveTimeZoneChoice(choice);
    dispatch({ type: "SET_TIME_ZONE", timeZone: zoneFor(choice) });
  }

  return (
    <PageShell page="My settings">
      <PageHeader title="My settings" />

      <div className="card">
        <h2 style={{ fontSize: 17, marginBottom: 20 }}>Your profile</h2>

        <dl className={styles.profile}>
          <div>
            <dt>Name</dt>
            <dd>{currentPerson.name}</dd>
          </div>
          <div>
            <dt>{currentPerson.roles.length > 1 ? "Roles" : "Role"}</dt>
            {currentPerson.roles.length === 0 && <dd>{currentPerson.role}</dd>}
            {currentPerson.roles.map((r) => (
              <dd key={r.title}>
                {r.title}
                {r.department && <span className={styles.department}> · {r.department}</span>}
              </dd>
            ))}
          </div>
        </dl>

        <p className={styles.note}>
          Your roles decide which private documents you can see and what each page shows first.
        </p>
      </div>

      <div className={`card ${styles.appearance}`}>
        <h2 id="appearance" style={{ fontSize: 17, marginBottom: 16 }}>Appearance</h2>

        <div role="radiogroup" aria-labelledby="appearance" className={styles.themes}>
          {THEMES.map(({ value, label }) => (
            <label key={value} className={styles.theme}>
              <input
                type="radio"
                name="theme"
                value={value}
                checked={theme === value}
                onChange={() => handleTheme(value)}
              />
              {label}
            </label>
          ))}
        </div>

        <p className={styles.note}>This is remembered in this browser only.</p>
      </div>

      <div className={`card ${styles.appearance}`} id="time-zone">
        <h2 style={{ fontSize: 17, marginBottom: 16 }}>Time zone</h2>

        <Select
          label="Time zone"
          value={timeZone}
          options={timeZoneOptions()}
          onChange={handleTimeZone}
        />

        <p className={styles.note}>
          Events are shown in this time zone, and new ones are created in it. This is remembered in
          this browser only.
        </p>
      </div>

      <button type="button" className={`btn btn-secondary ${styles.logOut}`} onClick={logOut}>
        <IconLogOut width={15} height={15} />
        Log out
      </button>
    </PageShell>
  );
}
