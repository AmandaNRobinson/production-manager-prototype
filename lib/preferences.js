import { supabase } from "./supabase";

// What each person chose in My settings, and their filters and sorting. The
// database only lets people see and change their own.

// Filters and sorting belong to a production, because another one has its own
// departments and documents. Settings such as the theme don't.
export function viewPrefix(productionId) {
  return `view:${productionId}:`;
}

// Returns an object such as { theme: "dark", "view:1:borrowing:status": "In hand" }.
export async function loadPreferences(personId) {
  const { data, error } = await supabase
    .from("user_preference")
    .select("name, value")
    .eq("user_id", personId);
  if (error) throw error;
  return Object.fromEntries(data.map((p) => [p.name, p.value]));
}

// Adds the preference, or replaces it if there's one with this name.
export async function savePreference(personId, name, value) {
  const { error } = await supabase
    .from("user_preference")
    .upsert({ user_id: personId, name, value });
  if (error) throw error;
}

export async function deletePreference(personId, name) {
  const { error } = await supabase
    .from("user_preference")
    .delete()
    .eq("user_id", personId)
    .eq("name", name);
  if (error) throw error;
}

// Deletes every filter and sort in one production, but not the settings.
export async function deleteViewPreferences(personId, productionId) {
  const { error } = await supabase
    .from("user_preference")
    .delete()
    .eq("user_id", personId)
    .like("name", `${viewPrefix(productionId)}%`);
  if (error) throw error;
}
