"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import EventForm from "@/components/EventForm";
import MeetingForm from "@/components/MeetingForm";
import DayView from "@/components/DayView";
import CheckboxFilter from "@/components/CheckboxFilter";
import MonthPicker from "@/components/MonthPicker";
import {
  canCreateEvents,
  canScheduleMeetings,
  useAppState,
  useCurrentPerson,
  allEventTypes,
  eventDepartments,
  eventTags,
  typePillStyle,
  dueDateStyle,
  defaultDepartmentFilter,
  defaultTypeFilter,
  todoDepartments,
} from "@/lib/state";
import { timeRange, toDateString, useToday } from "@/lib/today";
import { timeZoneName } from "@/lib/timeZone";
import { useCheckedPreference } from "@/lib/usePreference";
import { useSessionState } from "@/lib/useSessionState";
import { todoHref, useRevealTodo } from "@/lib/useTodos";
import styles from "./page.module.css";

// The most items a day has room for, as titles or as the dots on small screens.
// A day with more only shows the first two and "+3 more". The CSS picks which
// limit applies, and hides everything after those two. Events are taller than
// to-dos, so a day with two of them has no room for a third title.
const MAX_TITLES = 3;
const MAX_TITLES_WITH_TWO_EVENTS = 2;
const MAX_DOTS = 4;
const SHOWN_WHEN_SHORTENED = 2;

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
  const router = useRouter();
  const revealTodo = useRevealTodo();
  const today = useToday();
  const [year, setYear] = useSessionState("calendar:year", Number(today.slice(0, 4)));
  const [month, setMonth] = useSessionState("calendar:month", Number(today.slice(5, 7)) - 1);
  const departmentOptions = eventDepartments(state);
  const typeOptions = [...allEventTypes(state).filter((t) => t !== "All types"), "To-dos"];
  const [departments, setDepartments] = useCheckedPreference(
    "calendar:departments",
    defaultDepartmentFilter(currentPerson, departmentOptions),
    departmentOptions
  );
  const [types, setTypes] = useCheckedPreference(
    "calendar:types",
    defaultTypeFilter(currentPerson, typeOptions),
    typeOptions
  );
  const [form, setForm] = useState(null); // null | "event" | "meeting"
  const [editingEvent, setEditingEvent] = useState(null);
  const [openDate, setOpenDate] = useState(null);
  const openedDay = useRef(null); // the day's button, to go back to after closing

  const shownMonth = `${year}-${pad(month + 1)}`;
  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);

  const eventsByDate = useMemo(() => {
    const map = new Map();
    for (const e of state.events) {
      if (!eventTags(e).some((d) => departments.includes(d))) continue;
      if (!types.includes(e.type)) continue;
      if (!map.has(e.date)) map.set(e.date, []);
      map.get(e.date).push(e);
    }
    for (const events of map.values()) {
      events.sort((a, b) => a.start.localeCompare(b.start));
    }
    return map;
  }, [state, departments, types]);

  const todosByDate = useMemo(() => {
    const map = new Map();
    if (!types.includes("To-dos")) return map;
    for (const t of state.todos) {
      if (!t.dueDate) continue; // nowhere to show it
      if (!todoDepartments(state, t).some((d) => departments.includes(d))) continue;
      if (!map.has(t.dueDate)) map.set(t.dueDate, []);
      map.get(t.dueDate).push(t);
    }
    return map;
  }, [state, departments, types]);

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

  function showMonthOf(date) {
    setYear(Number(date.slice(0, 4)));
    setMonth(Number(date.slice(5, 7)) - 1);
  }

  // Saving can move an event to another day, so follow it there.
  function showEdited(date) {
    showMonthOf(date);
    setOpenDate(date);
  }

  function closeDay() {
    setOpenDate(null);
    openedDay.current?.focus();
  }

  const mayCreate = canCreateEvents(currentPerson);
  const mayMeet = canScheduleMeetings(currentPerson);
  const formDate = shownMonth === today.slice(0, 7) ? today : `${shownMonth}-01`;

  return (
    <PageShell page="Calendar">
      <PageHeader
        title="Calendar"
        subtitle="Production events and to-do due dates, by month."
        action={
          (mayMeet || mayCreate) && (
            <div style={{ display: "flex", gap: 10 }}>
              {mayMeet && (
                <button
                  className={`btn ${mayCreate ? "btn-secondary" : "btn-primary"}`}
                  onClick={() => setForm("meeting")}
                >
                  + Schedule meeting
                </button>
              )}
              {mayCreate && (
                <button className="btn btn-primary" onClick={() => setForm("event")}>
                  + New event
                </button>
              )}
            </div>
          )
        }
      />

      <div className={styles.calendarCard}>
        <div className={styles.calHead}>
          <MonthPicker
            year={year}
            month={month}
            today={today}
            onChange={(newYear, newMonth) => {
              setYear(newYear);
              setMonth(newMonth);
            }}
          />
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
          {cells.map((date) => {
            const events = eventsByDate.get(date) ?? [];
            const todos = todosByDate.get(date) ?? [];
            const count = events.length + todos.length;
            const maxTitles = events.length >= 2 ? MAX_TITLES_WITH_TWO_EVENTS : MAX_TITLES;
            return (
              <button
                type="button"
                aria-haspopup="dialog"
                aria-current={date === today ? "date" : undefined}
                className={`${styles.day} ${date === today ? styles.dayToday : ""} ${
                  date.slice(0, 7) === shownMonth ? "" : styles.dayOutside
                } ${count > maxTitles ? styles.tooManyTitles : ""} ${
                  count > MAX_DOTS ? styles.tooManyDots : ""
                }`}
                key={date}
                onClick={(e) => {
                  openedDay.current = e.currentTarget;
                  setOpenDate(date);
                }}
              >
                <span className={styles.dayNumber}>
                  {Number(date.slice(-2))}
                  {date === today && <span className={styles.todayBadge}>Today</span>}
                </span>
                {events.map((e) => (
                  <span
                    className={`${styles.chip} ${styles.event}`}
                    key={e.id}
                    style={typePillStyle(e.type)}
                  >
                    <span className={`${styles.chipLine} ${styles.chipTitle}`}>{e.title}</span>{" "}
                    {e.location && (
                      <span className={`${styles.chipLine} ${styles.chipDetail}`}>
                        {e.location}
                      </span>
                    )}{" "}
                    <span className={`${styles.chipLine} ${styles.chipDetail}`}>
                      {timeRange(e.start, e.end)}
                    </span>
                  </span>
                ))}
                {todos.map((t) => (
                  <span
                    className={`${styles.chip} ${styles.todo}`}
                    key={t.id}
                    style={dueDateStyle(t.priority)}
                    // A shortcut for the mouse. A link can't go inside a button, so
                    // the keyboard uses the one in the day's pop-up.
                    onClick={(e) => {
                      e.stopPropagation(); // don't open the day too
                      revealTodo(t);
                      router.push(todoHref(t));
                    }}
                  >
                    <span className={styles.chipLine}>Due: {t.title}</span>
                  </span>
                ))}
                {count > maxTitles && (
                  <span className={styles.more}>
                    +{count - SHOWN_WHEN_SHORTENED}
                    <span className={styles.moreWord}> more</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className={styles.hint}>
          Dots are events and rings are to-dos. Choose a day to see its details.
        </p>
        <p className={styles.zone}>
          Times are in {timeZoneName(state.timeZone)}.{" "}
          <Link href="/settings#time-zone">Change time zone</Link>
        </p>
      </div>

      {openDate && !editingEvent && (
        <DayView
          date={openDate}
          isToday={openDate === today}
          events={eventsByDate.get(openDate) ?? []}
          todos={todosByDate.get(openDate) ?? []}
          onEdit={setEditingEvent}
          onClose={closeDay}
        />
      )}

      {editingEvent && (
        <EventForm
          editingEvent={editingEvent}
          onSaved={showEdited}
          onClose={() => setEditingEvent(null)}
        />
      )}
      {form === "event" && (
        <EventForm defaultDate={formDate} onSaved={showMonthOf} onClose={() => setForm(null)} />
      )}
      {form === "meeting" && (
        <MeetingForm
          defaultDate={formDate}
          onScheduled={(event) => showMonthOf(event.date)}
          onClose={() => setForm(null)}
        />
      )}
    </PageShell>
  );
}
