import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { db } from "../lib/db";
import { checkObjectives, itemSchema, lessonSchema, type Item, type Lesson } from "../lib/course-schema";
import { logCase, requireOrg } from "../lib/tenant";

export default defineTool({
  description:
    "Edit a course: replace the summary, upsert lessons (matched by objective_id + title) and quiz items (matched by id), or remove items. Read it with get_course first. Requires admin approval.",
  inputSchema: z.object({
    courseId: z.string().uuid(),
    rationale: z.string().min(10).max(1000).describe("Why this improves the course; shown to the admin and kept in the audit log"),
    summary: z.string().min(20).max(1200).optional(),
    upsertLessons: z.array(lessonSchema).max(20).default([]),
    upsertItems: z.array(itemSchema).max(40).default([]),
    removeItemIds: z.array(z.string()).max(40).default([]),
  }),
  approval: always(),
  label: { start: () => "Editing the course" },
  async execute(input, ctx) {
    const { orgId, actor } = requireOrg(ctx);
    const sb = await db();
    const { data: c } = await sb
      .from("courses")
      .select("id, summary, lessons, item_bank, archetypes(title, objectives)")
      .eq("org_id", orgId)
      .eq("id", input.courseId)
      .maybeSingle();
    if (!c) throw new Error("Course not found in this workspace.");
    const arch = c.archetypes as unknown as { title: string; objectives: { id: string }[] };

    const lessons = [...((c.lessons as Lesson[]) ?? [])];
    for (const l of input.upsertLessons) {
      const i = lessons.findIndex((x) => x.objective_id === l.objective_id && x.title === l.title);
      if (i >= 0) lessons[i] = l;
      else lessons.push(l);
    }
    let items = ((c.item_bank as Item[]) ?? []).filter((x) => !input.removeItemIds.includes(x.id));
    for (const it of input.upsertItems) {
      const i = items.findIndex((x) => x.id === it.id);
      if (i >= 0) items[i] = it;
      else items = [...items, it];
    }
    if (!items.length) throw new Error("A course needs at least one quiz item.");
    checkObjectives(new Set(arch.objectives.map((o) => o.id)), lessons, items);

    const { error } = await sb
      .from("courses")
      .update({ summary: input.summary ?? c.summary, lessons, item_bank: items })
      .eq("org_id", orgId)
      .eq("id", input.courseId);
    if (error) throw new Error(error.message);

    const changes = [
      input.summary ? "summary" : null,
      input.upsertLessons.length ? `${input.upsertLessons.length} lesson(s)` : null,
      input.upsertItems.length ? `${input.upsertItems.length} item(s) upserted` : null,
      input.removeItemIds.length ? `${input.removeItemIds.length} item(s) removed` : null,
    ].filter(Boolean);
    await logCase({ orgId, kind: "course_edit", title: `Edited ${arch.title}: ${changes.join(", ")}`, body: input.rationale, author: actor, courseId: input.courseId });
    return { courseId: input.courseId, changed: changes, lessons: lessons.length, items: items.length };
  },
});
