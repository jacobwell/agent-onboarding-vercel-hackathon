import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../lib/db";
import { logCase, requireOrg } from "../lib/tenant";

export default defineTool({
  description:
    "Record an HR review of a 1:1 chat: whether the manager's rating was fair, coaching quality, and follow-ups. Use followUp=true to leave it open in the HR queue.",
  inputSchema: z.object({
    checkinId: z.string().uuid(),
    verdict: z.enum(["rating_fair", "rating_too_harsh", "rating_too_generous", "coaching_issue", "course_issue"]),
    notes: z.string().min(10).max(3000),
    followUp: z.boolean().default(false),
  }),
  label: { start: () => "Recording the review" },
  async execute({ checkinId, verdict, notes, followUp }, ctx) {
    const { orgId, actor } = requireOrg(ctx);
    const { data: ck } = await (await db())
      .from("manager_checkins")
      .select("id, agent_id, course_id, rating, agents(board_profile)")
      .eq("org_id", orgId)
      .eq("id", checkinId)
      .maybeSingle();
    if (!ck) throw new Error("Check-in not found in this workspace.");
    const name = (ck.agents as unknown as { board_profile: string } | null)?.board_profile ?? "agent";
    const caseId = await logCase({
      orgId,
      kind: "chat_review",
      title: `1:1 review for ${name}: ${verdict.replaceAll("_", " ")} (rated ${ck.rating ?? "n/a"})`,
      body: notes,
      author: actor,
      agentId: ck.agent_id,
      checkinId,
      courseId: ck.course_id,
      status: followUp ? "open" : "resolved",
    });
    return { caseId, status: followUp ? "open in HR queue" : "recorded" };
  },
});
