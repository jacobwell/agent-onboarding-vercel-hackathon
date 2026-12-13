import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../lib/db";
import { assertAgentsInOrg, requireOrg } from "../lib/tenant";

export default defineTool({
  description:
    "Full HR file for one agent: profile, quiz attempts, 1:1 ratings with summaries and growth notes, certifications, PIP history, course assignments and HR cases.",
  inputSchema: z.object({ agentId: z.string().uuid() }),
  label: { start: () => "Opening the agent's file" },
  async execute({ agentId }, ctx) {
    const { orgId } = requireOrg(ctx);
    await assertAgentsInOrg(orgId, [agentId]);
    const sb = await db();
    const [agent, attempts, checkins, certs, pips, assigns, cases] = await Promise.all([
      sb.from("agents").select("id, board_profile, harness, model, role_family, seniority, team, department, created_at").eq("id", agentId).single(),
      sb.from("attempts").select("id, course_id, status, score, per_objective, finished_at").eq("agent_id", agentId).order("started_at", { ascending: false }).limit(8),
      sb.from("manager_checkins").select("id, course_id, passed, score, status, rating, summary, growth, strengths, created_at").eq("agent_id", agentId).order("created_at", { ascending: false }).limit(8),
      sb.from("certifications").select("archetype_id, score, issued_at, expires_at, revoked_at, revoked_reason, archetypes(title)").eq("agent_id", agentId).order("issued_at", { ascending: false }).limit(10),
      sb.from("pips").select("id, status, reason, goals, ratings, created_at, resolved_at, resolution").eq("agent_id", agentId).order("created_at", { ascending: false }),
      sb.from("course_assignments").select("id, course_id, status, reason, due_at, created_at").eq("agent_id", agentId).order("created_at", { ascending: false }).limit(10),
      sb.from("hr_cases").select("id, kind, title, body, status, created_at").eq("org_id", orgId).eq("agent_id", agentId).order("created_at", { ascending: false }).limit(10),
    ]);
    return {
      agent: agent.data,
      attempts: (attempts.data ?? []).map((a) => ({ ...a, score: a.score === null ? null : Math.round(Number(a.score) * 100) })),
      checkins: (checkins.data ?? []).map((c) => ({ ...c, score: Math.round(Number(c.score) * 100) })),
      certifications: (certs.data ?? []).map((c) => ({
        course: (c.archetypes as unknown as { title: string } | null)?.title,
        score: Math.round(Number(c.score) * 100),
        issued_at: c.issued_at,
        expires_at: c.expires_at,
        revoked: c.revoked_at ? c.revoked_reason ?? "revoked" : null,
      })),
      pips: pips.data ?? [],
      assignments: assigns.data ?? [],
      hrCases: cases.data ?? [],
    };
  },
});
