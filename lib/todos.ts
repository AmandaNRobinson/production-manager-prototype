import { supabase } from "./supabase";
import type { Priority, Todo, TodoDetails, TodoStatus } from "./types";

const TODO_QUERY = `
  id, title, status, priority, due_date, creator_id, creator_role_id, can_edit,
  todo_user_assigned_to ( user_id, assignee_role_id ),
  todo_department_assigned_to (
    rank_id, rank ( rank_level ),
    production_department ( department ( department_name ) )
  )
`;

// One to-do, the way TODO_QUERY returns it.
type TodoRow = {
  id: number;
  title: string | null;
  status: TodoStatus;
  priority: Priority | null;
  due_date: string | null;
  creator_id: number;
  creator_role_id: number | null;
  can_edit: boolean;
  todo_user_assigned_to: { user_id: number; assignee_role_id: number | null }[];
  todo_department_assigned_to: {
    rank_id: number | null;
    rank: { rank_level: number } | null;
    production_department: { department: { department_name: string } };
  }[];
};

const toId = (id: number | null) => (id === null ? null : String(id));

function toTodo(row: TodoRow): Todo {
  return {
    id: String(row.id),
    title: row.title ?? "Untitled",
    status: row.status,
    priority: row.priority ?? "Low",
    dueDate: row.due_date ?? "",
    createdBy: String(row.creator_id),
    creatorRoleId: toId(row.creator_role_id),
    canEdit: row.can_edit,
    assignees: row.todo_user_assigned_to.map((a) => ({
      personId: String(a.user_id),
      roleId: toId(a.assignee_role_id),
    })),
    assignedDepartments: row.todo_department_assigned_to.map((d) => ({
      name: d.production_department.department.department_name,
      rankId: toId(d.rank_id),
      minLevel: d.rank?.rank_level ?? 0,
    })),
  };
}

export async function loadTodos(productionId: number) {
  const { data, error } = await supabase
    .from("todo")
    .select(TODO_QUERY)
    .eq("production_id", productionId)
    .order("id")
    .overrideTypes<TodoRow[], { merge: false }>();
  if (error) throw error;
  return data.map(toTodo);
}

// Loads one to-do, such as one that was just saved. Returns null if it's gone.
export async function loadTodo(todoId: string) {
  const { data, error } = await supabase
    .from("todo")
    .select(TODO_QUERY)
    .eq("id", todoId)
    .maybeSingle<TodoRow>(); // one object, or null if there isn't one
  if (error) throw error;
  return data && toTodo(data);
}

// Everyone a to-do is assigned to, the way the database functions expect it.
function assignments({
  assignees = [],
  assignedDepartments = [],
}: Pick<TodoDetails, "assignees" | "assignedDepartments">) {
  return {
    p_people: assignees.map((a) => ({ user_id: a.personId, role_id: a.roleId ?? null })),
    p_departments: assignedDepartments.map((d) => ({ name: d.name, rank_id: d.rankId ?? null })),
  };
}

// Creates a to-do with everyone it's assigned to, and returns its new id. This
// changes three tables, so a database function does it: either everything is
// saved or nothing is. The database fills in who created it.
//
// assignees: [{ personId, roleId }], where roleId is optional
// assignedDepartments: [{ name, rankId }], where no rankId means everyone in it
export async function createTodo(
  productionId: number,
  { title, priority, dueDate, creatorRoleId, ...assigned }: TodoDetails
) {
  const { data, error } = await supabase.rpc("create_todo", {
    p_production_id: productionId,
    p_title: title,
    p_status: "To do",
    p_priority: priority,
    p_due_date: dueDate || null,
    p_creator_role_id: creatorRoleId ?? null,
    ...assignments(assigned),
  });
  if (error) throw error;
  return String(data);
}

// Saves everything on the form, using the same details as createTodo. Anyone
// left out of `assignees` or `assignedDepartments` is no longer assigned.
export async function updateTodo(
  todoId: string,
  { title, priority, dueDate, creatorRoleId, ...assigned }: TodoDetails
) {
  const { error } = await supabase.rpc("update_todo", {
    p_todo_id: todoId,
    p_title: title,
    p_priority: priority,
    p_due_date: dueDate || null,
    p_creator_role_id: creatorRoleId ?? null,
    ...assignments(assigned),
  });
  if (error) throw error;
}

// Changes only the status. Returns false if nothing was saved: when a policy
// blocks a change, there's no error, just no rows.
export async function setTodoStatus(todoId: string, status: TodoStatus) {
  const { data, error } = await supabase
    .from("todo")
    .update({ status })
    .eq("id", todoId) // without this, it would change every to-do you can edit
    .select("id"); // return what was changed, so it can be checked
  if (error) throw error;
  return data.length > 0;
}

// Deletes a to-do and its assignments. Returns false if nothing was deleted.
export async function deleteTodo(todoId: string) {
  const { data, error } = await supabase.from("todo").delete().eq("id", todoId).select("id");
  if (error) throw error;
  return data.length > 0;
}
