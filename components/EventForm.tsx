"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import {
  activePeople,
  eventLocations,
  EVENT_TYPES,
  findOverlappingEvent,
  isExec,
  personName,
  useAppState,
  useCurrentPerson,
} from "@/lib/state";
import { FULL_PRODUCTION } from "@/lib/documents";
import { getToday, timeRange } from "@/lib/today";
import { isBadEnd, timeZoneName } from "@/lib/timeZone";
import { useSaveEvent } from "@/lib/useEvents";
import { useFieldErrors } from "@/lib/useFieldErrors";
import type { CalendarEvent, DepartmentGroup, SelectOption } from "@/lib/types";
import FieldError from "./FieldError";
import { IconXmark } from "./icons";
import Select from "./Select";
import documentStyles from "./DocumentForm.module.css";
import listStyles from "./TodoForm.module.css";
import styles from "./EventForm.module.css";

// The menus need text, so this stands for a blank location.
const NO_LOCATION = "No location";

type PickListProps = {
  id: string;
  items: SelectOption[];
  options: SelectOption[];
  addText: string;
  emptyText?: string;
  onAdd: (value: string) => void;
  onRemove: (value: string) => void;
};

// A list with a menu for adding to it. `items` and `options` are { value, label }.
// `emptyText` shows when nothing is chosen.
function PickList({ id, items, options, addText, emptyText, onAdd, onRemove }: PickListProps) {
  return (
    <>
      <ul className={listStyles.assigned}>
        {items.map((item) => (
          <li key={item.value}>
            <span className={listStyles.name}>{item.label}</span>
            <button
              type="button"
              className={documentStyles.removeColBtn}
              onClick={() => onRemove(item.value)}
              aria-label={`Remove ${item.label}`}
            >
              <IconXmark width={12} height={12} />
            </button>
          </li>
        ))}
        {items.length === 0 && emptyText && (
          <li>
            <span className={listStyles.name}>{emptyText}</span>
          </li>
        )}
      </ul>
      {options.length > 0 && <Select id={id} value={addText} options={options} onChange={onAdd} />}
    </>
  );
}

type EventFormProps = {
  editingEvent?: CalendarEvent;
  defaultDate?: string;
  onSaved?: (date: string) => void;
  onClose: () => void;
};

