import 'server-only'
import { adminDb } from '@/lib/supabase/admin'

export const LEVELS = ['department', 'team', 'role_family', 'seniority'] as const
export type Level = (typeof LEVELS)[number]
export type EyeFilters = Partial<Record<Level, string>> & { agent?: string }

export const LEVEL_LABEL: Record<Level | 'agent', string> = {
  department: 'Department',
  team: 'Team',
  role_family: 'Role',
  seniority: 'Seniority',
  agent: 'Agent',
}

export type Grade = 'A' | 'B' | 'C' | 'D' | 'F'
export function grade(score: number): Grade {
  if (score >= 0.9) return 'A'
  if (score >= 0.8) return 'B'
  if (score >= 0.7) return 'C'
  if (score >= 0.6) return 'D'
  return 'F'
}

export type Breakdown = {
  key: string
  label: string
  agents: number
  attempts: number
  passRate: number
  avgScore: number
  rating: number | null
  pips: number
  trend: number
}

export type FeedItem = {
  id: string
  at: string
  agent: string
  agentId: string
  team: string | null
  passed: boolean
  score: number
  rating: number | null
  summary: string | null
  turns: number | null
}

export type EyeData = {
  generatedAt: string
  filters: EyeFilters
  level: Level | 'agent'
  kpis: {
    agents: number
    attempts24h: number
    passRate: number
    avgScore: number
    avgRating: number | null
    activeCerts: number
    activePips: number
    openCheckins: number
    passRateDelta: number
  }
  trend: { day: string; attempts: number; passRate: number; avgScore: number }[]
  grades: { grade: Grade; count: number }[]
  breakdown: Breakdown[]
  heatmap: { roles: string[]; seniorities: string[]; cells: { role: string; seniority: string; agents: number; attempts: number; avgScore: number }[] }
  objectives: { id: string; avg: number; n: number }[]
  feed: FeedItem[]
  insights: { id: string; kind: 'risk' | 'win' | 'action'; headline: string; body: string; created_at: string }[]
}

type AgentRow = {
  id: string
  board_profile: string
  department: string | null
  team: string | null
  role_family: string | null
  seniority: string | null
}
type AttemptRow = { id: string; agent_id: string; status: string; score: number | null; per_objective: Record<string, number> | null; finished_at: string | null }

const SENIORITY_ORDER = ['intern', 'junior', 'mid', 'senior', 'staff', 'principal']
const DAY = 86_400_000
const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0)

async function fetchAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, cap = 10_000) {
  const out: T[] = []
  for (let from = 0; from < cap; from += 1000) {
    const { data, error } = await build(from, from + 999)
    if (error) throw new Error(error.message)
    out.push(...(data ?? []))
    if (!data || data.length < 1000) break
  }
  return out
}

