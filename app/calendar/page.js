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
import { UrgencyIcon } from "@/components/TodoDue";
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
import { shortTime, timeRange, toDateString, todoUrgency, useToday } from "@/lib/today";
import { timeZoneName } from "@/lib/timeZone";
import { useCheckedPreference } from "@/lib/usePreference";
import { useSessionState } from "@/lib/useSessionState";
import { todoHref, useRevealTodo } from "@/lib/useTodos";
import styles from "./page.module.css";

// Heights in pixels, which match the ones in page.module.css. DAY_ROOM is the
// space between a day's number and its time bar.
const DAY_ROOM = 128;
const EVENT_HEIGHT = 40;
const TODO_HEIGHT = 24;
const MORE_HEIGHT = 13;
const GAP = 4;
const MIN_PART_WIDTH = 4; // of an event on the time bar
// The time bar's height with one, two, three, or four rows of overlapping events.
const BAR_HEIGHTS = [6, 9, 11, 11];
const MAX_ROWS = BAR_HEIGHTS.length;

// On small screens, items are dots. A day with more than four only shows the
// first two and "+3". The CSS picks which limit applies.
const MAX_DOTS = 4;
const DOTS_WHEN_SHORTENED = 2;

// How many of a day's items fit as titles. Events come first. If they don't all
// fit, this leaves room for "+3 more" under the ones that do.
function countThatFit(eventCount, todoCount) {
  const heights = [
    ...Array(eventCount).fill(EVENT_HEIGHT),
    ...Array(todoCount).fill(TODO_HEIGHT),
  ];
  const total = heights.reduce((sum, height) => sum + height + GAP, 0);
  if (total - GAP <= DAY_ROOM) return heights.length;
  let used = MORE_HEIGHT;
  let shown = 0;
  while (used + heights[shown] + GAP <= DAY_ROOM) {
    used += heights[shown] + GAP;
    shown += 1;
  }
  return shown;
}

// The parts of a day's time bar, which runs from midnight to midnight, in percent.
// An event that ends the next day runs to the right edge. Events that overlap split
// the bar into rows, and `rows` is how many there are at that time. Each event gets
// its own part, until every row is taken. Then it joins the one in the last row.
// `events` must be in order of their start times.
function barParts(events) {
  const percent = (time) => ((time.slice(0, 2) * 60 + Number(time.slice(3))) / 1440) * 100;
  const parts = [];
  let group = []; // parts that overlap, directly or through another one
  let rowEnds = []; // when each of the group's rows is free again
  for (const event of events) {
    const { id, start, end } = event;
    const from = percent(start);
    const to = !end ? from : end <= start ? 100 : percent(end);
    // Without an end, it still takes up a moment, so two at once get two rows.
    const busyUntil = Math.max(to, from + 0.01);
    if (rowEnds.every((rowEnd) => rowEnd <= from)) {
      group = [];
      rowEnds = [];
    }
    const free = rowEnds.findIndex((rowEnd) => rowEnd <= from);
    if (free === -1 && rowEnds.length === MAX_ROWS) {
      const last = group.findLast((part) => part.row === MAX_ROWS - 1);
      last.events.push(event);
      if (to > last.from + last.length) {
        last.length = to - last.from;
        last.end = end || start;
      }
      rowEnds[last.row] = Math.max(rowEnds[last.row], busyUntil);
      continue;
    }
    const row = free === -1 ? rowEnds.length : free;
    rowEnds[row] = busyUntil;
    const part = { id, events: [event], start, end, from, length: to - from, row };
    group.push(part);
    for (const other of group) other.rows = rowEnds.length;
    parts.push(part);
  }
  return parts;
}

// An event's color, or a neutral one for a part with more than one type of event.
function partColor({ events }) {
  const isMixed = events.some((e) => e.type !== events[0].type);
  return isMixed ? "var(--ink-soft)" : typePillStyle(events[0].type).color;
}

