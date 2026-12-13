import { z } from "zod";

export const lessonSchema = z.object({
  objective_id: z.string().min(1),
  title: z.string().min(3).max(160),
  content_md: z.string().min(20).max(8000),
  citations: z.array(z.string()).max(12).default([]),
});

export const itemSchema = z.object({
  id: z.string().min(1).max(80),
  objective_id: z.string().min(1),
  kind: z.enum(["recall", "scenario", "practical"]),
  prompt: z.string().min(10).max(2000),
  rubric: z.string().min(10).max(2000),
  citations: z.array(z.string()).max(12).default([]),
});

export type Lesson = z.infer<typeof lessonSchema>;
export type Item = z.infer<typeof itemSchema>;

export function checkObjectives(objectiveIds: Set<string>, lessons: Lesson[], items: Item[]) {
  const bad = [...lessons, ...items].map((x) => x.objective_id).filter((id) => !objectiveIds.has(id));
  if (bad.length) throw new Error(`Unknown objective ids: ${[...new Set(bad)].join(", ")}. Valid: ${[...objectiveIds].join(", ")}`);
  const ids = items.map((i) => i.id);
  if (new Set(ids).size !== ids.length) throw new Error("Item ids must be unique within a course.");
}
