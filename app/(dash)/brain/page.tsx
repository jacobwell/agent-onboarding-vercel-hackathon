import type { Metadata } from 'next'
import { requireOrg } from '@/lib/auth'
import { relTime } from '@/lib/dashboard'
import { Empty, PageHeader, Section } from '@/components/dash/shell'
import { IngestForm } from '@/components/dash/ingest-form'

export const metadata: Metadata = { title: 'Brain' }

export default async function BrainPage() {
  const { supabase } = await requireOrg()
  const [sourcesRes, chunksRes] = await Promise.all([
    supabase.from('brain_sources').select('id, title, kind, version, content_hash, ingested_at').order('ingested_at', { ascending: false }),
    supabase.from('brain_chunks').select('source_id').is('superseded_at', null).limit(20000),
  ])

  const chunkCount = new Map<string, number>()
  for (const c of chunksRes.data ?? []) chunkCount.set(c.source_id, (chunkCount.get(c.source_id) ?? 0) + 1)

  return (
    <>
      <PageHeader
        title="Brain"
        description="The company knowledge courses are generated from. Re-ingesting a source with the same title diffs its chunks and revokes any certification that cited a changed one."
      />

      <div className="grid gap-10 md:grid-cols-[2fr_3fr]">
        <Section title="Add or update a source">
          <IngestForm />
        </Section>

        <Section title="Sources">
          {sourcesRes.data?.length ? (
            <div className="overflow-x-auto rounded-lg border bg-card">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th scope="col" className="px-4 py-2 font-medium">Title</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Version</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Chunks</th>
                    <th scope="col" className="px-4 py-2 font-medium">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {sourcesRes.data.map((s) => (
                    <tr key={s.id} className="border-b last:border-0">
                      <td className="px-4 py-2.5">
                        <span className="font-mono">{s.title}</span>
                        <span className="block font-mono text-xs text-muted-foreground">
                          {s.kind} · {s.content_hash.slice(0, 10)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">v{s.version}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{chunkCount.get(s.id) ?? 0}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{relTime(s.ingested_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>Nothing ingested yet. Start with your conventions, deploy policy, and ownership map.</Empty>
          )}
        </Section>
      </div>
    </>
  )
}
