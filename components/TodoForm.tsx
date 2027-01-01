"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { PRIORITIES, activePeople, personName, useAppState, useCurrentPerson } from "@/lib/state";
import { getToday } from "@/lib/today";
import { useSaveTodo } from "@/lib/useTodos";
import { useFieldErrors } from "@/lib/useFieldErrors";
import type { Assignee, DepartmentGroup, Person, SelectOption, Todo } from "@/lib/types";
import FieldError from "./FieldError";
import { IconXmark } from "./icons";
import Select from "./Select";
import documentStyles from "./DocumentForm.module.css";
import styles from "./EventForm.module.css";
import todoStyles from "./TodoForm.module.css";

// The menus need text, so this stands for a blank role.
const ANY_ROLE = "any";

type RoleSelectProps = {
  label?: string;
  person: Person;
  roleId: string | null;
  onChange: (roleId: string | null) => void;
  className?: string;
  id?: string;
};

// Which of someone's roles a to-do is for. Only for people with more than one.
function RoleSelect({ label, person, roleId, onChange, className, id }: RoleSelectProps) {
  return (
    <Select
      id={id}
      label={label}
      className={className}
      value={roleId ?? ANY_ROLE}
      options={[
        ...person.roles.map((r) => ({ value: r.id, label: r.title })),
        { value: ANY_ROLE, label: "Any role" },
      ]}
      onChange={(value) => onChange(value === ANY_ROLE ? null : value)}
    />
  );
}

// A new assignment starts on the person's first role.
function assignTo(person: Person): Assignee {
  return { personId: person.id, roleId: person.roles[0]?.id ?? null };
}

type TodoFormProps = {
  editingTodo?: Todo;
  onClose: () => void;
};

