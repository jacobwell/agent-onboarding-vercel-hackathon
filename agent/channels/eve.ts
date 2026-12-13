import { eveChannel } from "eve/channels/eve";
import { localDev, type AuthFn } from "eve/channels/auth";
import { db } from "../lib/db";

/**
 * The browser calls /eve/v1 on the app's own domain, so it carries the Supabase session cookie.
 * Verify it with Supabase and bind the caller to their org membership.
 */
const supabaseSession: AuthFn<Request> = async (request) => {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) return null;

  const { createServerClient, parseCookieHeader } = await import("@supabase/ssr");
  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll: () => parseCookieHeader(cookieHeader).map((c) => ({ name: c.name, value: c.value ?? "" })),
      setAll: () => {},
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: membership } = await (await db())
    .from("org_members")
    .select("org_id, role")
    .eq("user_id", user.id)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!membership) return null;

  return {
    authenticator: "supabase",
    principalId: user.id,
    principalType: "user",
    subject: user.id,
    attributes: { orgId: membership.org_id as string, role: membership.role as string, email: user.email ?? "" },
  };
};

export default eveChannel({
  auth: [supabaseSession, localDev()],
});
