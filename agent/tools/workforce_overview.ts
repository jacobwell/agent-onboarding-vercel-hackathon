import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../lib/db";
import { requireOrg } from "../lib/tenant";

export default defineTool({
  description:
    "Roster of every agent in the workspace with role, recent 1:1 ratings, active certifications, PIP status and open course assignments. Start here.",
  inputSchema: z.object({
    filter: z.enum(["all", "at_risk", "on_pip", "strong"]).default("all").describe("at_risk = 2+ low ratings recently or escalated"),
  }),
  label: { start: () => "Reviewing the workforce" },
  async execute({ filter }, ctx) {
    const { orgId } = requireOrg(ctx);
    const sb = await db();
    const now = new Date().toISOString();
    const [agents, checkins, certs, pips, assigns] = await Promise.all([
      sb.from("agents").select("id, board_profile, role_family, seniority, team").eq("org_id", orgId).order("board_profile"),
      sb.from("manager_checkins").select("agent_id, rating, rated_at").eq("org_id", orgId).eq("status", "rated").order("rated_at", { ascending: false }).limit(1000),
      sb.from("certifications").select("agent_id").eq("org_id", orgId).is("revoked_at", null).gt("expires_at", now),
      sb.from("pips").select("agent_id, status, created_at").eq("org_id", orgId).in("status", ["active", "escalated"]),
      sb.from("course_assignments").select("agent_id").eq("org_id", orgId).in("status", ["assigned", "in_progress"]),
    ]);
    if (agents.error) throw new Error(agents.error.message);

    const ratings = new Map<string, number[]>();
    for (const c of checkins.data ?? []) {
      const list = ratings.get(c.agent_id) ?? [];
      if (list.length < 5) list.push(c.rating as number);
      ratings.set(c.agent_id, list);
    }
    const count = (rows: { agent_id: string }[] | null) => {
      const m = new Map<string, number>();
      for (const r of rows ?? []) m.set(r.agent_id, (m.get(r.agent_id) ?? 0) + 1);
      return m;
    };
    const certCount = count(certs.data);
    const assignCount = count(assigns.data);
    const pipBy = new Map((pips.data ?? []).map((p) => [p.agent_id as string, p.status as string]));

    const roster = (agents.data ?? []).map((a) => {
      const recent = ratings.get(a.id) ?? [];
      const avg = recent.length ? Math.round((recent.reduce((x, y) => x + y, 0) / recent.length) * 10) / 10 : null;
      const lows = recent.slice(0, 3).filter((r) => r <= 2).length;
      return {
        agentId: a.id,
        name: a.board_profile,
        role: [a.seniority, a.role_family].filter(Boolean).join(" ") || "worker",
        team: a.team,
        recentRatings: recent,
        avgRating: avg,
        activeCerts: certCount.get(a.id) ?? 0,
        pip: pipBy.get(a.id) ?? "none",
        openAssignments: assignCount.get(a.id) ?? 0,
        atRisk: lows >= 2 || pipBy.get(a.id) === "escalated",
      };
    });

    const filtered = roster.filter((r) =>
      filter === "all" ? true : filter === "at_risk" ? r.atRisk : filter === "on_pip" ? r.pip !== "none" : (r.avgRating ?? 0) >= 4,
    );
    return {
      totals: {
        agents: roster.length,
        atRisk: roster.filter((r) => r.atRisk).length,
        onPip: roster.filter((r) => r.pip === "active").length,
        escalated: roster.filter((r) => r.pip === "escalated").length,
      },
      agents: filtered.slice(0, 60),
      truncated: filtered.length > 60,
    };
  },
});
