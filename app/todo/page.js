"use client";

import { useMemo, useState } from "react";
import PageShell from "@/components/PageShell";
import PageHeader from "@/components/PageHeader";
import Select from "@/components/Select";
import TodoForm from "@/components/TodoForm";
import { IconCheck, IconPencil, IconTrash } from "@/components/icons";
import {
  CAN_CHANGE_SCHEDULE,
  useAppState,
  useCurrentPerson,
  isExec,
  todoPeople,
  allDepartments,
  personName,
  personDepartment,
  departmentPillStyle,
  defaultOwnDepartmentFilter,
} from "@/lib/state";
import { shortDate } from "@/lib/today";
import { useSessionState } from "@/lib/useSessionState";
import styles from "./page.module.css";

function priorityPillClass(priority) {
  if (priority === "High") return "pill pill-high";
  if (priority === "Medium") return "pill pill-medium";
  return "pill pill-low";
}

function TodoGroup({ title, todos, metaFor, dispatch, emptyText, onEdit, onDelete }) {
  return (
    <div className={styles.listCard}>
      <div className={styles.listHead}>
        <h2>{title}</h2>
        <span className="pill" style={{ background: "var(--surface)" }}>
          {todos.length} tasks
        </span>
      </div>

      {todos.map((t) => (
        <div className={styles.row} key={t.id}>
          <div className={styles.topLine}>
            {CAN_CHANGE_SCHEDULE && (
              <button
                type="button"
                className={`${styles.checkbox} ${t.done ? styles.checked : ""}`}
                onClick={() => dispatch({ type: "TOGGLE_TODO", todoId: t.id })}
                aria-label={`Complete ${t.title}`}
              >
                {t.done && <IconCheck width={18} height={18} />}
              </button>
            )}
            <div className={`${styles.title} ${t.done ? styles.done : ""}`}>{t.title}</div>
            <div className={styles.tags}>
              <span className="pill" style={departmentPillStyle(t.department)}>
                {t.department}
              </span>
              <span className={priorityPillClass(t.priority)}>{t.priority}</span>
            </div>
            {CAN_CHANGE_SCHEDULE && (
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
                  onClick={() => onDelete(t)}
                  aria-label={`Delete ${t.title}`}
                >
                  <IconTrash width={15} height={15} />
                </button>
              </div>
            )}
          </div>
          <div className={`${styles.meta} ${CAN_CHANGE_SCHEDULE ? styles.metaIndent : ""}`}>
            {metaFor(t)} · {shortDate(t.dueDate)}
          </div>
        </div>
      ))}
      {todos.length === 0 && <div className={styles.empty}>{emptyText}</div>}
    </div>
  );
}

function defaultViewingPersonId(currentPerson, people) {
  // Everyone listed, Exec included, starts out seeing their own list first; the
  // "All people" option (offered to Exec) is an explicit switch, not a
  // default. Guests and new accounts aren't listed, so they start on Miss
  // Scarlet's.
  const person =
    people.find((p) => p.id === currentPerson.id) ??
    people.find((p) => p.userName === "scarlet") ??
    people[0];
  return person?.id;
}

