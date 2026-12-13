import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../lib/db";
import { requireOrg } from "../lib/tenant";

export default defineTool({
  description:
    "Continuous-improvement scan: weakest objectives across the workforce, courses with low pass rates, recurring growth themes from 1:1s, rating trend, and overdue assignments. Use it to decide which course to fix and who to coach.",
  inputSchema: z.object({ days: z.number().int().min(7).max(180).default(30) }),
  label: { start: () => "Scanning for improvements" },
  async execute({ days }, ctx) {
    const { orgId } = requireOrg(ctx);
    const sb = await db();
    const since = new Date(Date.now() - days * 86400000).toISOString();
    const [attempts, checkins, overdue] = await Promise.all([
      sb.from("attempts").select("course_id, score, per_objective").eq("org_id", orgId).eq("status", "graded").gte("finished_at", since).limit(4000),
      sb.from("manager_checkins").select("rating, growth, rated_at").eq("org_id", orgId).eq("status", "rated").gte("rated_at", since).limit(4000),
      sb.from("course_assignments").select("agent_id, course_id, due_at").eq("org_id", orgId).in("status", ["assigned", "in_progress"]).lt("due_at", new Date().toISOString()).limit(100),
    ]);

    const obj = new Map<string, { t: number; n: number; courses: Set<string> }>();
    const course = new Map<string, number[]>();
    for (const a of attempts.data ?? []) {
      course.set(a.course_id, [...(course.get(a.course_id) ?? []), Number(a.score ?? 0)]);
      for (const [k, v] of Object.entries((a.per_objective ?? {}) as Record<string, number>)) {
        const o = obj.get(k) ?? { t: 0, n: 0, courses: new Set<string>() };
        o.t += Number(v);
        o.n += 1;
        o.courses.add(a.course_id);
        obj.set(k, o);
      }
    }
    const weakestObjectives = [...obj]
      .filter(([, o]) => o.n >= 3)
      .map(([id, o]) => ({ objective: id, avg: Math.round((o.t / o.n) * 100), samples: o.n, courseIds: [...o.courses].slice(0, 5) }))
      .sort((a, b) => a.avg - b.avg)
      .slice(0, 6);
    const strugglingCourses = [...course]
      .filter(([, s]) => s.length >= 3)
      .map(([id, s]) => ({ courseId: id, attempts: s.length, passRate: Math.round((s.filter((x) => x >= 0.8).length / s.length) * 100) }))
      .sort((a, b) => a.passRate - b.passRate)
      .slice(0, 6);

    const themes = new Map<string, number>();
    for (const c of checkins.data ?? []) {
      for (const g of (c.growth as string[]) ?? []) {
        const key = String(g).toLowerCase().replace(/[^a-z ]/g, "").split(" ").slice(0, 5).join(" ");
        if (key) themes.set(key, (themes.get(key) ?? 0) + 1);
      }
    }
    const sorted = [...(checkins.data ?? [])].sort((a, b) => String(a.rated_at).localeCompare(String(b.rated_at)));
    const half = Math.floor(sorted.length / 2);
    const avg = (r: { rating: number | null }[]) => (r.length ? Math.round((r.reduce((s, x) => s + Number(x.rating ?? 0), 0) / r.length) * 100) / 100 : null);

    return {
      windowDays: days,
      weakestObjectives,
      strugglingCourses,
      recurringGrowthThemes: [...themes].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([theme, count]) => ({ theme, count })),
      ratingTrend: { earlierAvg: avg(sorted.slice(0, half)), recentAvg: avg(sorted.slice(half)), checkins: sorted.length },
      overdueAssignments: (overdue.data ?? []).length,
    };
  },
});
