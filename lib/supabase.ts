import { createClient } from "@supabase/supabase-js";

// These must be written out in full: Next.js swaps in the values at build
// time by looking for these exact names.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error(
    "Supabase keys are missing. Copy .env.example to .env.local, fill in both values, then restart the dev server."
  );
}

// One shared client for the whole app. It remembers who is signed in, so
// import this instead of calling createClient again somewhere else.
export const supabase = createClient(url, key, {
  // Your tables live in this schema rather than Supabase's default, "public".
  db: { schema: "production_manager" },
});
