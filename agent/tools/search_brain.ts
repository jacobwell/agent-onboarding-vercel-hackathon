import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../lib/db";
import { requireOrg } from "../lib/tenant";

export default defineTool({
  description: "Keyword search over the workspace's Brain (ingested docs). Use it to ground new or edited course content in the org's real conventions.",
  inputSchema: z.object({ query: z.string().min(2).max(200).describe("A few distinctive keywords, e.g. 'branch name ticket'") }),
  label: { start: () => "Searching the Brain" },
  async execute({ query }, ctx) {
    const { orgId } = requireOrg(ctx);
    const sb = await db();
    const words = query
      .toLowerCase()
      .split(/[^a-z0-9_-]+/)
      .filter((w) => w.length > 2)
      .slice(0, 5);
    if (!words.length) return { results: [] };
    const { data, error } = await sb
      .from("brain_chunks")
      .select("id, text, source_version, brain_sources(title)")
      .eq("org_id", orgId)
      .is("superseded_at", null)
      .or(words.map((w) => `text.ilike.%${w.replace(/[%,()]/g, "")}%`).join(","))
      .limit(40);
    if (error) throw new Error(error.message);
    const scored = (data ?? [])
      .map((c) => {
        const t = String(c.text).toLowerCase();
        return { c, score: words.reduce((s, w) => s + (t.includes(w) ? 1 : 0), 0) };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
    return {
      results: scored.map(({ c }) => ({
        chunkId: c.id,
        source: (c.brain_sources as unknown as { title: string } | null)?.title,
        version: c.source_version,
        text: String(c.text).slice(0, 900),
      })),
    };
  },
});