// Creates an event, or edits `editingEvent`. `onSaved` gets the event's date.
export default function EventForm({ editingEvent, defaultDate, onSaved, onClose }: EventFormProps) {
  const { state } = useAppState();
  const currentPerson = useCurrentPerson();
  const { saveEvent, isSaving, saveError } = useSaveEvent();

  const [title, setTitle] = useState(editingEvent?.title ?? "");
  const [type, setType] = useState(editingEvent?.type ?? EVENT_TYPES[0]);
  const [departments, setDepartments] = useState<string[]>(editingEvent?.departments ?? []);
  const [date, setDate] = useState(() => editingEvent?.date ?? (defaultDate || getToday()));
  const [start, setStart] = useState(editingEvent?.start ?? "10:00");
  const [end, setEnd] = useState(editingEvent?.end ?? "11:00");
  const locations = eventLocations(state);
  const [location, setLocation] = useState(editingEvent?.location ?? locations[0]);
  const [personIds, setPersonIds] = useState<string[]>(editingEvent?.personIds ?? []);
  const [invitedDepartments, setInvitedDepartments] = useState<DepartmentGroup[]>(
    editingEvent?.invitedDepartments ?? []
  );
  const [editorIds, setEditorIds] = useState<string[]>(editingEvent?.editorIds ?? []);
  const [formError, setFormError] = useState("");
  const [conflict, setConflict] = useState<CalendarEvent | null>(null);
  const { errors, formProps, fieldProps } = useFieldErrors({
    "event-title": "Enter a title.",
    "event-date": "Choose a date.",
    "event-start": "Choose a start time.",
  });

  const creatorId = editingEvent?.createdBy ?? currentPerson.id;
  const canChooseEditors = !editingEvent || editingEvent.canManage;
  const [startOpen] = useState(
    () => personIds.length + invitedDepartments.length + editorIds.length > 0
  );

  // Any change could fix the problem, so check again on the next submit.
  function change(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setFormError("");
      setConflict(null);
    };
  }

  const nameOf = (id: string) => personName(state, id) + (id === currentPerson.id ? " (me)" : "");
  const people = activePeople(state);

  const departmentOptions = state.departments
    .filter((name) => !departments.includes(name))
    .map((name) => ({ value: name, label: name }));

  const invitees = [
    ...personIds.map((id) => ({ value: `person:${id}`, label: nameOf(id) })),
    ...invitedDepartments.map((d) => ({
      value: `department:${d.name}`,
      label: `${d.name} department`,
    })),
  ];
  const peopleToInvite: SelectOption[] = people
    .filter((p) => !personIds.includes(p.id))
    .map((p) => ({ value: `person:${p.id}`, label: nameOf(p.id) }));
  const departmentsToInvite = state.departments
    .filter((name) => !invitedDepartments.some((d) => d.name === name))
    .map((name) => ({ value: `department:${name}`, label: `${name} department` }));
  const lastPerson = peopleToInvite.at(-1);
  if (lastPerson && departmentsToInvite.length > 0) lastPerson.dividerAfter = true;

  // The creator and Exec can already edit it, so they aren't offered.
  const editorOptions = people
    .filter((p) => p.id !== creatorId && !isExec(p) && !editorIds.includes(p.id))
    .map((p) => ({ value: p.id, label: p.name }));

  const splitValue = (value: string) => {
    const colon = value.indexOf(":");
    return [value.slice(0, colon), value.slice(colon + 1)];
  };

  function invite(value: string) {
    const [kind, id] = splitValue(value);
    if (kind === "person") setPersonIds([...personIds, id]);
    else setInvitedDepartments([...invitedDepartments, { name: id }]);
  }

  function uninvite(value: string) {
    const [kind, id] = splitValue(value);
    if (kind === "person") setPersonIds(personIds.filter((other) => other !== id));
    else setInvitedDepartments(invitedDepartments.filter((d) => d.name !== id));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setFormError("Enter a title.");
    const isSameTime = start === editingEvent?.start && end === editingEvent?.end;
    if (!isSameTime && isBadEnd(start, end)) {
      return setFormError("The end time has to be after the start time.");
    }
    setFormError("");
    // The button says "anyway" while a conflict is showing.
    const overlap =
      !conflict && findOverlappingEvent(state, { date, start, end, location }, editingEvent?.id);
    if (overlap) return setConflict(overlap);

    const saved = await saveEvent(editingEvent?.id, {
      title: title.trim(),
      type,
      departments,
      date,
      start,
      end,
      location,
      personIds,
      invitedDepartments,
      editorIds,
    });
    if (!saved) return; // keep the form open with what was typed
    onSaved?.(date);
    onClose();
  }

  const error = formError || saveError;
  const saveText = editingEvent ? "Save changes" : "Create event";
  const anywayText = editingEvent ? "Save anyway" : "Create anyway";

  return (
    <div className={styles.backdrop} onClick={isSaving ? undefined : onClose}>
      <form
        className={styles.panel}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        {...formProps}
      >
        <h2>{editingEvent ? "Edit event" : "New event"}</h2>

        <div className={styles.field}>
          <label htmlFor="event-title">Title</label>
          <input
            {...fieldProps("event-title")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            pattern=".*\S.*" // not just spaces
            required
          />
          <FieldError id="event-title" errors={errors} />
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor="event-type">Type</label>
            <Select
              id="event-type"
              value={type}
              // Keep a type that was typed straight into the database.
              options={EVENT_TYPES.includes(type) ? EVENT_TYPES : [...EVENT_TYPES, type]}
              onChange={setType}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="event-location">Location</label>
            <Select
              id="event-location"
              value={location || NO_LOCATION}
              options={[...locations, NO_LOCATION]}
              onChange={(value) => change(setLocation)(value === NO_LOCATION ? "" : value)}
            />
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="event-department">Departments</label>
          <PickList
            id="event-department"
            items={departments.map((name) => ({ value: name, label: name }))}
            options={departmentOptions}
            addText="Add a department"
            emptyText={FULL_PRODUCTION}
            onAdd={(name) => setDepartments([...departments, name])}
            onRemove={(name) => setDepartments(departments.filter((other) => other !== name))}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="event-date">Date</label>
          <input
            {...fieldProps("event-date")}
            type="date"
            value={date}
            onChange={(e) => change(setDate)(e.target.value)}
            required
          />
          <FieldError id="event-date" errors={errors} />
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor="event-start">Start</label>
            <input
              {...fieldProps("event-start")}
              type="time"
              value={start}
              onChange={(e) => change(setStart)(e.target.value)}
              required
            />
            <FieldError id="event-start" errors={errors} />
          </div>
          <div className={styles.field}>
            <label htmlFor="event-end">End (optional)</label>
            <input
              {...fieldProps("event-end")}
              type="time"
              value={end}
              onChange={(e) => change(setEnd)(e.target.value)}
            />
            <FieldError id="event-end" errors={errors} />
          </div>
        </div>

        <p className={`${styles.hint} ${styles.zone}`}>
          Times are in {timeZoneName(state.timeZone)}.
          {end && end < start && " This ends the next day."}
        </p>

        <details className={styles.more} open={startOpen}>
          <summary>More options</summary>
          <div className={styles.field}>
            <label htmlFor="event-invite">Invitees</label>
            <PickList
              id="event-invite"
              items={invitees}
              options={[...peopleToInvite, ...departmentsToInvite]}
              addText="Invite a person or department"
              onAdd={invite}
              onRemove={uninvite}
            />
          </div>
          {canChooseEditors && (
            <div className={styles.field}>
              <label htmlFor="event-editor">Who else can edit</label>
              <p className={styles.hint}>
                {editingEvent ? "The creator" : "You"} and Exec can always edit. Invitees can’t,
                unless you add them here.
              </p>
              <PickList
                id="event-editor"
                items={editorIds.map((id) => ({ value: id, label: nameOf(id) }))}
                options={editorOptions}
                addText="Add a person"
                onAdd={(id) => setEditorIds([...editorIds, id])}
                onRemove={(id) => setEditorIds(editorIds.filter((other) => other !== id))}
              />
            </div>
          )}
        </details>

        {conflict && (
          <div className={styles.warning} role="alert">
            This overlaps <strong>{conflict.title}</strong> (
            {timeRange(conflict.start, conflict.end)}) already booked in {conflict.location}.
          </div>
        )}
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        <div className={styles.actions}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            {isSaving ? "Saving…" : conflict ? anywayText : saveText}
          </button>
        </div>
      </form>
    </div>
  );
}
