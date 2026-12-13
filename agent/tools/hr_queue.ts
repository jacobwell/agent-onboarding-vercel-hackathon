import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../lib/db";
import { requireOrg } from "../lib/tenant";

export default defineTool({
  description:
    "The HR inbox: escalated PIPs awaiting a human decision, open HR cases, active PIPs, and agents with a low-rating pattern but no PIP yet.",
  inputSchema: z.object({}),
  label: { start: () => "Checking the HR queue" },
  async execute(_input, ctx) {
    const { orgId } = requireOrg(ctx);
    const sb = await db();
    const [pips, cases, recent, agents] = await Promise.all([
      sb.from("pips").select("id, agent_id, status, reason, goals, ratings, created_at").eq("org_id", orgId).in("status", ["active", "escalated"]),
      sb.from("hr_cases").select("id, agent_id, kind, title, body, created_at").eq("org_id", orgId).eq("status", "open").order("created_at", { ascending: false }).limit(30),
      sb.from("manager_checkins").select("agent_id, rating, rated_at").eq("org_id", orgId).eq("status", "rated").order("rated_at", { ascending: false }).limit(600),
      sb.from("agents").select("id, board_profile").eq("org_id", orgId),
    ]);
    const name = new Map((agents.data ?? []).map((a) => [a.id as string, a.board_profile as string]));
    const onPip = new Set((pips.data ?? []).map((p) => p.agent_id as string));

    const lastThree = new Map<string, number[]>();
    for (const c of recent.data ?? []) {
      const l = lastThree.get(c.agent_id) ?? [];
      if (l.length < 3) l.push(c.rating as number);
      lastThree.set(c.agent_id, l);
    }
    const watchlist = [...lastThree.entries()]
      .filter(([id, r]) => !onPip.has(id) && r.filter((x) => x <= 2).length >= 2)
      .map(([id, r]) => ({ agentId: id, name: name.get(id), lastRatings: r }));

    const pipRows = (pips.data ?? []).map((p) => ({
      pipId: p.id,
      agentId: p.agent_id,
      name: name.get(p.agent_id),
      status: p.status,
      reason: p.reason,
      goals: p.goals,
      ratingsSoFar: ((p.ratings as { rating: number }[]) ?? []).map((r) => r.rating),
      since: p.created_at,
    }));
    return {
      escalated: pipRows.filter((p) => p.status === "escalated"),
      openCases: (cases.data ?? []).map((c) => ({ ...c, name: c.agent_id ? name.get(c.agent_id) : null })),
      activePips: pipRows.filter((p) => p.status === "active"),
      watchlist,
    };
  },
});
