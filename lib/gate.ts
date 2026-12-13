import 'server-only'
import { adminDb } from '@/lib/supabase/admin'
import { searchBrain } from '@/lib/brain'
import type { XapiAgent } from '@/lib/xapi'

export async function checkGate(orgId: string, agent: XapiAgent, required: string[], taskRef: string | null) {
  const db = adminDb()
  const { data: archetypes } = await db.from('archetypes').select('id, slug, per_task').in('slug', required)
  const known = new Map((archetypes ?? []).map((a) => [a.slug as string, a]))
  const unknown = required.filter((r) => !known.has(r))
  if (unknown.length) return { ok: false as const, error: `Unknown archetypes: ${unknown.join(', ')}` }

  const { data: certs } = await db
    .from('certifications')
    .select('id, archetype_id, task_ref, score, expires_at, course_id, courses(summary, task_brief)')
    .eq('agent_id', agent.id)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('issued_at', { ascending: false })

  const satisfied: { slug: string; cert_id: string; score: number; expires_at: string; summary: string }[] = []
  const missing: string[] = []
  for (const slug of required) {
    const a = known.get(slug)!
    const cert = (certs ?? []).find((c) => c.archetype_id === a.id && (!a.per_task || (taskRef && c.task_ref === taskRef)))
    if (cert) {
      const course = cert.courses as unknown as { summary: string } | null
      satisfied.push({ slug, cert_id: cert.id, score: Number(cert.score), expires_at: cert.expires_at, summary: course?.summary ?? '' })
    } else missing.push(slug)
  }

  if (missing.length) return { ok: false as const, missing, satisfied }

  // Briefing: course summaries plus the top Brain chunks for this task.
  let citations: { title: string; text: string }[] = []
  const brief = (certs ?? []).map((c) => (c.courses as unknown as { task_brief: string | null } | null)?.task_brief).find(Boolean)
  if (brief) {
    const top = await searchBrain(orgId, brief, 4).catch(() => [])
    citations = top.map((c) => ({ title: `${c.source_title} v${c.source_version}`, text: c.text }))
  }
  const briefing = [
    '# FirstDay briefing',
    ...satisfied.map((s) => `## ${s.slug} (cert ${s.cert_id}, ${Math.round(s.score * 100)}%)\n${s.summary}`),
    citations.length ? '## Relevant org sources\n' + citations.map((c) => `### ${c.title}\n${c.text}`).join('\n\n') : '',
  ]
    .filter(Boolean)
    .join('\n\n')

  return { ok: true as const, satisfied, briefing }
}
