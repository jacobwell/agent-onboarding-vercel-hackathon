import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../lib/db";
import { requireOrg } from "../lib/tenant";

export default defineTool({
  description: "List the workspace's courses with archetype, role, size, attempt count, average score and pass rate. Also lists archetypes available for new courses.",
  inputSchema: z.object({}),
  label: { start: () => "Listing courses" },
  async execute(_input, ctx) {
    const { orgId } = requireOrg(ctx);
    const sb = await db();
    const [courses, attempts, archetypes] = await Promise.all([
      sb.from("courses").select("id, role, task_ref, summary, lessons, item_bank, created_at, archetypes(slug, title, pass_threshold)").eq("org_id", orgId).order("created_at", { ascending: false }).limit(80),
      sb.from("attempts").select("course_id, score").eq("org_id", orgId).eq("status", "graded").limit(3000),
      sb.from("archetypes").select("slug, title, version, objectives").order("slug"),
    ]);
    if (courses.error) throw new Error(courses.error.message);
    const stats = new Map<string, number[]>();
    for (const a of attempts.data ?? []) {
      if (a.score === null) continue;
      const l = stats.get(a.course_id) ?? [];
      l.push(Number(a.score));
      stats.set(a.course_id, l);
    }
    const latestArch = new Map<string, { slug: string; title: string; objectives: unknown }>();
    for (const a of archetypes.data ?? []) latestArch.set(a.slug, { slug: a.slug, title: a.title, objectives: a.objectives });

    return {
      courses: (courses.data ?? []).map((c) => {
        const arch = c.archetypes as unknown as { slug: string; title: string; pass_threshold: number } | null;
        const s = stats.get(c.id) ?? [];
        const pass = Number(arch?.pass_threshold ?? 0.8);
        return {
          courseId: c.id,
          title: arch?.title,
          archetype: arch?.slug,
          role: c.role,
          lessons: ((c.lessons as unknown[]) ?? []).length,
          items: ((c.item_bank as unknown[]) ?? []).length,
          attempts: s.length,
          avgScore: s.length ? Math.round((s.reduce((x, y) => x + y, 0) / s.length) * 100) : null,
          passRate: s.length ? Math.round((s.filter((x) => x >= pass).length / s.length) * 100) : null,
          summary: String(c.summary).slice(0, 240),
        };
      }),
      archetypes: [...latestArch.values()],
    };
  },
});
