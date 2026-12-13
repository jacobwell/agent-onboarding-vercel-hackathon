import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../lib/db";
import { assertAgentsInOrg, assertCourseInOrg, requireOrg } from "../lib/tenant";

export default defineTool({
  description: "Assign a course to one or more agents with a reason and optional due date, or cancel/complete an existing assignment.",
  inputSchema: z.object({
    action: z.enum(["assign", "cancel", "complete"]).default("assign"),
    courseId: z.string().uuid(),
    agentIds: z.array(z.string().uuid()).min(1).max(100),
    reason: z.string().max(500).default(""),
    dueInDays: z.number().int().min(1).max(90).optional(),
  }),
  label: { start: () => "Updating course assignments" },
  async execute({ action, courseId, agentIds, reason, dueInDays }, ctx) {
    const { orgId, actor } = requireOrg(ctx);
    await assertCourseInOrg(orgId, courseId);
    const names = await assertAgentsInOrg(orgId, agentIds);
    const sb = await db();

    if (action !== "assign") {
      const { data, error } = await sb
        .from("course_assignments")
        .update({ status: action === "cancel" ? "cancelled" : "completed", completed_at: new Date().toISOString() })
        .eq("org_id", orgId)
        .eq("course_id", courseId)
        .in("agent_id", agentIds)
        .in("status", ["assigned", "in_progress"])
        .select("agent_id");
      if (error) throw new Error(error.message);
      return { updated: (data ?? []).map((r) => names.get(r.agent_id)) };
    }

    const { data: open } = await sb
      .from("course_assignments")
      .select("agent_id")
      .eq("org_id", orgId)
      .eq("course_id", courseId)
      .in("agent_id", agentIds)
      .in("status", ["assigned", "in_progress"]);
    const already = new Set((open ?? []).map((r) => r.agent_id as string));
    const due = dueInDays ? new Date(Date.now() + dueInDays * 86400000).toISOString() : null;
    const rows = [...new Set(agentIds)]
      .filter((id) => !already.has(id))
      .map((agent_id) => ({ org_id: orgId, agent_id, course_id: courseId, reason, due_at: due, assigned_by: actor }));
    if (rows.length) {
      const { error } = await sb.from("course_assignments").insert(rows);
      if (error) throw new Error(error.message);
    }
    return {
      assigned: rows.map((r) => names.get(r.agent_id)),
      alreadyAssigned: [...already].map((id) => names.get(id)),
      dueAt: due,
    };
  },
});
