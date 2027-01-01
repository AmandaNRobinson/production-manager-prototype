"use client";

import { useMemo } from "react";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import DepartmentPill from "@/components/DepartmentPill";
import PageHeader from "@/components/PageHeader";
import Select from "@/components/Select";
import GuestBanner from "@/components/GuestBanner";
import StatusBanner from "@/components/StatusBanner";
import { TodoDueCounts, TodoDueDate } from "@/components/TodoDue";
import { TodoStatusButton } from "@/components/TodoStatus";
import TodoUndo from "@/components/TodoUndo";
import { IconDocument, IconLock } from "@/components/icons";
import type { ShowStage } from "@/lib/state";
import {
  IS_DEMO_PUBLIC,
  useAppState,
  useCurrentPerson,
  canCreateDocuments,
  canCreateTodos,
  eventDepartments,
  inDepartment,
  allEventTypes,
  departmentPillStyle,
  typePillStyle,
  personName,
  privateDocAudience,
  isAssignedTo,
  eventTags,
  openingNight,
  showStage,
  todoDepartments,
  todoTags,
} from "@/lib/state";
import { timeRange, toDateString, todoUrgency, useToday } from "@/lib/today";
import { timeZoneName } from "@/lib/timeZone";
import { usePreference, useTodoSort } from "@/lib/usePreference";
import { useSessionState } from "@/lib/useSessionState";
import { useChangeTodo } from "@/lib/useTodos";
import type { CalendarEvent, Priority } from "@/lib/types";
import styles from "./page.module.css";

function priorityPillClass(priority: Priority) {
  if (priority === "High") return "pill pill-high";
  if (priority === "Medium") return "pill pill-medium";
  return "pill pill-low";
}

