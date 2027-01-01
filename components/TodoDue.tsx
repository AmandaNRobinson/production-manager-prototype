import type { ComponentProps } from "react";
import { dueDateLabel, todoUrgency, urgencyLabel } from "@/lib/today";
import type { Todo, Urgency } from "@/lib/types";
import { IconClock, IconWarning } from "./icons";
import styles from "./TodoDue.module.css";

// The icon for a to-do that's "overdue" or "atRisk" (see todoUrgency).
export function UrgencyIcon({
  urgency,
  ...props
}: { urgency: Urgency } & ComponentProps<typeof IconClock>) {
  const Icon = urgency === "overdue" ? IconWarning : IconClock;
  return <Icon width={11} height={11} aria-hidden="true" {...props} />;
}

// A to-do's due date. It's a colored label if the to-do is overdue or at risk of
// it, and plain text if not.
export function TodoDueDate({ todo, today }: { todo: Todo; today: string }) {
  const urgency = todoUrgency(todo, today);
  if (!urgency) return dueDateLabel(todo.dueDate);
  return (
    <span className={styles.label} data-urgency={urgency}>
      <UrgencyIcon urgency={urgency} />
      {urgencyLabel(todo, today)} · {dueDateLabel(todo.dueDate)}
    </span>
  );
}

// How many of the to-dos are overdue and at risk, for a list's heading. It leaves
// out any that are zero.
export function TodoDueCounts({ todos, today }: { todos: Todo[]; today: string }) {
  const count = (urgency: Urgency) => todos.filter((t) => todoUrgency(t, today) === urgency).length;
  const counts: { urgency: Urgency; number: number; words: string }[] = [
    { urgency: "overdue", number: count("overdue"), words: "overdue" },
    { urgency: "atRisk", number: count("atRisk"), words: "at risk" },
  ];
  const shown = counts.filter(({ number }) => number > 0);
  if (shown.length === 0) return null;

  return (
    <span className={styles.counts}>
      {shown.map(({ urgency, number, words }) => (
        <span className={styles.label} data-urgency={urgency} key={urgency}>
          <UrgencyIcon urgency={urgency} />
          {number} {words}
        </span>
      ))}
    </span>
  );
}
