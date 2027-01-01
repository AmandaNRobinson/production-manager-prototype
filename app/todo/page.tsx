"use client";

import { useEffect, useMemo, useState } from "react";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import Select from "@/components/Select";
import TodoForm from "@/components/TodoForm";
import { TodoDueCounts, TodoDueDate } from "@/components/TodoDue";
import { TodoStatusButton, TodoStatusPill } from "@/components/TodoStatus";
import { IconPencil, IconTrash } from "@/components/icons";
import {
  CAN_CHANGE_TODOS,
  TODO_SORTS,
  canCreateTodos,
  useAppState,
  useCurrentPerson,
  isExec,
  todoPeople,
  allDepartments,
  personName,
  personDepartment,
  defaultOwnDepartmentFilter,
  isSelfAssigned,
  isAssignedTo,
  todoDepartments,
  todoTags,
  assigneeNames,
} from "@/lib/state";
import { todoUrgency, useToday } from "@/lib/today";
import { usePreference, useTodoSort } from "@/lib/usePreference";
import { useSessionState } from "@/lib/useSessionState";
import { useChangeTodo } from "@/lib/useTodos";
import type { Person, Priority, SelectOption, Todo } from "@/lib/types";
import styles from "./page.module.css";
import DepartmentPill from "@/components/DepartmentPill";

function priorityPillClass(priority: Priority) {
  if (priority === "High") return "pill pill-high";
  if (priority === "Medium") return "pill pill-medium";
  return "pill pill-low";
}

type TodoGroupProps = {
  title: string;
  todos: Todo[];
  metaFor: (todo: Todo) => string;
  emptyText: string;
  onEdit: (todo: Todo) => void;
  changes: ReturnType<typeof useChangeTodo>;
  viewerId: string;
};

function TodoGroup({
  title,
  todos,
  metaFor,
  emptyText,
  onEdit,
  changes,
  viewerId,
}: TodoGroupProps) {
  const { state } = useAppState();
  const today = useToday();
  const { changeStatus, deleteTodo, isChanging } = changes; // from useChangeTodo

  return (
    <div className={styles.listCard}>
      <div className={styles.listHead}>
        <h2>{title}</h2>
        <div className={styles.counts}>
          <TodoDueCounts todos={todos} today={today} />
          <span className="pill" style={{ background: "var(--surface)" }}>
            {todos.length} tasks
          </span>
        </div>
      </div>

      {todos.map((t) => (
        <div
          className={styles.row}
          key={t.id}
          id={`todo-${t.id}`}
          data-urgency={todoUrgency(t, today)}
        >
          <div className={styles.topLine}>
            <TodoStatusButton
              todo={t}
              onChange={changeStatus}
              saving={isChanging(t.id)}
              className={styles.statusButton}
            />
            <div className={`${styles.title} ${t.status === "Done" ? styles.done : ""}`}>
              {t.title}
            </div>
            <div className={styles.tags}>
              {todoTags(state, t, viewerId).map((d) => (
                <DepartmentPill key={d} department={d} />
              ))}
              <span className={priorityPillClass(t.priority)}>{t.priority}</span>
            </div>
            <div className={styles.status}>
              <TodoStatusPill status={t.status} />
            </div>
            {CAN_CHANGE_TODOS && t.canEdit && (
              <div className={styles.actionsCol}>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => onEdit(t)}
                  aria-label={`Edit ${t.title}`}
                >
                  <IconPencil width={15} height={15} />
                </button>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => deleteTodo(t)}
                  disabled={isChanging(t.id)}
                  aria-label={`Delete ${t.title}`}
                >
                  <IconTrash width={15} height={15} />
                </button>
              </div>
            )}
          </div>
          <div className={styles.meta}>
            {metaFor(t)} · <TodoDueDate todo={t} today={today} />
          </div>
        </div>
      ))}
      {todos.length === 0 && <div className={styles.empty}>{emptyText}</div>}
    </div>
  );
}

function defaultViewingPersonId(currentPerson: Person, people: Person[]) {
  // Everyone listed, Exec included, starts out seeing their own list first; the
  // "All people" option (offered to Exec) is an explicit switch, not a
  // default. Guests aren't listed, so they start on Miss Scarlet's.
  const person =
    people.find((p) => p.id === currentPerson.id) ??
    people.find((p) => p.userName === "scarlet") ??
    people[0];
  return person?.id ?? "";
}

