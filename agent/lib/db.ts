import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Service-role client. Every query made with it must be filtered by the caller's org_id. */
export async function db(): Promise<SupabaseClient> {
  if (client) return client;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase is not configured for the HR agent.");
  const { createClient } = await import("@supabase/supabase-js");
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

export function must<T>(result: { data: T | null; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  if (result.data === null) throw new Error(`${what}: not found`);
  return result.data;
}

export const MODELS = {
  manager: "anthropic/claude-sonnet-5.5",
  evaluator: "openai/gpt-5.5",
  student: "google/gemini-3.5-flash",
} as const;
