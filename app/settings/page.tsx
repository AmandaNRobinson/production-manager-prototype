"use client";

import { useState } from "react";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import { IconLogOut } from "@/components/icons";
import Select from "@/components/Select";
import { askConfirm } from "@/lib/confirm";
import { isViewOnly, useAppState, useCurrentPerson } from "@/lib/state";
import type { Theme } from "@/lib/theme";
import { THEMES, chooseTheme, readTheme } from "@/lib/theme";
import {
  readTimeZoneChoice,
  saveTimeZoneChoice,
  timeZoneOptions,
  zoneFor,
} from "@/lib/timeZone";
import { useLogOut } from "@/lib/useLogOut";
import { usePreferences } from "@/lib/usePreference";
import { messageOf } from "@/lib/errors";
import styles from "./page.module.css";

export default function SettingsPage() {
  const currentPerson = useCurrentPerson();
  const { dispatch } = useAppState();
  const logOut = useLogOut();
  const { setPreference, resetViews } = usePreferences();
  const [resetStatus, setResetStatus] = useState<"" | "resetting" | "done" | "failed">("")
  const [theme, setTheme] = useState(readTheme);

  function handleTheme(choice: Theme) {
    setTheme(choice);
    chooseTheme(choice);
    setPreference("theme", choice);
  }

  const [timeZone, setTimeZone] = useState(readTimeZoneChoice);

  function handleTimeZone(choice: string) {
    setTimeZone(choice);
    saveTimeZoneChoice(choice);
    setPreference("timeZone", choice);
    dispatch({ type: "SET_TIME_ZONE", timeZone: zoneFor(choice) });
  }

  async function handleReset() {
    const confirmed = await askConfirm({
      title: "Reset filters and sorting?",
      message: "This resets them on every page and document. You can't undo this.",
      confirmText: "Reset",
      danger: true,
    });
    if (!confirmed) return;
    setResetStatus("resetting");
    try {
      await resetViews();
      setResetStatus("done");
    } catch (error) {
      console.error("Couldn't reset the filters and sorting:", messageOf(error));
      setResetStatus("failed");
    }
  }

  // View-only people can't save to the database, so their settings stay in the browser.
  const whereSaved = isViewOnly(currentPerson)
    ? "This is remembered in this browser only."
    : "This is saved to your account, so it's the same wherever you log in.";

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

        <p className={styles.note}>{whereSaved}</p>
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
          Events are shown in this time zone, and new ones are created in it. {whereSaved}
        </p>
      </div>

      <div className={`card ${styles.appearance}`}>
        <h2 style={{ fontSize: 17, marginBottom: 16 }}>Filters and sorting</h2>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleReset}
          disabled={resetStatus === "resetting"}
        >
          Reset filters and sorting
        </button>

        <p className={styles.note} role="status">
          {resetStatus === "done" && "Done. Every page and document is back to how it started."}
          {resetStatus === "failed" &&
            "They weren't reset. Check your connection and try again."}
          {(resetStatus === "" || resetStatus === "resetting") &&
            "Each page and document remembers how you left it. This puts them all back to how they started."}
        </p>
      </div>

      <button type="button" className={`btn btn-secondary ${styles.logOut}`} onClick={logOut}>
        <IconLogOut width={15} height={15} />
        Log out
      </button>
    </PageShell>
  );
}
