"use client";

import { useState } from "react";
import {
  activePeople,
  useAppState,
  useCurrentPerson,
  allDepartments,
  personName,
  TODO_STATUSES,
} from "@/lib/state";
import { getToday } from "@/lib/today";
import Select from "./Select";
import styles from "./EventForm.module.css";

export default function TodoForm({ meeting, defaultAssigneeId, editingTodo, onClose }) {
  const { state, dispatch } = useAppState();
  const currentPerson = useCurrentPerson();
  // Someone who has left can't be given anything new, but can keep this one.
  const assignable = new Set([...activePeople(state).map((p) => p.id), editingTodo?.assigneeId]);
  const people = state.people.filter((p) => assignable.has(p.id));
  const personOptions = people.map((p) => ({
    value: p.id,
    label: personName(state, p.id) + (p.id === currentPerson.id ? " (me)" : ""),
  }));
  const departments = allDepartments(state).filter((d) => d !== "All departments");

  const [title, setTitle] = useState(editingTodo?.title ?? "");
  const [assigneeId, setAssigneeId] = useState(
    editingTodo?.assigneeId ?? defaultAssigneeId ?? currentPerson.id
  );
  const [dueDate, setDueDate] = useState(() => editingTodo?.dueDate ?? getToday());
  const [department, setDepartment] = useState(editingTodo?.department ?? departments[0] ?? "Exec");
  const [priority, setPriority] = useState(editingTodo?.priority ?? "Medium");

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingTodo) {
      dispatch({
        type: "UPDATE_TODO",
        todoId: editingTodo.id,
        patch: { title, assigneeId, dueDate, department, priority },
      });
    } else {
      dispatch({
        type: "ADD_TODO",
        todo: {
          id: `t-${Date.now()}`,
          title,
          assigneeId,
          dueDate,
          department,
          priority,
          status: TODO_STATUSES[0],
          createdBy: currentPerson.id,
        },
      });
    }
    onClose();
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <form className={styles.panel} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h2>{editingTodo ? "Edit to-do" : meeting ? "Request meeting" : "Add to-do"}</h2>

        <div className={styles.field}>
          <label>Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={meeting ? "e.g. Costumes / Lighting meeting" : "e.g. Pick up fabric swatches"}
            required
          />
        </div>

        <div className={styles.field}>
          <label>Assign to</label>
          <Select
            label="Assign to"
            value={assigneeId}
            options={personOptions}
            onChange={setAssigneeId}
          />
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label>Due date</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className={styles.field}>
            <label>Department</label>
            <Select
              label="Department"
              value={department}
              options={departments}
              onChange={setDepartment}
            />
          </div>
        </div>

        <div className={styles.field}>
          <label>Priority</label>
          <Select
            label="Priority"
            value={priority}
            options={["High", "Medium", "Low"]}
            onChange={setPriority}
          />
        </div>

        <div className={styles.actions}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {editingTodo ? "Save changes" : meeting ? "Send request" : "Add to-do"}
          </button>
        </div>
      </form>
    </div>
  );
}
