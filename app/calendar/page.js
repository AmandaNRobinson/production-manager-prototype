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
import { useToday } from "@/lib/today";
import { useSessionState } from "@/lib/useSessionState";
import styles from "./page.module.css";

function pad(n) {
  return String(n).padStart(2, "0");
}

function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1);
  const startWeekday = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${pad(month + 1)}-${pad(d)}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export default function CalendarPage() {
  const { state } = useAppState();
  const currentPerson = useCurrentPerson();
  const today = useToday();
  const [year, setYear] = useSessionState("calendar:year", Number(today.slice(0, 4)));
  const [month, setMonth] = useSessionState("calendar:month", Number(today.slice(5, 7)) - 1);
  const [departments, setDepartments] = useSessionState(
    "calendar:departments",
    defaultDepartmentFilter(currentPerson)
  );
  const [types, setTypes] = useSessionState("calendar:types", defaultTypeFilter(currentPerson));
  const typeOptions = [...allEventTypes(state).filter((t) => t !== "All types"), "To-dos"];
  const [showForm, setShowForm] = useState(false);

  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);

  const eventsByDate = useMemo(() => {
    const map = new Map();
    for (const e of state.events) {
      if (departments.length > 0 && !departments.includes(e.department)) continue;
      if (types.length > 0 && !types.includes(e.type)) continue;
      if (!map.has(e.date)) map.set(e.date, []);
      map.get(e.date).push(e);
    }
    return map;
  }, [state.events, departments, types]);

  const todosByDate = useMemo(() => {
    const map = new Map();
    if (types.length > 0 && !types.includes("To-dos")) return map;
    for (const t of state.todos) {
      if (departments.length > 0 && !departments.includes(t.department)) continue;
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
              options={eventDepartments(state)}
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
          {cells.map((date, i) =>
            date ? (
              <div
                className={`${styles.day} ${date === today ? styles.dayToday : ""}`}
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
            ) : (
              <div className={`${styles.day} ${styles.dayEmpty}`} key={`empty-${i}`} />
            )
          )}
        </div>
      </div>

      {showForm && (
        <EventForm
          defaultDate={
            `${year}-${pad(month + 1)}` === today.slice(0, 7)
              ? today
              : `${year}-${pad(month + 1)}-01`
          }
          onClose={() => setShowForm(false)}
        />
      )}
    </PageShell>
  );
}