export async function loadEye(orgId: string, filters: EyeFilters): Promise<EyeData> {
  const db = adminDb()
  const since = new Date(Date.now() - 21 * DAY).toISOString()

  const allAgents = await fetchAll<AgentRow>((a, b) =>
    db.from('agents').select('id, board_profile, department, team, role_family, seniority').eq('org_id', orgId).range(a, b),
  )
  const agents = allAgents.filter(
    (a) => LEVELS.every((l) => !filters[l] || a[l] === filters[l]) && (!filters.agent || a.id === filters.agent),
  )
  const agentIds = new Set(agents.map((a) => a.id))
  const byId = new Map(agents.map((a) => [a.id, a]))

  const [attemptsAll, checkinsAll, pipsAll, certsAll, insightsRes] = await Promise.all([
    fetchAll<AttemptRow>((a, b) =>
      db
        .from('attempts')
        .select('id, agent_id, status, score, per_objective, finished_at')
        .eq('org_id', orgId)
        .neq('status', 'in_progress')
        .gte('finished_at', since)
        .order('finished_at', { ascending: false })
        .range(a, b),
    ),
    fetchAll<{ id: string; agent_id: string; attempt_id: string; status: string; rating: number | null; summary: string | null; agent_turns: number | null }>(
      (a, b) =>
        db
          .from('manager_checkins')
          .select('id, agent_id, attempt_id, status, rating, summary, agent_turns')
          .eq('org_id', orgId)
          .gte('created_at', since)
          .range(a, b),
    ),
    db.from('pips').select('agent_id').eq('org_id', orgId).eq('status', 'active'),
    db.from('certifications').select('agent_id').eq('org_id', orgId).is('revoked_at', null).gt('expires_at', new Date().toISOString()),
    db.from('eye_insights').select('id, kind, headline, body, created_at, scope').eq('org_id', orgId).order('created_at', { ascending: false }).limit(20),
  ])

  const attempts = attemptsAll.filter((a) => agentIds.has(a.agent_id) && a.score != null && a.finished_at)
  const checkins = checkinsAll.filter((c) => agentIds.has(c.agent_id))
  const checkinByAttempt = new Map(checkins.map((c) => [c.attempt_id, c]))
  const pipAgents = (pipsAll.data ?? []).filter((p) => agentIds.has(p.agent_id)).map((p) => p.agent_id)
  const pipSet = new Set(pipAgents)
  const activeCerts = (certsAll.data ?? []).filter((c) => agentIds.has(c.agent_id)).length

  const now = Date.now()
  const inWindow = (a: AttemptRow, fromDays: number, toDays: number) => {
    const t = new Date(a.finished_at!).getTime()
    return t >= now - fromDays * DAY && t < now - toDays * DAY
  }
  const passRate = (xs: AttemptRow[]) => (xs.length ? xs.filter((a) => a.status === 'passed').length / xs.length : 0)
  const thisWeek = attempts.filter((a) => inWindow(a, 7, 0))
  const lastWeek = attempts.filter((a) => inWindow(a, 14, 7))
  const ratings = checkins.map((c) => c.rating).filter((r): r is number => r != null)

  const trend = Array.from({ length: 21 }, (_, i) => {
    const dayStart = new Date(now - (20 - i) * DAY)
    dayStart.setUTCHours(0, 0, 0, 0)
    const s = dayStart.getTime()
    const xs = attempts.filter((a) => {
      const t = new Date(a.finished_at!).getTime()
      return t >= s && t < s + DAY
    })
    return {
      day: dayStart.toISOString().slice(5, 10),
      attempts: xs.length,
      passRate: Math.round(passRate(xs) * 100),
      avgScore: Math.round(avg(xs.map((a) => Number(a.score))) * 100),
    }
  })

  const gradeCounts: Record<Grade, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 }
  for (const a of attempts) gradeCounts[grade(Number(a.score))]++

  const level: Level | 'agent' = LEVELS.find((l) => !filters[l]) ?? 'agent'
  const groups = new Map<string, AgentRow[]>()
  for (const a of agents) {
    const key = level === 'agent' ? a.id : (a[level] ?? 'Unassigned')
    groups.set(key, [...(groups.get(key) ?? []), a])
  }
  const breakdown: Breakdown[] = [...groups.entries()]
    .map(([key, members]) => {
      const ids = new Set(members.map((m) => m.id))
      const xs = attempts.filter((a) => ids.has(a.agent_id))
      const rs = checkins.filter((c) => ids.has(c.agent_id) && c.rating != null).map((c) => c.rating!)
      const recent = xs.filter((a) => inWindow(a, 7, 0))
      const prior = xs.filter((a) => inWindow(a, 14, 7))
      return {
        key,
        label: level === 'agent' ? members[0].board_profile : key,
        agents: members.length,
        attempts: xs.length,
        passRate: passRate(xs),
        avgScore: avg(xs.map((a) => Number(a.score))),
        rating: rs.length ? avg(rs) : null,
        pips: members.filter((m) => pipSet.has(m.id)).length,
        trend: recent.length && prior.length ? passRate(recent) - passRate(prior) : 0,
      }
    })
    .sort((a, b) => b.avgScore - a.avgScore)

  const cellMap = new Map<string, { role: string; seniority: string; ids: Set<string> }>()
  for (const a of agents) {
    if (!a.role_family || !a.seniority) continue
    const k = `${a.role_family}|${a.seniority}`
    const cell = cellMap.get(k) ?? { role: a.role_family, seniority: a.seniority, ids: new Set<string>() }
    cell.ids.add(a.id)
    cellMap.set(k, cell)
  }
  const scoresByAgent = new Map<string, number[]>()
  for (const a of attempts) scoresByAgent.set(a.agent_id, [...(scoresByAgent.get(a.agent_id) ?? []), Number(a.score)])
  const heatCells = [...cellMap.values()].map((c) => {
    const xs = [...c.ids].flatMap((id) => scoresByAgent.get(id) ?? [])
    return { role: c.role, seniority: c.seniority, agents: c.ids.size, attempts: xs.length, avgScore: avg(xs) }
  })
  const heatmap = {
    roles: [...new Set(heatCells.map((c) => c.role))].sort(),
    seniorities: SENIORITY_ORDER.filter((s) => heatCells.some((c) => c.seniority === s)),
    cells: heatCells,
  }

  const objectiveScores = new Map<string, number[]>()
  for (const a of attempts) for (const [k, v] of Object.entries(a.per_objective ?? {})) objectiveScores.set(k, [...(objectiveScores.get(k) ?? []), v])
  const objectives = [...objectiveScores.entries()]
    .map(([id, xs]) => ({ id, avg: avg(xs), n: xs.length }))
    .sort((a, b) => a.avg - b.avg)
    .slice(0, 8)

  const feed: FeedItem[] = attempts.slice(0, 14).map((a) => {
    const c = checkinByAttempt.get(a.id)
    const ag = byId.get(a.agent_id)!
    return {
      id: a.id,
      at: a.finished_at!,
      agent: ag.board_profile,
      agentId: ag.id,
      team: ag.team,
      passed: a.status === 'passed',
      score: Number(a.score),
      rating: c?.rating ?? null,
      summary: c?.summary ?? null,
      turns: c?.agent_turns ?? null,
    }
  })

  return {
    generatedAt: new Date().toISOString(),
    filters,
    level,
    kpis: {
      agents: agents.length,
      attempts24h: attempts.filter((a) => inWindow(a, 1, 0)).length,
      passRate: passRate(attempts),
      avgScore: avg(attempts.map((a) => Number(a.score))),
      avgRating: ratings.length ? avg(ratings) : null,
      activeCerts,
      activePips: pipSet.size,
      openCheckins: checkins.filter((c) => c.status === 'open').length,
      passRateDelta: thisWeek.length && lastWeek.length ? passRate(thisWeek) - passRate(lastWeek) : 0,
    },
    trend,
    grades: (Object.keys(gradeCounts) as Grade[]).map((g) => ({ grade: g, count: gradeCounts[g] })),
    breakdown,
    heatmap,
    objectives,
    feed,
    insights: (insightsRes.data ?? []) as EyeData['insights'],
  }
}

export function parseFilters(sp: URLSearchParams | Record<string, string | string[] | undefined>): EyeFilters {
  const get = (k: string) => {
    const v = sp instanceof URLSearchParams ? sp.get(k) : sp[k]
    const s = Array.isArray(v) ? v[0] : v
    return s && s.length <= 80 ? s : undefined
  }
  const f: EyeFilters = {}
  for (const l of LEVELS) {
    const v = get(l)
    if (v) f[l] = v
  }
  const agent = get('agent')
  if (agent && /^[0-9a-f-]{36}$/i.test(agent)) f.agent = agent
  return f
}
