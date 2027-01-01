"use client";

import Link from "next/link";
import { useEffect } from "react";
import {
  assigneeNames,
  CAN_CHANGE_SCHEDULE,
  eventTags,
  inviteeNames,
  priorityPillStyle,
  todoTags,
  typePillStyle,
  useAppState,
  useCurrentPerson,
} from "@/lib/state";
import { timeRange, todoUrgency, useToday } from "@/lib/today";
import { useDeleteEvent } from "@/lib/useEvents";
import { todoHref, useRevealTodo } from "@/lib/useTodos";
import type { CalendarEvent, Todo } from "@/lib/types";
import DepartmentPill from "./DepartmentPill";
import { IconPencil, IconTrash } from "./icons";
import { TodoDueDate } from "./TodoDue";
import { TodoStatusPill } from "./TodoStatus";
import modal from "./EventForm.module.css";
import styles from "./DayView.module.css";

type DayViewProps = {
  date: string;
  isToday: boolean;
  events: CalendarEvent[];
  todos: Todo[];
  onEdit: (event: CalendarEvent) => void;
  onClose: () => void;
};

// A pop-up with the details of one day on the calendar. `events` and `todos`
// are the ones the calendar shows that day, so its filters apply here too.
// `onEdit` gets the event to change.
export default function DayView({ date, isToday, events, todos, onEdit, onClose }: DayViewProps) {
  const { state } = useAppState();
  const currentPerson = useCurrentPerson();
  const revealTodo = useRevealTodo();
  const today = useToday();
  const { deleteEvent, isDeleting, deleteError } = useDeleteEvent();

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const dateLabel = new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div className={modal.backdrop} onClick={onClose}>
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-view-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.heading}>
          <h2 id="day-view-title">{dateLabel}</h2>
          {isToday && <span className={styles.todayBadge}>Today</span>}
        </div>

        {deleteError && (
          <p className="error-message" role="alert">
            {deleteError}
          </p>
        )}

        {events.length === 0 && todos.length === 0 && (
          <p className={styles.empty}>No events or to-dos match your filters.</p>
        )}

        {events.length > 0 && (
          <section className={styles.section}>
            <h3>Events</h3>
            <ul className={styles.list}>
              {events.map((e) => {
                const { background, color } = typePillStyle(e.type);
                return (
                  <li
                    className={styles.item}
                    key={e.id}
                    style={{ background, borderLeftColor: color }}
                  >
                    {CAN_CHANGE_SCHEDULE && e.canEdit && (
                      <div className={styles.itemActions}>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => onEdit(e)}
                          disabled={isDeleting(e.id)}
                          aria-label={`Edit ${e.title}`}
                        >
                          <IconPencil width={15} height={15} />
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => deleteEvent(e)}
                          disabled={isDeleting(e.id)}
                          aria-label={`Delete ${e.title}`}
                        >
                          <IconTrash width={15} height={15} />
                        </button>
                      </div>
                    )}
                    <div className={styles.time}>{timeRange(e.start, e.end)}</div>
                    <div className={styles.title}>{e.title}</div>
                    {e.location && <div className={styles.detail}>{e.location}</div>}
                    {inviteeNames(state, e) && (
                      <div className={styles.detail}>Invited: {inviteeNames(state, e)}</div>
                    )}
                    <div className={styles.pills}>
                      <span
                        className="pill"
                        style={{ background: color, color: "var(--on-accent)" }}
                      >
                        {e.type}
                      </span>
                      {eventTags(e).map((d) => (
                        <DepartmentPill key={d} department={d} />
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {todos.length > 0 && (
          <section className={styles.section}>
            <h3>To-dos due</h3>
            <ul className={styles.list}>
              {todos.map((t) => (
                <li key={t.id}>
                  <Link
                    href={todoHref(t)}
                    className={`${styles.item} ${styles.todo}`}
                    data-urgency={todoUrgency(t, today)}
                    onClick={() => revealTodo(t)}
                  >
                    <div className={styles.title}>{t.title}</div>
                    <div className={styles.detail}>
                      Assigned to {assigneeNames(state, t)}
                    </div>
                    <div className={styles.pills}>
                      {todoUrgency(t, today) && <TodoDueDate todo={t} today={today} />}
                      <span className="pill" style={priorityPillStyle(t.priority)}>
                        {t.priority} priority
                      </span>
                      {todoTags(state, t, currentPerson.id).map((d) => (
                        <DepartmentPill key={d} department={d} />
                      ))}
                      <TodoStatusPill status={t.status} solid />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className={modal.actions}>
          <button type="button" className="btn btn-secondary" onClick={onClose} autoFocus>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