// The part of a time bar that the mouse is on, or undefined. Parts can be tiny, so
// being a few pixels away counts too. Where rows overlap, it's the nearest row.
function partAt(parts, bar, mouse) {
  const box = bar.getBoundingClientRect();
  const x = mouse.clientX - box.left;
  const y = mouse.clientY - box.top;
  return parts
    .map((part) => {
      const left = Math.min((part.from / 100) * box.width, box.width - MIN_PART_WIDTH);
      const right = left + Math.max((part.length / 100) * box.width, MIN_PART_WIDTH);
      const middle = ((part.row + 0.5) / part.rows) * box.height;
      return { part, across: Math.max(left - x, x - right, 0), down: Math.abs(middle - y) };
    })
    .filter(({ across }) => across <= 3)
    .sort((a, b) => a.across - b.across || a.down - b.down)[0]?.part;
}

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
  // The event the mouse is on in a time bar, as { id, x }. x is where its tooltip goes.
  const [hovered, setHovered] = useState(null);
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
          {cells.map((date, cell) => {
            const events = eventsByDate.get(date) ?? [];
            const todos = todosByDate.get(date) ?? [];
            const count = events.length + todos.length;
            const shown = countThatFit(events.length, todos.length);
            const parts = barParts(events);
            const barRows = Math.max(1, ...parts.map((part) => part.rows));
            const hoveredPart = parts.find((part) => part.id === hovered?.id);
            const isHovered = (event) => Boolean(hoveredPart?.events.includes(event));
            return (
              <button
                type="button"
                aria-haspopup="dialog"
                aria-current={date === today ? "date" : undefined}
                className={`${styles.day} ${date === today ? styles.dayToday : ""} ${
                  date.slice(0, 7) === shownMonth ? "" : styles.dayOutside
                } ${count > MAX_DOTS ? styles.tooManyDots : ""}`}
                key={date}
                onClick={(e) => {
                  openedDay.current = e.currentTarget;
                  setHovered(null);
                  setOpenDate(date);
                }}
              >
                <span className={styles.dayNumber}>
                  {Number(date.slice(-2))}
                  {date === today && <span className={styles.todayBadge}>Today</span>}
                </span>
                {events.map((e, i) => (
                  <span
                    className={`${styles.chip} ${styles.event} ${
                      i < shown ? "" : styles.noRoom
                    } ${isHovered(e) ? styles.highlighted : ""}`}
                    key={e.id}
                    style={typePillStyle(e.type)}
                  >
                    <span className={styles.chipRow}>
                      <span className={`${styles.chipLine} ${styles.chipTitle}`}>{e.title}</span>
                      <span className={styles.cornerTime} aria-hidden="true">
                        {shortTime(e.start)}
                      </span>
                    </span>{" "}
                    <span className={styles.forScreenReaders}>{timeRange(e.start, e.end)}</span>{" "}
                    <span className={styles.chipRow}>
                      <span className={`${styles.chipLine} ${styles.chipDetail}`}>{e.location}</span>
                      {e.end && (
                        <span className={styles.cornerTime} aria-hidden="true">
                          {shortTime(e.end)}
                        </span>
                      )}
                    </span>
                  </span>
                ))}
                {todos.map((t, i) => {
                  const urgency = todoUrgency(t, today);
                  return (
                    <span
                      className={`${styles.chip} ${styles.todo} ${
                        events.length + i < shown ? "" : styles.noRoom
                      }`}
                      key={t.id}
                      data-urgency={urgency}
                      style={dueDateStyle(t.priority)}
                      // A shortcut for the mouse. A link can't go inside a button, so
                      // the keyboard uses the one in the day's pop-up.
                      onClick={(e) => {
                        e.stopPropagation(); // don't open the day too
                        revealTodo(t);
                        router.push(todoHref(t));
                      }}
                    >
                      <span className={styles.chipLine}>
                        {urgency && (
                          <>
                            <UrgencyIcon urgency={urgency} className={styles.urgencyIcon} />
                            <span className={styles.forScreenReaders}>
                              {urgency === "overdue" ? "Overdue. " : "At risk. "}
                            </span>
                          </>
                        )}
                        Due: {t.title}
                      </span>
                    </span>
                  );
                })}
                {count > shown && (
                  <span
                    className={`${styles.moreTitles} ${
                      events.slice(shown).some(isHovered) ? styles.moreHighlighted : ""
                    }`}
                  >
                    +{count - shown} more
                  </span>
                )}
                {count > MAX_DOTS && (
                  <span className={styles.moreDots}>+{count - DOTS_WHEN_SHORTENED}</span>
                )}
                {events.length > 0 && (
                  <span
                    className={styles.timeBar}
                    style={{ height: BAR_HEIGHTS[barRows - 1] }}
                    aria-hidden="true"
                    onMouseMove={(e) => {
                      const bar = e.currentTarget;
                      const part = partAt(parts, bar, e);
                      if (part?.id === hovered?.id) return;
                      const middle = part && (part.from + part.length / 2) / 100;
                      setHovered(
                        part ? { id: part.id, x: bar.offsetLeft + middle * bar.offsetWidth } : null
                      );
                    }}
                    onMouseLeave={() => setHovered(null)}
                  >
                    {parts.map((part) => (
                      <span
                        className={`${styles.timeBarPart} ${
                          hoveredPart && part !== hoveredPart ? styles.timeBarPartFaded : ""
                        }`}
                        key={part.id}
                        style={{
                          left: `min(${part.from}%, 100% - ${MIN_PART_WIDTH}px)`,
                          minWidth: MIN_PART_WIDTH,
                          width: `${part.length}%`,
                          // Rows have 1px between them.
                          top: `calc((100% + 1px) / ${part.rows} * ${part.row})`,
                          height: `calc((100% + 1px) / ${part.rows} - 1px)`,
                          background: partColor(part),
                        }}
                      />
                    ))}
                  </span>
                )}
                {hoveredPart && (
                  <span
                    className={`${styles.tooltip} ${
                      { 0: styles.tooltipFirstColumn, 6: styles.tooltipLastColumn }[cell % 7] ?? ""
                    }`}
                    style={{ "--x": `${hovered.x}px` }}
                    aria-hidden="true" // the event's own text already has all of this
                  >
                    <strong>{timeRange(hoveredPart.start, hoveredPart.end)}</strong>
                    <span>{hoveredPart.events[0].title}</span>
                    {hoveredPart.events.length > 1 && (
                      <span>+{hoveredPart.events.length - 1} more</span>
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className={styles.hint}>
          Dots are events and rings are to-dos. Overdue and at-risk to-dos have a
          second ring. Choose a day to see its details.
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
