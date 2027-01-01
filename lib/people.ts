import { supabase } from "./supabase";
import type { Person } from "./types";

// One row per member, with every role they hold nested inside. Supabase
// follows the foreign keys between these tables to build this.
const MEMBER_QUERY = `
  production_id, has_left,
  user ( id, user_name, first_name, last_name, auth_id, account_deleted ),
  position ( production_role ( role ( id, role_title, rank ( rank_level ), department ( department_name ) ) ) )
`;

// One member, the way MEMBER_QUERY returns them.
type MemberRow = {
  production_id: number;
  has_left: boolean;
  user: {
    id: number;
    user_name: string;
    first_name: string;
    last_name: string;
    auth_id: string | null;
    account_deleted: boolean;
  };
  position: {
    production_role: {
      role: {
        id: number;
        role_title: string;
        rank: { rank_level: number };
        department: { department_name: string } | null;
      };
    };
  }[];
};

// Turns a database row into the shape the pages use.
export function toPerson(member: MemberRow): Person {
  const { user } = member;
  const roles = member.position
    .map((p) => p.production_role.role)
    .sort((a, b) => a.id - b.id)
    .map((r) => ({
      id: String(r.id),
      title: r.role_title,
      department: r.department?.department_name ?? null,
      level: r.rank.rank_level, // higher means more senior
    }));

  return {
    id: String(user.id),
    userName: user.user_name,
    authId: user.auth_id,
    productionId: member.production_id,
    // Left the production, or their account was deleted. They're still loaded, so
    // their name can be shown on what they made.
    isDeactivated: member.has_left || user.account_deleted,
    // Someone looking around the demo without an account. Their only role has rank 0.
    isGuest: roles.length > 0 && roles.every((r) => r.level === 0),
    name: `${user.first_name} ${user.last_name}`.trim(),
    roles,
    // Every title in one string, for places that show it as text.
    role: roles.map((r) => r.title).join(", ") || "No role yet",
    // Each department once, even if two roles share it.
    departments: [...new Set(roles.map((r) => r.department).filter((d): d is string => Boolean(d)))],
  };
}

// Loads the signed-in person and everyone in their production.
// `currentPerson` is undefined if the account isn't linked to anyone.
export async function loadPeople(authId: string) {
  const { data, error } = await supabase
    .from("production_member")
    .select(MEMBER_QUERY)
    .overrideTypes<MemberRow[], { merge: false }>();
  if (error) throw error;

  const everyone = data.map(toPerson).sort((a, b) => Number(a.id) - Number(b.id));
  const currentPerson = everyone.find((p) => p.authId === authId);
  // The app shows one production at a time, so leave out members of others.
  const people = everyone.filter((p) => p.productionId === currentPerson?.productionId);
  return { people, currentPerson };
}
