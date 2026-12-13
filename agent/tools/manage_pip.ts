import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { db } from "../lib/db";
import { assertAgentsInOrg, logCase, requireOrg } from "../lib/tenant";

export default defineTool({
  description:
    "Manage a performance improvement plan: start (needs evidence), update_goals, complete (agent improved), escalate (to human HR decision), or close (withdrawn). Requires admin approval.",
  inputSchema: z.object({
    action: z.enum(["start", "update_goals", "complete", "escalate", "close"]),
    agentId: z.string().uuid(),
    reason: z.string().min(10).max(1000).describe("Evidence: cite check-ins, ratings, objectives"),
    goals: z.array(z.string().min(5).max(200)).max(5).default([]),
  }),
  approval: always(),
  label: { start: () => "Updating the PIP" },
  async execute({ action, agentId, reason, goals }, ctx) {
    const { orgId, actor } = requireOrg(ctx);
    const names = await assertAgentsInOrg(orgId, [agentId]);
    const name = names.get(agentId);
    const sb = await db();
    const { data: active } = await sb.from("pips").select("id, status").eq("org_id", orgId).eq("agent_id", agentId).in("status", ["active", "escalated"]).maybeSingle();

    if (action === "start") {
      if (active) throw new Error(`${name} already has a ${active.status} PIP.`);
      if (!goals.length) throw new Error("A PIP needs at least one concrete goal.");
      const { data, error } = await sb.from("pips").insert({ org_id: orgId, agent_id: agentId, reason, goals, ratings: [] }).select("id").single();
      if (error) throw new Error(error.message);
      await logCase({ orgId, kind: "decision", title: `PIP started for ${name}`, body: `${reason}\n\nGoals:\n- ${goals.join("\n- ")}`, author: actor, agentId, pipId: data.id });
      return { pipId: data.id, status: "active", goals };
    }

    if (!active) throw new Error(`${name} has no open PIP.`);
    const now = new Date().toISOString();
    const patch =
      action === "update_goals"
        ? { goals }
        : action === "escalate"
          ? { status: "escalated", resolution: reason }
          : { status: action === "complete" ? "completed" : "closed", resolved_at: now, resolution: reason };
    if (action === "update_goals" && !goals.length) throw new Error("Provide the new goals.");
    const { error } = await sb.from("pips").update(patch).eq("id", active.id).eq("org_id", orgId);
    if (error) throw new Error(error.message);
    await logCase({
      orgId,
      kind: "decision",
      title: `PIP ${action.replace("_", " ")} for ${name}`,
      body: reason,
      author: actor,
      agentId,
      pipId: active.id,
      status: action === "escalate" ? "open" : "resolved",
    });
    return { pipId: active.id, action, name };
  },
});
