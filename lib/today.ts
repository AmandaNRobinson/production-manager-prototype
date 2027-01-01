import { useEffect, useState } from "react";
import { useAppState } from "./state";
import { readTimeZoneChoice, toDateAndTime, zoneFor } from "./timeZone";
import type { Todo, Urgency } from "./types";

// Writes a date as "YYYY-MM-DD" in the viewer's own time zone. (toISOString()
// uses UTC, which is already tomorrow during a US evening.)
export function toDateString(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// Writes a stored "YYYY-MM-DD" date as "Dec 26".
export function shortDate(dateStr: string) {
  if (!dateStr) return "";
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

// Writes stored 24-hour times as "6:00 – 10:00 PM", or "10:00 AM – 3:00 PM" if
// one is in the morning and the other isn't. \u00a0 is a space that never wraps, so
// a narrow calendar day only breaks the line after the dash.
export function timeRange(start: string, end: string) {
  const [from, to] = [start, end].map((time) => {
    if (!time) return null;
    const [hours, minutes] = time.split(":");
    const hour = Number(hours);
    return { clock: `${hour % 12 || 12}:${minutes}`, half: hour < 12 ? "AM" : "PM" };
  });
  const full = (t: { clock: string; half: string }) => `${t.clock}\u00a0${t.half}`;
  if (!from || !to) return [from, to].filter((t) => t !== null).map(full).join("");
  return `${from.half === to.half ? from.clock : full(from)}\u00a0– ${full(to)}`;
}

// Writes a stored 24-hour time as "6p" or "6:30p", for the calendar's small days.
export function shortTime(time: string) {
  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  return `${hour % 12 || 12}${minutes === "00" ? "" : `:${minutes}`}${hour < 12 ? "a" : "p"}`;
}

// The same as shortDate, for a to-do, which may not have one.
export function dueDateLabel(dateStr: string) {
  return shortDate(dateStr) || "No due date";
}

// How many days from today until a stored date. It's negative if the date has passed.
// Both are read as UTC, where every day is 24 hours.
export function daysUntil(dateStr: string, today: string) {
  return (Date.parse(dateStr) - Date.parse(today)) / 86400000;
}

// How many days before its due date an unfinished to-do counts as at risk. Ones
// nobody has started get an earlier warning.
const AT_RISK_DAYS = { "To do": 3, "In progress": 1 };

// Whether a to-do is "overdue", "atRisk" of it, or neither (null).
export function todoUrgency(
  todo: Pick<Todo, "dueDate" | "status">,
  today: string
): Urgency | null {
  if (!todo.dueDate || todo.status === "Done") return null;
  const days = daysUntil(todo.dueDate, today);
  if (days < 0) return "overdue";
  return days <= AT_RISK_DAYS[todo.status] ? "atRisk" : null;
}

// Says when a to-do that's overdue or at risk is due, such as "Due tomorrow".
export function urgencyLabel(todo: Pick<Todo, "dueDate">, today: string) {
  const days = daysUntil(todo.dueDate, today);
  if (days < 0) return "Overdue";
  if (days === 0) return "Due today";
  return days === 1 ? "Due tomorrow" : `Due in ${days} days`;
}

// Today's date in the time zone the person chose, to match the events.
export function getToday(zone = zoneFor(readTimeZoneChoice())) {
  return toDateAndTime(Date.now(), zone).date;
}

// Today's date, kept current if the page is left open past midnight.
export function useToday() {
  const { timeZone } = useAppState().state;
  const [today, setToday] = useState(() => getToday(timeZone));

  useEffect(() => {
    const update = () => setToday(getToday(timeZone));
    update();
    const timer = setInterval(update, 60000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [timeZone]);

  return today;
}
