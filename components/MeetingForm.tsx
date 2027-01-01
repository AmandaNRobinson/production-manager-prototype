"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import {
  activePeople,
  eventLocations,
  findOverlappingEvent,
  personName,
  useAppState,
  useCurrentPerson,
} from "@/lib/state";
import { getToday, shortDate, timeRange } from "@/lib/today";
import { useSessionState } from "@/lib/useSessionState";
import { isBadEnd, timeZoneName } from "@/lib/timeZone";
import { useSaveEvent } from "@/lib/useEvents";
import { useFieldErrors } from "@/lib/useFieldErrors";
import type { CalendarEvent, EventDetails } from "@/lib/types";
import FieldError from "./FieldError";
import Select from "./Select";
import styles from "./EventForm.module.css";

type MeetingFormProps = {
  defaultPersonId?: string;
  defaultDate?: string;
  onScheduled?: (event: EventDetails) => void;
  onClose: () => void;
};

// Schedules a meeting between the current person and someone else. It's an event
// that they're both invited to, under both of their departments. `onScheduled` gets
// its details. Without it, the confirmation links to the calendar.
export default function MeetingForm({ defaultPersonId, defaultDate, onScheduled, onClose }: MeetingFormProps) {
  const { state } = useAppState();
  const currentPerson = useCurrentPerson();
  const { saveEvent, isSaving, saveError } = useSaveEvent();
  const [, setCalendarYear] = useSessionState<number>("calendar:year");
  const [, setCalendarMonth] = useSessionState<number>("calendar:month");

  const [personId, setPersonId] = useState(defaultPersonId ?? "");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => defaultDate || getToday());
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("11:00");
  const locations = eventLocations(state);
  const [location, setLocation] = useState(locations[0]);
  const [formError, setFormError] = useState("");
  const [conflict, setConflict] = useState<CalendarEvent | null>(null);
  const { errors, formProps, fieldProps } = useFieldErrors({
    "meeting-date": "Choose a date.",
    "meeting-start": "Choose a start time.",
    "meeting-end": "Choose an end time.",
  });
  const [scheduled, setScheduled] = useState<EventDetails | null>(null);

  const personOptions = activePeople(state)
    .filter((p) => p.id !== currentPerson.id)
    .map((p) => ({ value: p.id, label: p.name }));
  // Names both people, so it makes sense to either of them.
  const defaultTitle = personId
    ? `${currentPerson.name} / ${personName(state, personId)} meeting`
    : "";

  // Any change could fix the problem, so check again on the next submit.
  function change(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setFormError("");
      setConflict(null);
    };
  }

  async function schedule(ignoreConflict: boolean) {
    if (!personId) return setFormError("Choose who to meet with.");
    if (isBadEnd(start, end)) return setFormError("The end time has to be after the start time.");
    const person = state.people.find((p) => p.id === personId);
    const event: EventDetails = {
      title: title.trim() || defaultTitle,
      type: "Meeting",
      personIds: [currentPerson.id, personId],
      departments: [...new Set([...currentPerson.departments, ...(person?.departments ?? [])])],
      date,
      start,
      end,
      location,
    };
    const overlap = !ignoreConflict && findOverlappingEvent(state, event);
    if (overlap) return setConflict(overlap);
    if (!(await saveEvent(undefined, event))) return; // keep the form open
    setScheduled(event);
    onScheduled?.(event);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    schedule(Boolean(conflict));
  }

  // The calendar remembers the last month it showed, so switch it to this one's.
  function showInCalendar(date: string) {
    setCalendarYear(Number(date.slice(0, 4)));
    setCalendarMonth(Number(date.slice(5, 7)) - 1);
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
            {scheduled.location}
            <br />
            {timeZoneName(state.timeZone)}
          </p>
          <p className={styles.note}>
            Everyone in the production can see it on the calendar. {personName(state, personId)}{" "}
            isn&rsquo;t notified, so let them know.
          </p>
          <div className={styles.actions}>
            {!onScheduled && (
              <Link
                href="/calendar"
                className="btn btn-secondary"
                onClick={() => showInCalendar(scheduled.date)}
              >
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

  const error = formError || saveError;

  return (
    <div className={styles.backdrop} onClick={isSaving ? undefined : onClose}>
      <form
        className={styles.panel}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        {...formProps}
      >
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
            {conflict.location}.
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
            {...fieldProps("meeting-date")}
            type="date"
            value={date}
            onChange={(e) => change(setDate)(e.target.value)}
            required
          />
          <FieldError id="meeting-date" errors={errors} />
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor="meeting-start">Start</label>
            <input
              {...fieldProps("meeting-start")}
              type="time"
              value={start}
              onChange={(e) => change(setStart)(e.target.value)}
              required
            />
            <FieldError id="meeting-start" errors={errors} />
          </div>
          <div className={styles.field}>
            <label htmlFor="meeting-end">End</label>
            <input
              {...fieldProps("meeting-end")}
              type="time"
              value={end}
              onChange={(e) => change(setEnd)(e.target.value)}
              required
            />
            <FieldError id="meeting-end" errors={errors} />
          </div>
        </div>

        <p className={`${styles.hint} ${styles.zone}`}>
          Times are in {timeZoneName(state.timeZone)}.
          {end && end < start && " This ends the next day."}
        </p>

        <div className={styles.field}>
          <label htmlFor="meeting-location">Location</label>
          <Select
            id="meeting-location"
            value={location}
            options={locations}
            onChange={change(setLocation)}
          />
        </div>

        <div className={styles.actions}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            {isSaving ? "Saving…" : conflict ? "Schedule anyway" : "Schedule meeting"}
          </button>
        </div>
      </form>
    </div>
  );
}