function dayLabel(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00`);
  const weekday = d.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase();
  return `${weekday} ${d.getDate()}`;
}

// What the banner says at each stage of the show (see showStage).
const STAGE_MESSAGES: Record<ShowStage, string> = {
  rehearsal: "We’re in rehearsal.",
  openingWeek: "Opening week is here.",
  openingNight: "It’s opening night.",
  running: "The show is running.",
  closed: "The show has closed.",
};

function countdownLabel(days: number) {
  if (days < 0) return null;
  if (days === 0) return "Opening night is tonight";
  return `${days} ${days === 1 ? "day" : "days"} to places`;
}

export default function OverviewPage() {
  const { state } = useAppState();
  const currentPerson = useCurrentPerson();
  const today = useToday();
  const changes = useChangeTodo();
  const { changeStatus, isChanging, todoError } = changes;
  const departmentOptions = ["All departments", ...eventDepartments(state)];
  const [department, setDepartment] = usePreference(
    "overview:department",
    "All departments",
    departmentOptions
  );
  const [type, setType] = usePreference("overview:type", "All types", allEventTypes(state));

  // The calendar remembers the last month it showed, so switch it to this date's.
  const [, setCalendarYear] = useSessionState<number>("calendar:year");
  const [, setCalendarMonth] = useSessionState<number>("calendar:month");
  function showInCalendar(date: string) {
    setCalendarYear(Number(date.slice(0, 4)));
    setCalendarMonth(Number(date.slice(5, 7)) - 1);
  }

  const openingDate = openingNight(state); // this and the stage are undefined if no performance is scheduled
  const stage = showStage(state, today);
  const opening = new Date(`${openingDate}T00:00:00`);
  const openingLabel = opening.toLocaleDateString("en-US", { month: "long", day: "numeric" });
  const daysToOpening = Math.round(
    (opening.getTime() - new Date(`${today}T00:00:00`).getTime()) / 86400000
  );

  const documents = useMemo(
    () =>
      state.documents.filter((d) => inDepartment(d.department, department)),
    [state.documents, department]
  );

  const [todoSort] = useTodoSort(); // chosen on the To-do page
  const myTodos = useMemo(
    () =>
      state.todos
        .filter((t) => t.status !== "Done" && isAssignedTo(state, t, currentPerson.id))
        .filter(
          (t) => department === "All departments" || todoDepartments(state, t).includes(department)
        )
        .sort(todoSort.compare),
    [state, currentPerson.id, department, todoSort]
  );

  const eventsByDay = useMemo(() => {
    const oneWeekOut = new Date(`${today}T00:00:00`);
    oneWeekOut.setDate(oneWeekOut.getDate() + 6);
    const windowEnd = toDateString(oneWeekOut);
    const filtered = state.events
      .filter((e) => e.date >= today && e.date <= windowEnd)
      .filter((e) => department === "All departments" || eventTags(e).includes(department))
      .filter((e) => type === "All types" || e.type === type)
      .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const groups = new Map<string, CalendarEvent[]>();
    for (const e of filtered) {
      const group = groups.get(e.date);
      if (group) group.push(e);
      else groups.set(e.date, [e]);
    }
    return Array.from(groups.entries());
  }, [state, department, type, today]);

  return (
    <PageShell page="Overview">
      <PageHeader
        title={`Good afternoon, ${currentPerson.name}.`}
        subtitle="Production documents, your to-dos, and events for the next 7 days."
      />

      {IS_DEMO_PUBLIC && currentPerson.isGuest && <GuestBanner />}

      {stage && (
        <StatusBanner
          stage={stage}
          message={
            <>
              <strong>{STAGE_MESSAGES[stage]}</strong> Opening night{" "}
              {daysToOpening >= 0 ? "is" : "was"} {openingLabel}.
            </>
          }
          countdown={countdownLabel(daysToOpening)}
        />
      )}

      <div className={styles.grid}>
        <div className={`card ${styles.linkedCard}`}>
          <div className={styles.cardHead}>
            <h2>
              Production documents
              <span className={styles.countBadge}>{documents.length}</span>
            </h2>
            <div className={styles.headActions}>
              <div className={styles.aboveLink}>
                <Select
                  label="Filter by department"
                  small
                  value={department}
                  options={departmentOptions}
                  onChange={setDepartment}
                />
              </div>
              <Link href="/documents" className={`${styles.viewAll} ${styles.cardLink}`}>
                View all
              </Link>
            </div>
          </div>
          {documents.slice(0, 3).map((doc) => (
            <Link href={`/documents/${doc.id}`} key={doc.id} className={styles.docRow}>
              <div
                className={styles.docIcon}
                style={{ color: departmentPillStyle(doc.department).color }}
              >
                <IconDocument width={17} height={17} />
              </div>
              <div>
                <div className={styles.docTitle}>{doc.title}</div>
                <div className={styles.docMeta}>
                  <DepartmentPill department={doc.department} /> · {doc.entries.length} entries
                  {doc.publicPermission === "none" && (
                    <span
                      className={styles.docLock}
                      title={`Private — only visible to ${privateDocAudience(doc.department)}`}
                    >
                      <IconLock width={11} height={11} />
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
          {canCreateDocuments(currentPerson) && (
            <Link href="/documents" className={styles.newLink}>
              + New document
            </Link>
          )}
        </div>

        <div className={`card ${styles.linkedCard}`}>
          <div className={styles.cardHead}>
            <h2>
              My to-do list
              <span className={styles.countBadge}>{myTodos.length}</span>
              <span className={styles.dueCounts}>
                <TodoDueCounts todos={myTodos} today={today} />
              </span>
            </h2>
            <div className={styles.headActions}>
              <div className={styles.aboveLink}>
                <Select
                  label="Filter by department"
                  small
                  value={department}
                  options={departmentOptions}
                  onChange={setDepartment}
                />
              </div>
              <Link href="/todo" className={`${styles.viewAll} ${styles.cardLink}`}>
                View all
              </Link>
            </div>
          </div>
          {todoError && (
            <p className="error-message" role="alert">
              {todoError}
            </p>
          )}
          {myTodos.map((todo) => (
            <div
              className={styles.todoRow}
              key={todo.id}
              data-urgency={todoUrgency(todo, today)}
            >
              <TodoStatusButton
                todo={todo}
                onChange={changeStatus}
                saving={isChanging(todo.id)}
                className={styles.todoStatus}
              />
              <div className={styles.todoText}>
                <div className={styles.todoTitle}>{todo.title}</div>
                <div className={styles.todoMeta}>
                  <strong>{todo.status}</strong> · <TodoDueDate todo={todo} today={today} /> ·{" "}
                  {todo.createdBy === currentPerson.id
                    ? currentPerson.name
                    : `Requested by ${personName(state, todo.createdBy)}`}
                </div>
              </div>
              <div className={styles.tags}>
                {todoTags(state, todo, currentPerson.id).map((d) => (
                  <DepartmentPill key={d} department={d} />
                ))}
                <span className={priorityPillClass(todo.priority)}>{todo.priority}</span>
              </div>
            </div>
          ))}
          {myTodos.length === 0 && <p className={styles.docMeta}>Nothing due — enjoy it.</p>}
          {canCreateTodos(currentPerson) && (
            <Link href="/todo" className={styles.newLink}>
              + New to-do
            </Link>
          )}
        </div>
      </div>

      <div className={styles.eventsSection}>
        <div className={styles.cardHead}>
          <h2>Upcoming events</h2>
          <div className={styles.headActions}>
            <Select
              label="Filter by department"
              small
              value={department}
              options={departmentOptions}
              onChange={setDepartment}
            />
            <Select
              label="Filter by type"
              small
              value={type}
              options={allEventTypes(state)}
              onChange={setType}
            />
            <Link href="/calendar" className={styles.viewAll}>
              Open calendar
            </Link>
          </div>
        </div>
        {eventsByDay.length > 0 && (
          <p className={styles.docMeta}>Times are in {timeZoneName(state.timeZone)}.</p>
        )}
        {eventsByDay.length === 0 && (
          <p className={styles.docMeta}>No events in the next 7 days.</p>
        )}
        <div className={styles.eventsWeek}>
          {eventsByDay.map(([date, events]) => (
            <Link
              href="/calendar"
              className={styles.eventDay}
              key={date}
              onClick={() => showInCalendar(date)}
            >
              <div className={styles.eventDayLabel}>{dayLabel(date)}</div>
              {events.map((e) => (
                <div
                  className={styles.eventItem}
                  key={e.id}
                  style={{ background: typePillStyle(e.type).background }}
                >
                  <span
                    className="pill"
                    style={{ background: typePillStyle(e.type).color, color: "var(--on-accent)" }}
                  >
                    {e.type}
                  </span>
                  <strong>{e.title}</strong>
                  <div className={styles.eventMeta}>
                    {timeRange(e.start, e.end)}
                  </div>
                  <div className={styles.eventMeta}>{e.location}</div>
                </div>
              ))}
            </Link>
          ))}
        </div>
      </div>

      <TodoUndo changes={changes} />
    </PageShell>
  );
}
