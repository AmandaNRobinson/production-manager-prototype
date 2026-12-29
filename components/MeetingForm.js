"use client";

import Link from "next/link";
import { useState } from "react";
import {
  activePeople,
  findOverlappingEvent,
  personName,
  spaceName,
  useAppState,
  useCurrentPerson,
} from "@/lib/state";
import { getToday, shortDate, timeRange } from "@/lib/today";
import { useSessionState } from "@/lib/useSessionState";
import Select from "./Select";
import styles from "./EventForm.module.css";

// Schedules a meeting between the current person and someone else. It's an event
// with `personIds` instead of a department. `onScheduled` gets the new event. Without
// it, the confirmation links to the calendar.
export default function MeetingForm({ defaultPersonId, defaultDate, onScheduled, onClose }) {
  const { state, dispatch } = useAppState();
  const currentPerson = useCurrentPerson();
  const [, setCalendarYear] = useSessionState("calendar:year");
  const [, setCalendarMonth] = useSessionState("calendar:month");

  const [personId, setPersonId] = useState(defaultPersonId ?? "");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => defaultDate || getToday());
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("11:00");
  const [spaceId, setSpaceId] = useState(state.spaces[0]?.id ?? "");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(null);
  const [scheduled, setScheduled] = useState(null);

  const personOptions = activePeople(state)
    .filter((p) => p.id !== currentPerson.id)
    .map((p) => ({ value: p.id, label: p.name }));
  // Names both people, so it makes sense to either of them.
  const defaultTitle = personId
    ? `${currentPerson.name} / ${personName(state, personId)} meeting`
    : "";

  // Any change could fix the problem, so check again on the next submit.
  function change(setter) {
    return (value) => {
      setter(value);
      setError("");
      setConflict(null);
    };
  }

  function schedule(ignoreConflict) {
    if (!personId) return setError("Choose who to meet with.");
    if (end <= start) return setError("The end time has to be after the start time.");
    const event = {
      id: `e-${Date.now()}`,
      title: title.trim() || defaultTitle,
      type: "Meeting",
      personIds: [currentPerson.id, personId],
      date,
      start,
      end,
      spaceId,
    };
    const overlap = !ignoreConflict && findOverlappingEvent(state, event);
    if (overlap) return setConflict(overlap);
    dispatch({ type: "ADD_EVENT", event });
    setScheduled(event);
    onScheduled?.(event);
  }

  function handleSubmit(e) {
    e.preventDefault();
    schedule(Boolean(conflict));
  }

  // The calendar remembers the last month it showed, so switch it to this one's.
  function showInCalendar() {
    setCalendarYear(Number(scheduled.date.slice(0, 4)));
    setCalendarMonth(Number(scheduled.date.slice(5, 7)) - 1);
  }

  if (scheduled) {
    return (
      <div className={styles.backdrop} onClick={onClose}>
        <div
          className={styles.panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby="meeting-scheduled-title"
          onClick={(e) => e.stopPropagation()}
        >
          <h2 id="meeting-scheduled-title">Meeting scheduled</h2>
          <p>
            <strong>{scheduled.title}</strong>
            <br />
            {shortDate(scheduled.date)}, {timeRange(scheduled.start, scheduled.end)} ·{" "}
            {spaceName(state, scheduled.spaceId)}
          </p>
          <p className={styles.note}>
            This is a prototype: the meeting disappears when you reload, and{" "}
            {personName(state, personId)} isn&rsquo;t notified.
          </p>
          <div className={styles.actions}>
            {!onScheduled && (
              <Link href="/calendar" className="btn btn-secondary" onClick={showInCalendar}>
                View in calendar
              </Link>
            )}
            <button type="button" className="btn btn-primary" onClick={onClose} autoFocus>
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <form className={styles.panel} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h2>Schedule meeting</h2>

        {error && (
          <div className={styles.warning} role="alert">
            {error}
          </div>
        )}
        {conflict && (
          <div className={styles.warning} role="alert">
            This overlaps <strong>{conflict.title}</strong> (
            {timeRange(conflict.start, conflict.end)}) already booked in{" "}
            {spaceName(state, conflict.spaceId)}.
          </div>
        )}

        <div className={styles.field}>
          <label htmlFor="meeting-person">Meet with</label>
          <Select
            id="meeting-person"
            value={personId || "Choose a person"}
            options={personOptions}
            onChange={change(setPersonId)}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="meeting-title">Title (optional)</label>
          <input
            id="meeting-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={defaultTitle || "e.g. Costumes / Lighting meeting"}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="meeting-date">Date</label>
          <input
            id="meeting-date"
            type="date"
            value={date}
            onChange={(e) => change(setDate)(e.target.value)}
            required
          />
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor="meeting-start">Start</label>
            <input
              id="meeting-start"
              type="time"
              value={start}
              onChange={(e) => change(setStart)(e.target.value)}
              required
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="meeting-end">End</label>
            <input
              id="meeting-end"
              type="time"
              value={end}
              onChange={(e) => change(setEnd)(e.target.value)}
              required
            />
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="meeting-space">Space</label>
          <Select
            id="meeting-space"
            value={spaceId}
            options={state.spaces.map((s) => ({ value: s.id, label: s.name }))}
            onChange={change(setSpaceId)}
          />
        </div>

        <div className={styles.actions}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {conflict ? "Schedule anyway" : "Schedule meeting"}
          </button>
        </div>
      </form>
    </div>
  );
}