export default function TodoPage() {
  const { state, dispatch } = useAppState();
  const currentPerson = useCurrentPerson();
  const people = todoPeople(state);
  const peopleIds = people.map((p) => p.id);
  const [viewingPersonId, setViewingPersonId] = useSessionState(
    "todo:person",
    defaultViewingPersonId(currentPerson, people),
    isExec(currentPerson) ? ["all", ...peopleIds] : peopleIds
  );
  const [department, setDepartment] = useSessionState(
    "todo:department",
    departmentFor(viewingPersonId),
    allDepartments(state)
  );
  const [form, setForm] = useState(null); // null | "todo" | "meeting"
  const [editingTodo, setEditingTodo] = useState(null);

  // The department each person's list starts on.
  function departmentFor(personId) {
    return defaultOwnDepartmentFilter(state.people.find((p) => p.id === personId));
  }

  function viewPerson(personId) {
    setViewingPersonId(personId);
    setDepartment(departmentFor(personId));
  }

  const viewingAll = viewingPersonId === "all";
  const personOptions = people.map((p) => ({ value: p.id, label: personName(state, p.id) }));
  if (isExec(currentPerson)) personOptions.unshift({ value: "all", label: "All people" });

  const todos = useMemo(
    () =>
      state.todos
        .filter(
          (t) =>
            viewingAll || t.assigneeId === viewingPersonId || t.createdBy === viewingPersonId
        )
        .filter((t) => department === "All departments" || t.department === department)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [state.todos, viewingPersonId, viewingAll, department]
  );

  const selfAssigned = useMemo(
    () => todos.filter((t) => t.createdBy === t.assigneeId),
    [todos]
  );
  const fromOthers = useMemo(
    () => todos.filter((t) => t.assigneeId === viewingPersonId && t.createdBy !== t.assigneeId),
    [todos, viewingPersonId]
  );
  const toOthers = useMemo(
    () => todos.filter((t) => t.createdBy === viewingPersonId && t.assigneeId !== viewingPersonId),
    [todos, viewingPersonId]
  );

  const viewingName = viewingAll ? "everyone" : personName(state, viewingPersonId);

  function handleDelete(t) {
    if (window.confirm(`Delete "${t.title}"?`)) {
      dispatch({ type: "DELETE_TODO", todoId: t.id });
    }
  }

  return (
    <PageShell page="To-do list">
      <PageHeader
        title="To-do list"
        subtitle="Personal tasks and requests to and from teammates."
        action={
          CAN_CHANGE_SCHEDULE && (
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-secondary" onClick={() => setForm("meeting")}>
                + Request meeting
              </button>
              <button className="btn btn-primary" onClick={() => setForm("todo")}>
                + Add to-do
              </button>
            </div>
          )
        }
      />

      <div className={styles.toolbar}>
        <h2>{viewingAll ? "All to-dos" : `Assigned to ${viewingName}`}</h2>
        <div className={styles.headActions}>
          <Select
            label="Filter by department"
            value={department}
            options={allDepartments(state)}
            onChange={setDepartment}
          />
          <Select
            label="Whose to-dos to show"
            value={viewingPersonId}
            options={personOptions}
            onChange={viewPerson}
          />
        </div>
      </div>

      {viewingAll ? (
        <TodoGroup
          title="All to-dos"
          todos={todos}
          metaFor={(t) =>
            t.createdBy === t.assigneeId
              ? personName(state, t.assigneeId)
              : `${personName(state, t.assigneeId)} · requested by ${personName(state, t.createdBy)}`
          }
          dispatch={dispatch}
          emptyText="Nothing on anyone's list yet."
          onEdit={setEditingTodo}
          onDelete={handleDelete}
        />
      ) : (
        <>
          <TodoGroup
            title="Self-assigned"
            todos={selfAssigned}
            metaFor={() => viewingName}
            dispatch={dispatch}
            emptyText="Nothing self-assigned yet."
            onEdit={setEditingTodo}
            onDelete={handleDelete}
          />

          <div className={styles.groupGap} />

          <TodoGroup
            title="Assigned by others"
            todos={fromOthers}
            metaFor={(t) =>
              `Requested by ${personName(state, t.createdBy)} · ${personDepartment(state, t.createdBy)}`
            }
            dispatch={dispatch}
            emptyText="No requests from teammates yet."
            onEdit={setEditingTodo}
            onDelete={handleDelete}
          />

          <div className={styles.groupGap} />

          <TodoGroup
            title="Assigned to others"
            todos={toOthers}
            metaFor={(t) => `Assigned to ${personName(state, t.assigneeId)}`}
            dispatch={dispatch}
            emptyText={`Nothing ${viewingName} has handed off yet.`}
            onEdit={setEditingTodo}
            onDelete={handleDelete}
          />
        </>
      )}

      {form && <TodoForm meeting={form === "meeting"} onClose={() => setForm(null)} />}
      {editingTodo && (
        <TodoForm editingTodo={editingTodo} onClose={() => setEditingTodo(null)} />
      )}
    </PageShell>
  );
}
