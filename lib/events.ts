import { supabase } from "./supabase";
import { toMoments } from "./timeZone";
import type { EventDetails, Permission, SavedEvent } from "./types";

// can_edit and can_manage are database functions that work like columns.
const EVENT_QUERY = `
  id, title, event_type, location, start_time, end_time, creator_id, can_edit, can_manage,
  event_department ( production_department ( department ( department_name ) ) ),
  event_user_assigned_to ( user_id ),
  event_department_assigned_to (
    rank_id, production_department ( department ( department_name ) )
  ),
  event_user_share ( user_id, permission )
`;

type DepartmentLink = {
  production_department: { department: { department_name: string } };
};

// One event, the way EVENT_QUERY returns it.
type EventRow = {
  id: number;
  title: string;
  event_type: string | null;
  location: string | null;
  start_time: string;
  end_time: string | null;
  creator_id: number;
  can_edit: boolean;
  can_manage: boolean;
  event_department: DepartmentLink[];
  event_user_assigned_to: { user_id: number }[];
  event_department_assigned_to: (DepartmentLink & { rank_id: number | null })[];
  event_user_share: { user_id: number; permission: Permission }[];
};

const departmentName = (row: DepartmentLink) => row.production_department.department.department_name;

// The date and times to show are filled in by showInZone, in timeZone.ts.
function toEvent(row: EventRow): SavedEvent {
  return {
    id: String(row.id),
    title: row.title,
    type: row.event_type ?? "Other",
    location: row.location ?? "",
    startTime: Date.parse(row.start_time),
    endTime: row.end_time ? Date.parse(row.end_time) : null,
    createdBy: String(row.creator_id),
    canEdit: row.can_edit,
    canManage: row.can_manage, // whether they can choose who else edits it
    departments: row.event_department.map(departmentName).sort(), // none means everyone
    personIds: row.event_user_assigned_to.map((a) => String(a.user_id)),
    invitedDepartments: row.event_department_assigned_to.map((d) => ({
      name: departmentName(d),
      rankId: d.rank_id === null ? null : String(d.rank_id),
    })),
    editorIds: row.event_user_share
      .filter((s) => s.permission === "edit")
      .map((s) => String(s.user_id)),
  };
}

export async function loadEvents(productionId: number) {
  const { data, error } = await supabase
    .from("event")
    .select(EVENT_QUERY)
    .eq("production_id", productionId)
    .order("start_time")
    .order("id")
    .overrideTypes<EventRow[], { merge: false }>();
  if (error) throw error;
  return data.map(toEvent);
}

// Loads one event, such as one that was just saved. Returns null if it's gone.
export async function loadEvent(eventId: string) {
  const { data, error } = await supabase
    .from("event")
    .select(EVENT_QUERY)
    .eq("id", eventId)
    .maybeSingle<EventRow>(); // one object, or null if there isn't one
  if (error) throw error;
  return data && toEvent(data);
}

// An event's details, the way the database functions expect them. `zone` is the
// one that the date and times were typed in.
function parameters(details: EventDetails, zone: string) {
  const { title, type, location } = details;
  const { departments = [], personIds = [], invitedDepartments = [], editorIds = [] } = details;
  const { startTime, endTime } = toMoments(details, zone);
  return {
    p_title: title,
    p_start_time: new Date(startTime).toISOString(),
    p_end_time: endTime === null ? null : new Date(endTime).toISOString(),
    p_location: location || null,
    p_event_type: type,
    p_departments: departments,
    p_people: personIds,
    p_invited_departments: invitedDepartments.map((d) => ({
      name: d.name,
      rank_id: d.rankId ?? null,
    })),
    p_editors: editorIds,
  };
}

// Creates an event, and returns its new id. This changes several tables, so a
// database function does it: either everything is saved or nothing is. The
// database fills in who created it.
//
// departments: the names of the ones it belongs to. None means the full production
// personIds, invitedDepartments: who is invited, such as ["4"] and [{ name, rankId }]
// editorIds: who can edit it, besides its creator and Exec
export async function createEvent(productionId: number, details: EventDetails, zone: string) {
  const { data, error } = await supabase.rpc("create_event", {
    p_production_id: productionId,
    ...parameters(details, zone),
  });
  if (error) throw error;
  return String(data);
}

// Saves everything on the form, using the same details as createEvent. Anyone
// left out of a list is removed from it.
export async function updateEvent(eventId: string, details: EventDetails, zone: string) {
  const { error } = await supabase.rpc("update_event", {
    p_event_id: eventId,
    ...parameters(details, zone),
  });
  if (error) throw error;
}

// Deletes an event and its invitations. Returns false if nothing was deleted:
// when a policy blocks it, there's no error, just no rows.
export async function deleteEvent(eventId: string) {
  const { data, error } = await supabase.from("event").delete().eq("id", eventId).select("id");
  if (error) throw error;
  return data.length > 0;
}
