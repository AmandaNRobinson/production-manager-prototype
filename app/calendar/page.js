"use client";

import { useMemo, useState } from "react";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import EventForm from "@/components/EventForm";
import CheckboxFilter from "@/components/CheckboxFilter";
import {
  CAN_CHANGE_SCHEDULE,
  useAppState,
  useCurrentPerson,
  allEventTypes,
  eventDepartments,
  typePillStyle,
  priorityPillStyle,
  defaultDepartmentFilter,
  defaultTypeFilter,
} from "@/lib/state";
import { toDateString, useToday } from "@/lib/today";
import { useSessionState } from "@/lib/useSessionState";
import styles from "./page.module.css";

function pad(n) {
  return String(n).padStart(2, "0");
}

// Every date in the weeks the month touches, including the days of the
// neighboring months that fill out the first and last week.
function buildMonthGrid(year, month) {
  const startWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((startWeekday + daysInMonth) / 7) * 7;
  return Array.from({ length: cellCount }, (_, i) =>
    toDateString(new Date(year, month, 1 - startWeekday + i))
  );
}

export default function CalendarPage() {
  const { state } = useAppState();
  const currentPerson = useCurrentPerson();
  const today = useToday();
  const [year, setYear] = useSessionState("calendar:year", Number(today.slice(0, 4)));
  const [month, setMonth] = useSessionState("calendar:month", Number(today.slice(5, 7)) - 1);
  const departmentOptions = eventDepartments(state);
  const typeOptions = [...allEventTypes(state).filter((t) => t !== "All types"), "To-dos"];
  const [departments, setDepartments] = useSessionState(
    "calendar:departments",
    defaultDepartmentFilter(currentPerson, departmentOptions)
  );
  const [types, setTypes] = useSessionState(
    "calendar:types",
    defaultTypeFilter(currentPerson, typeOptions)
  );
  const [showForm, setShowForm] = useState(false);

  const shownMonth = `${year}-${pad(month + 1)}`;
  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);

  const eventsByDate = useMemo(() => {
    const map = new Map();
    for (const e of state.events) {
      if (!departments.includes(e.department)) continue;
      if (!types.includes(e.type)) continue;
      if (!map.has(e.date)) map.set(e.date, []);
      map.get(e.date).push(e);
    }
    return map;
  }, [state.events, departments, types]);

  const todosByDate = useMemo(() => {
    const map = new Map();
    if (!types.includes("To-dos")) return map;
    for (const t of state.todos) {
      if (!departments.includes(t.department)) continue;
      if (!map.has(t.dueDate)) map.set(t.dueDate, []);
      map.get(t.dueDate).push(t);
    }
    return map;
  }, [state.todos, departments, types]);

  function goPrev() {
    const d = new Date(year, month - 1, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }
  function goNext() {
    const d = new Date(year, month + 1, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }

  const monthLabel = new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <PageShell page="Calendar">
      <PageHeader
        title="Calendar"
        subtitle="Production events and to-do due dates, by month."
        action={
          CAN_CHANGE_SCHEDULE && (
            <button className="btn btn-primary" onClick={() => setShowForm(true)}>
              + Create event
            </button>
          )
        }
      />

      <div className={styles.calendarCard}>
        <div className={styles.calHead}>
          <h2>{monthLabel}</h2>
          <div className={styles.navBtns}>
            <CheckboxFilter
              noun="departments"
              options={departmentOptions}
              selected={departments}
              onChange={setDepartments}
            />
            <CheckboxFilter
              noun="types"
              options={typeOptions}
              selected={types}
              onChange={setTypes}
            />
            <button className="btn btn-secondary" onClick={goPrev}>
              ← Previous
            </button>
            <button className="btn btn-secondary" onClick={goNext}>
              Next →
            </button>
          </div>
        </div>

        <div className={styles.weekdays}>
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div className={styles.weekday} key={d}>
              {d}
            </div>
          ))}
        </div>

        <div className={styles.grid}>
          {cells.map((date) => (
            <div
              className={`${styles.day} ${date === today ? styles.dayToday : ""} ${
                date.slice(0, 7) === shownMonth ? "" : styles.dayOutside
              }`}
              key={date}
            >
              <div className={styles.dayNumber}>
                {Number(date.slice(-2))}
                {date === today && <span className={styles.todayBadge}>Today</span>}
              </div>
              {(eventsByDate.get(date) ?? [])
                .sort((a, b) => a.start.localeCompare(b.start))
                .map((e) => (
                  <div className={styles.chip} key={e.id} style={typePillStyle(e.type)}>
                    {e.start} {e.title}
                  </div>
                ))}
              {(todosByDate.get(date) ?? []).map((t) => (
                <div className={styles.chip} key={t.id} style={priorityPillStyle(t.priority)}>
                  Due: {t.title}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {showForm && (
        <EventForm
          defaultDate={
            shownMonth === today.slice(0, 7) ? today : `${shownMonth}-01`
          }
          onClose={() => setShowForm(false)}
        />
      )}
    </PageShell>
  );
}
