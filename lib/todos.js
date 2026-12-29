import { supabase } from "./supabase";

const TODO_QUERY = `
  id, title, status, priority, due_date, creator_id, creator_role_id, can_edit,
  todo_user_assigned_to ( user_id, assignee_role_id ),
  todo_department_assigned_to (
    rank ( rank_level ),
    production_department ( department ( department_name ) )
  )
`;

const toId = (id) => (id === null ? null : String(id));

function toTodo(row) {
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
      minLevel: d.rank?.rank_level ?? 0,
    })),
  };
}

export async function loadTodos(productionId) {
  const { data, error } = await supabase
    .from("todo")
    .select(TODO_QUERY)
    .eq("production_id", productionId)
    .order("id");
  if (error) throw error;
  return data.map(toTodo);
}