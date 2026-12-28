"use client";

import { useState } from "react";
import { useAppState, findOverlappingEvent, spaceName, eventDepartments } from "@/lib/state";
import { getToday, timeRange } from "@/lib/today";
import Select from "./Select";
import styles from "./EventForm.module.css";

const TYPES = ["Rehearsal", "Meeting", "Crew call", "Performance", "Deadline"];

export default function EventForm({ defaultDate, onClose }) {
  const { state, dispatch } = useAppState();
  const [title, setTitle] = useState("");
  const [type, setType] = useState(TYPES[0]);
  const departments = eventDepartments(state);
  const [department, setDepartment] = useState(departments[0]);
  const [date, setDate] = useState(() => defaultDate || getToday());
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("11:00");
  const [spaceId, setSpaceId] = useState(state.spaces[0]?.id ?? "");
  const [conflict, setConflict] = useState(null);

  function buildCandidate() {
    return { title, type, department, date, start, end, spaceId };
  }

  function create(candidate) {
    dispatch({
      type: "ADD_EVENT",
      event: { id: `e-${Date.now()}`, ...candidate },
    });
    onClose();
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const candidate = buildCandidate();
    const overlap = findOverlappingEvent(state, candidate);
    if (overlap) {
      setConflict(overlap);
      return;
    }
    create(candidate);
  }

  function createAnyway() {
    create(buildCandidate());
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <form className={styles.panel} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h2>Create event</h2>

        {conflict && (
          <div className={styles.warning}>
            This overlaps <strong>{conflict.title}</strong> (
            {timeRange(conflict.start, conflict.end)}) already booked in {spaceName(state, conflict.spaceId)}.
          </div>
        )}

        <div className={styles.field}>
          <label>Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label>Type</label>
            <Select label="Type" value={type} options={TYPES} onChange={setType} />
          </div>
          <div className={styles.field}>
            <label>Department</label>
            <Select
              label="Department"
              value={department}
              options={departments}
              onChange={setDepartment}
            />
          </div>
        </div>

        <div className={styles.field}>
          <label>Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label>Start</label>
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className={styles.field}>
            <label>End</label>
            <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>

        <div className={styles.field}>
          <label>Space</label>
          <Select
            label="Space"
            value={spaceId}
            options={state.spaces.map((s) => ({ value: s.id, label: s.name }))}
            onChange={setSpaceId}
          />
        </div>

        <div className={styles.actions}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          {conflict ? (
            <button type="button" className="btn btn-primary" onClick={createAnyway}>
              Create anyway
            </button>
          ) : (
            <button type="submit" className="btn btn-primary">
              Create event
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
