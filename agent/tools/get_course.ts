import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../lib/db";
import { requireOrg } from "../lib/tenant";

export default defineTool({
  description: "Read one course in full: summary, objectives, every lesson and every quiz item with its rubric, plus per-objective average scores from graded attempts.",
  inputSchema: z.object({ courseId: z.string().uuid() }),
  label: { start: () => "Reading the course" },
  async execute({ courseId }, ctx) {
    const { orgId } = requireOrg(ctx);
    const sb = await db();
    const { data: c } = await sb
      .from("courses")
      .select("id, role, summary, lessons, item_bank, created_at, generated_by_model, archetypes(slug, title, version, objectives, pass_threshold)")
      .eq("org_id", orgId)
      .eq("id", courseId)
      .maybeSingle();
    if (!c) throw new Error("Course not found in this workspace.");
    const { data: attempts } = await sb.from("attempts").select("per_objective").eq("org_id", orgId).eq("course_id", courseId).eq("status", "graded").limit(500);
    const sums = new Map<string, { t: number; n: number }>();
    for (const a of attempts ?? []) {
      for (const [k, v] of Object.entries((a.per_objective ?? {}) as Record<string, number>)) {
        const s = sums.get(k) ?? { t: 0, n: 0 };
        s.t += Number(v);
        s.n += 1;
        sums.set(k, s);
      }
    }
    return {
      ...c,
      objectiveScores: Object.fromEntries([...sums].map(([k, s]) => [k, Math.round((s.t / s.n) * 100)])),
      gradedAttempts: (attempts ?? []).length,
    };
  },
});
