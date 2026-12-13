import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../lib/db";
import { logCase, requireOrg } from "../lib/tenant";

export default defineTool({
  description: "Close an open HR case with a resolution, or add a standalone HR note about an agent.",
  inputSchema: z.object({
    caseId: z.string().uuid().optional().describe("Open case to resolve"),
    agentId: z.string().uuid().optional().describe("For a new note"),
    note: z.string().min(5).max(3000),
  }),
  label: { start: () => "Updating the HR log" },
  async execute({ caseId, agentId, note }, ctx) {
    const { orgId, actor } = requireOrg(ctx);
    const sb = await db();
    if (caseId) {
      const { data: c } = await sb.from("hr_cases").select("id, body, status").eq("org_id", orgId).eq("id", caseId).maybeSingle();
      if (!c) throw new Error("Case not found in this workspace.");
      const { error } = await sb
        .from("hr_cases")
        .update({ status: "resolved", resolved_at: new Date().toISOString(), body: `${c.body}\n\nResolution (${actor}): ${note}`.slice(0, 6000) })
        .eq("id", caseId)
        .eq("org_id", orgId);
      if (error) throw new Error(error.message);
      return { caseId, status: "resolved" };
    }
    if (agentId) {
      const { data } = await sb.from("agents").select("id").eq("org_id", orgId).eq("id", agentId).maybeSingle();
      if (!data) throw new Error("Agent not found in this workspace.");
    }
    const id = await logCase({ orgId, kind: "note", title: note.slice(0, 120), body: note, author: actor, agentId: agentId ?? null });
    return { caseId: id, status: "noted" };
  },
});
