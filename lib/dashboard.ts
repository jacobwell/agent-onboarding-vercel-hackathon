import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Objective } from '@/lib/courses'

export type ArchetypeRow = {
  id: string
  slug: string
  version: number
  title: string
  objectives: Objective[]
  per_task: boolean
  pass_threshold: number
}

export type AgentRow = { id: string; board_profile: string; harness: string; model: string; created_at: string }

export type CellState = 'none' | 'active' | 'failing' | 'stale' | 'revoked'
export type HeatCell = { state: CellState; mastery: number | null; fresh: boolean; certId: string | null }

export type Heatmap = {
  groups: { slug: string; title: string; objectives: Objective[] }[]
  rows: { agent: AgentRow; cells: Record<string, HeatCell> }[]
}

const DAY = 86_400_000

/** All archetype versions, plus the latest version per slug for column layout. */
export async function loadArchetypes(db: SupabaseClient) {
  const { data } = await db
    .from('archetypes')
    .select('id, slug, version, title, objectives, per_task, pass_threshold')
    .order('version', { ascending: false })
  const all = (data ?? []) as ArchetypeRow[]
  const latest = new Map<string, ArchetypeRow>()
  for (const a of all) if (!latest.has(a.slug)) latest.set(a.slug, a)
  return { all, byId: new Map(all.map((a) => [a.id, a])), latest: [...latest.values()] }
}

/**
 * Agents × objectives. Each cell reads the agent's most recent certification for that
 * archetype; a revoked-by-drift or expired cert reads as stale knowledge.
 */
export async function loadHeatmap(db: SupabaseClient): Promise<Heatmap> {
  const [{ byId, latest }, agentsRes, certsRes] = await Promise.all([
    loadArchetypes(db),
    db.from('agents').select('id, board_profile, harness, model, created_at').order('board_profile'),
    db
      .from('certifications')
      .select('id, agent_id, archetype_id, per_objective, issued_at, expires_at, revoked_at, revoked_reason')
      .is('task_ref', null)
      .order('issued_at', { ascending: false })
      .limit(5000),
  ])

  const groups = latest
    .filter((a) => !a.per_task)
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((a) => ({ slug: a.slug, title: a.title, objectives: a.objectives }))

  const latestCert = new Map<string, NonNullable<typeof certsRes.data>[number]>()
  for (const c of certsRes.data ?? []) {
    const slug = byId.get(c.archetype_id)?.slug
    if (!slug) continue
    const key = `${c.agent_id}:${slug}`
    if (!latestCert.has(key)) latestCert.set(key, c)
  }

  const now = Date.now()
  const rows = ((agentsRes.data ?? []) as AgentRow[]).map((agent) => {
    const cells: Record<string, HeatCell> = {}
    for (const g of groups) {
      const cert = latestCert.get(`${agent.id}:${g.slug}`)
      for (const o of g.objectives) {
        const key = `${g.slug}:${o.id}`
        if (!cert) {
          cells[key] = { state: 'none', mastery: null, fresh: false, certId: null }
          continue
        }
        const mastery = (cert.per_objective as Record<string, number> | null)?.[o.id] ?? null
        const expired = new Date(cert.expires_at).getTime() < now
        let state: CellState = 'active'
        let fresh = false
        if (cert.revoked_at) {
          state = cert.revoked_reason === 'drift' ? 'stale' : 'revoked'
          fresh = now - new Date(cert.revoked_at).getTime() < DAY
        } else if (expired) state = 'stale'
        else if (mastery !== null && mastery < 0.5) state = 'failing'
        cells[key] = { state, mastery, fresh, certId: cert.id }
      }
    }
    return { agent, cells }
  })

  return { groups, rows }
}

export function pct(n: number | null | undefined, digits = 0) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return `${(n * 100).toFixed(digits)}%`
}

export function relTime(iso: string | null | undefined) {
  if (!iso) return '—'
  const diff = Date.now() - new Date(iso).getTime()
  const abs = Math.abs(diff)
  const fmt = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  const sign = diff > 0 ? -1 : 1
  if (abs < 60_000) return 'just now'
  if (abs < 3_600_000) return fmt.format(sign * Math.round(abs / 60_000), 'minute')
  if (abs < DAY) return fmt.format(sign * Math.round(abs / 3_600_000), 'hour')
  return fmt.format(sign * Math.round(abs / DAY), 'day')
}