// Adds a to-do, or edits `editingTodo`.
export default function TodoForm({ editingTodo, onClose }: TodoFormProps) {
  const { state } = useAppState();
  const currentPerson = useCurrentPerson();
  const { saveTodo, isSaving, saveError } = useSaveTodo();

  const [title, setTitle] = useState(editingTodo?.title ?? "");
  const [assignees, setAssignees] = useState(
    () => editingTodo?.assignees ?? [assignTo(currentPerson)]
  );
  const [assignedDepartments, setAssignedDepartments] = useState<DepartmentGroup[]>(
    editingTodo?.assignedDepartments ?? []
  );
  const [dueDate, setDueDate] = useState(() => editingTodo?.dueDate ?? getToday());
  const [priority, setPriority] = useState(editingTodo?.priority ?? "Medium");
  const [creatorRoleId, setCreatorRoleId] = useState(
    editingTodo ? editingTodo.creatorRoleId : (currentPerson.roles[0]?.id ?? null)
  );
  const [formError, setFormError] = useState("");
  const { errors, formProps, fieldProps } = useFieldErrors({
    "todo-title": "Enter a title.",
  });

  const findPerson = (id: string) => state.people.find((p) => p.id === id);
  const nameOf = (id: string) => personName(state, id) + (id === currentPerson.id ? " (me)" : "");
  // Only the creator can say which of their roles it's from.
  const isCreator = !editingTodo || editingTodo.createdBy === currentPerson.id;

  // Everyone who isn't assigned yet. Someone who has left can't be given
  // anything new, but keeps what they already have.
  const peopleOptions: SelectOption[] = activePeople(state)
    .filter((p) => !assignees.some((a) => a.personId === p.id))
    .map((p) => ({ value: `person:${p.id}`, label: nameOf(p.id) }));
  const departmentOptions = state.departments
    .filter((name) => !assignedDepartments.some((d) => d.name === name))
    .map((name) => ({ value: `department:${name}`, label: `${name} department` }));
  const lastPerson = peopleOptions.at(-1);
  if (lastPerson && departmentOptions.length > 0) lastPerson.dividerAfter = true;
  const addOptions = [...peopleOptions, ...departmentOptions];

  function add(value: string) {
    const kind = value.slice(0, value.indexOf(":"));
    const id = value.slice(value.indexOf(":") + 1);
    setFormError("");
    if (kind === "department") {
      setAssignedDepartments([...assignedDepartments, { name: id }]);
      return;
    }
    const person = findPerson(id);
    if (person) setAssignees([...assignees, assignTo(person)]);
  }

  function setRole(personId: string, roleId: string | null) {
    setAssignees(assignees.map((a) => (a.personId === personId ? { ...a, roleId } : a)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setFormError("Enter a title.");
    if (assignees.length + assignedDepartments.length === 0) {
      return setFormError("Assign it to at least one person or department.");
    }
    setFormError("");
    const saved = await saveTodo(editingTodo?.id, {
      title: title.trim(),
      priority,
      dueDate,
      creatorRoleId,
      assignees,
      assignedDepartments,
    });
    if (saved) onClose(); // if not, keep the form open with what was typed
  }

  const error = formError || saveError;

  return (
    <div className={styles.backdrop} onClick={isSaving ? undefined : onClose}>
      <form
        className={styles.panel}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        {...formProps}
      >
        <h2>{editingTodo ? "Edit to-do" : "New to-do"}</h2>

        <div className={styles.field}>
          <label htmlFor="todo-title">Title</label>
          <input
            {...fieldProps("todo-title")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Pick up fabric swatches"
            pattern=".*\S.*" // not just spaces
            required
          />
          <FieldError id="todo-title" errors={errors} />
        </div>

        <div className={styles.field}>
          <label htmlFor="todo-assign">Assigned to</label>
          <ul className={todoStyles.assigned}>
            {assignees.map((a) => {
              const person = findPerson(a.personId);
              return (
                <li key={a.personId}>
                  <span className={todoStyles.name}>{nameOf(a.personId)}</span>
                  {person && person.roles.length > 1 && (
                    <RoleSelect
                      label={`Role for ${person.name}`}
                      className={todoStyles.role}
                      person={person}
                      roleId={a.roleId}
                      onChange={(roleId) => setRole(a.personId, roleId)}
                    />
                  )}
                  <button
                    type="button"
                    className={documentStyles.removeColBtn}
                    onClick={() =>
                      setAssignees(assignees.filter((other) => other.personId !== a.personId))
                    }
                    aria-label={`Remove ${personName(state, a.personId)}`}
                  >
                    <IconXmark width={12} height={12} />
                  </button>
                </li>
              );
            })}
            {assignedDepartments.map((d) => (
              <li key={d.name}>
                <span className={todoStyles.name}>{d.name} department</span>
                <button
                  type="button"
                  className={documentStyles.removeColBtn}
                  onClick={() =>
                    setAssignedDepartments(
                      assignedDepartments.filter((other) => other.name !== d.name)
                    )
                  }
                  aria-label={`Remove ${d.name} department`}
                >
                  <IconXmark width={12} height={12} />
                </button>
              </li>
            ))}
          </ul>
          {addOptions.length > 0 && (
            <Select
              id="todo-assign"
              value="Add a person or department"
              options={addOptions}
              onChange={add}
            />
          )}
        </div>

        {isCreator && currentPerson.roles.length > 1 && (
          <div className={styles.field}>
            <label htmlFor="todo-creator-role">Assigning as</label>
            <RoleSelect
              id="todo-creator-role"
              person={currentPerson}
              roleId={creatorRoleId}
              onChange={setCreatorRoleId}
            />
          </div>
        )}

        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor="todo-due">Due date (optional)</label>
            <input
              {...fieldProps("todo-due")}
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
            <FieldError id="todo-due" errors={errors} />
          </div>
          <div className={styles.field}>
            <label htmlFor="todo-priority">Priority</label>
            <Select
              id="todo-priority"
              value={priority}
              options={PRIORITIES}
              onChange={setPriority}
            />
          </div>
        </div>

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={isSaving}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            {isSaving ? "Saving…" : editingTodo ? "Save changes" : "Create to-do"}
          </button>
        </div>
      </form>
    </div>
  );
}
