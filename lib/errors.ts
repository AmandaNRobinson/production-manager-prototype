// Anything can be thrown, so these check before reading an error's details.

function read(error: unknown, key: "message" | "code"): string | undefined {
  if (typeof error !== "object" || error === null || !(key in error)) return undefined;
  const value = (error as Record<string, unknown>)[key];
  return typeof value === "string" ? value : undefined;
}

export function messageOf(error: unknown): string {
  return read(error, "message") ?? String(error);
}

// Supabase's or Postgres's code for what went wrong, such as "42501".
export function codeOf(error: unknown): string | undefined {
  return read(error, "code");
}