export default function TodoPage() {
  const { state } = useAppState();
  const currentPerson = useCurrentPerson();
  const people = todoPeople(state);
  const peopleIds = people.map((p) => p.id);
  const [viewingPersonId, setViewingPersonId] = useSessionState(
    "todo:person",
    defaultViewingPersonId(currentPerson, people),
    isExec(currentPerson) ? ["all", ...peopleIds] : peopleIds
  );
  // Each person's list has its own, so looking at someone else's doesn't change
  // the filter on yours.
  const [savedDepartment, setSavedDepartment] = usePreference(
    `todo:department:${viewingPersonId}`,
    departmentFor(viewingPersonId),
    allDepartments(state)
  );
  // Coming from the calendar shows every department, until they choose a filter.
  const [showAllDepartments, setShowAllDepartments] = useSessionState(
    "todo:showAllDepartments",
    false
  );
  const department = showAllDepartments ? "All departments" : savedDepartment;
  const [sort, setSort] = useTodoSort();
  const [showForm, setShowForm] = useState(false);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);
  const changes = useChangeTodo();

  // Coming from the calendar, scroll to the to-do that was chosen and flash it.
  useEffect(() => {
    const row = document.getElementById(window.location.hash.slice(1));
    if (!row) return;
    row.scrollIntoView({ block: "center" });
    row.animate([{ background: "var(--flash-bg)" }, {}], { duration: 2000, easing: "ease-in" });
  }, []);

  // The department each person's list starts on.
  function departmentFor(personId: string) {
    return defaultOwnDepartmentFilter(state.people.find((p) => p.id === personId));
  }

  function viewPerson(personId: string) {
    setViewingPersonId(personId);
    setShowAllDepartments(false);
  }

  function chooseDepartment(choice: string) {
    setSavedDepartment(choice);
    setShowAllDepartments(false);
  }

  const viewingAll = viewingPersonId === "all";
  const personOptions: SelectOption[] = people.map((p) => ({
    value: p.id,
    label: personName(state, p.id),
  }));
  if (isExec(currentPerson)) personOptions.unshift({ value: "all", label: "All people" });

  const todos = useMemo(
    () =>
      state.todos
        .filter(
          (t) =>
            viewingAll || t.createdBy === viewingPersonId || isAssignedTo(state, t, viewingPersonId)
        )
        .filter((t) => department === "All departments" || todoDepartments(state, t).includes(department))
        .sort(sort.compare),
    [state, viewingPersonId, viewingAll, department, sort]
  );

  const selfAssigned = useMemo(
    () => todos.filter(isSelfAssigned),
    [todos]
  );
  const fromOthers = useMemo(
    () => todos.filter((t) => t.createdBy !== viewingPersonId && isAssignedTo(state, t, viewingPersonId)),
    [state, todos, viewingPersonId]
  );
  const toOthers = useMemo(
    () => todos.filter((t) => t.createdBy === viewingPersonId && !isSelfAssigned(t)),
    [todos, viewingPersonId]
  );

  const viewingName = viewingAll ? "everyone" : personName(state, viewingPersonId);

  return (
    <PageShell page="To-do list">
      <PageHeader
        title="To-do list"
        subtitle="Personal tasks and requests to and from teammates."
        action={
          canCreateTodos(currentPerson) && (
            <button className="btn btn-primary" onClick={() => setShowForm(true)}>
              + New to-do
            </button>
          )
        }
      />

      <div className={styles.toolbar}>
        <h2>{viewingAll ? "All to-dos" : `Assigned to ${viewingName}`}</h2>
        <div className={styles.headActions}>
          <Select
            label="Sort to-dos"
            value={sort.value}
            options={TODO_SORTS}
            onChange={setSort}
          />
          <Select
            label="Filter by department"
            value={department}
            options={allDepartments(state)}
            onChange={chooseDepartment}
          />
          <Select
            label="Whose to-dos to show"
            value={viewingPersonId}
            options={personOptions}
            onChange={viewPerson}
          />
        </div>
      </div>

      {changes.todoError && (
        <p className="error-message" role="alert">
          {changes.todoError}
        </p>
      )}

      {viewingAll ? (
        <TodoGroup
          title="All to-dos"
          todos={todos}
          metaFor={(t) =>
            isSelfAssigned(t)
              ? assigneeNames(state, t)
              : `${assigneeNames(state, t)} · requested by ${personName(state, t.createdBy)}`
          }
          emptyText="Nothing on anyone's list yet."
          onEdit={setEditingTodo}
          changes={changes}
          viewerId={viewingPersonId}
        />
      ) : (
        <>
          <TodoGroup
            title="Self-assigned"
            todos={selfAssigned}
            metaFor={() => viewingName}
            emptyText="Nothing self-assigned yet."
            onEdit={setEditingTodo}
            changes={changes}
            viewerId={viewingPersonId}
          />

          <div className={styles.groupGap} />

          <TodoGroup
            title="Assigned by others"
            todos={fromOthers}
            metaFor={(t) =>
              `Requested by ${personName(state, t.createdBy)} · ${personDepartment(state, t.createdBy)}`
            }
            emptyText="No requests from teammates yet."
            onEdit={setEditingTodo}
            changes={changes}
            viewerId={viewingPersonId}
          />

          <div className={styles.groupGap} />

          <TodoGroup
            title="Assigned to others"
            todos={toOthers}
            metaFor={(t) => `Assigned to ${assigneeNames(state, t)}`}
            emptyText={`Nothing ${viewingName} has handed off yet.`}
            onEdit={setEditingTodo}
            changes={changes}
            viewerId={viewingPersonId}
          />
        </>
      )}

      {showForm && <TodoForm onClose={() => setShowForm(false)} />}
      {editingTodo && (
        <TodoForm editingTodo={editingTodo} onClose={() => setEditingTodo(null)} />
      )}
    </PageShell>
  );
}
