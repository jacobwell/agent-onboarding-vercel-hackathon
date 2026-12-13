import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../lib/db";
import { checkObjectives, itemSchema, lessonSchema } from "../lib/course-schema";
import { logCase, requireOrg } from "../lib/tenant";

export default defineTool({
  description:
    "Create a new course you authored for an archetype (see list_courses for archetypes and objective ids). Ground lessons in search_brain results and cite chunk ids. Every objective should have at least one lesson and one item.",
  inputSchema: z.object({
    archetypeSlug: z.string().min(1),
    role: z.string().min(2).max(80).describe("Target role, e.g. 'backend engineer'"),
    summary: z.string().min(20).max(1200),
    lessons: z.array(lessonSchema).min(1).max(20),
    items: z.array(itemSchema).min(1).max(40),
  }),
  label: { start: () => "Creating a course" },
  async execute(input, ctx) {
    const { orgId, actor } = requireOrg(ctx);
    const sb = await db();
    const { data: arch } = await sb
      .from("archetypes")
      .select("id, title, objectives")
      .eq("slug", input.archetypeSlug)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!arch) throw new Error(`Unknown archetype '${input.archetypeSlug}'.`);
    const objectives = new Set(((arch.objectives as { id: string }[]) ?? []).map((o) => o.id));
    checkObjectives(objectives, input.lessons, input.items);

    const { data, error } = await sb
      .from("courses")
      .insert({
        org_id: orgId,
        archetype_id: arch.id,
        role: input.role,
        brain_snapshot_hash: "hr-authored",
        cache_key: `hr:${crypto.randomUUID()}`,
        generated_by_model: "eve/hr-agent",
        summary: input.summary,
        lessons: input.lessons,
        item_bank: input.items,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await logCase({ orgId, kind: "course_edit", title: `Created course: ${arch.title} (${input.role})`, body: input.summary, author: actor, courseId: data.id });
    return { courseId: data.id, title: arch.title, lessons: input.lessons.length, items: input.items.length };
  },
});
