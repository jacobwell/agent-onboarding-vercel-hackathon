import type { SessionContext } from "eve/context";
import { db } from "./db";

/**
 * The org always comes from verified route auth (the signed-in user's membership),
 * never from a prompt or tool argument.
 */
export function requireOrg(ctx: Pick<SessionContext, "session">): { orgId: string; userId: string; actor: string } {
  const caller = ctx.session.auth.current;
  const orgId = caller?.attributes?.orgId;
  if (caller?.principalType !== "user" || typeof orgId !== "string") {
    throw new Error("A signed-in workspace member is required.");
  }
  const email = caller.attributes?.email;
  return { orgId, userId: caller.principalId, actor: typeof email === "string" && email ? email : "hr-admin" };
}

/** Confirms each agent id belongs to the org before any write touches it. */
export async function assertAgentsInOrg(orgId: string, agentIds: string[]) {
  const unique = [...new Set(agentIds)];
  const { data, error } = await (await db()).from("agents").select("id, board_profile").eq("org_id", orgId).in("id", unique);
  if (error) throw new Error(error.message);
  if ((data ?? []).length !== unique.length) throw new Error("One or more agents are not in this workspace.");
  return new Map((data ?? []).map((a) => [a.id as string, a.board_profile as string]));
}

export async function assertCourseInOrg(orgId: string, courseId: string) {
  const { data } = await (await db()).from("courses").select("id").eq("org_id", orgId).eq("id", courseId).maybeSingle();
  if (!data) throw new Error("Course not found in this workspace.");
}

export async function logCase(input: {
  orgId: string;
  kind: "chat_review" | "note" | "decision" | "course_edit" | "improvement";
  title: string;
  body?: string;
  author: string;
  agentId?: string | null;
  pipId?: string | null;
  checkinId?: string | null;
  courseId?: string | null;
  status?: "open" | "resolved";
}) {
  const { data, error } = await (await db())
    .from("hr_cases")
    .insert({
      org_id: input.orgId,
      kind: input.kind,
      title: input.title.slice(0, 200),
      body: (input.body ?? "").slice(0, 4000),
      author: input.author,
      agent_id: input.agentId ?? null,
      pip_id: input.pipId ?? null,
      checkin_id: input.checkinId ?? null,
      course_id: input.courseId ?? null,
      status: input.status ?? "resolved",
      resolved_at: (input.status ?? "resolved") === "resolved" ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}
