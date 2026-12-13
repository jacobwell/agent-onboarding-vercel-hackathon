import 'server-only'
import { adminDb } from '@/lib/supabase/admin'
import { randomToken, sha256 } from '@/lib/crypto'
import { seedDemoData } from '@/lib/demo-seed'

/** Swarm agents share the `demo:` fingerprint tag, so "Remove demo data" clears them too. */
const TAG = 'demo:swarm:'
const DAY = 86_400_000
const ago = (ms: number) => new Date(Date.now() - ms).toISOString()

export const SENIORITY = ['intern', 'junior', 'mid', 'senior', 'staff', 'principal'] as const
export type Seniority = (typeof SENIORITY)[number]

/** A made-up but plausible org chart: departments own teams; teams staff a mix of role families. */
export const ORG_CHART: { department: string; teams: { name: string; roles: string[]; quality: number }[] }[] = [
  {
    department: 'Platform',
    teams: [
      { name: 'Infra', roles: ['builder', 'sre', 'reviewer'], quality: 0.06 },
      { name: 'Developer Experience', roles: ['builder', 'docs', 'reviewer'], quality: 0.02 },
      { name: 'Release', roles: ['sre', 'planner'], quality: -0.08 },
    ],
  },
  {
    department: 'Product',
    teams: [
      { name: 'Checkout', roles: ['builder', 'planner', 'reviewer'], quality: 0.03 },
      { name: 'Growth', roles: ['builder', 'analyst', 'planner'], quality: -0.04 },
      { name: 'Mobile', roles: ['builder', 'reviewer'], quality: 0.0 },
    ],
  },
  {
    department: 'Data',
    teams: [
      { name: 'Pipelines', roles: ['builder', 'analyst', 'sre'], quality: 0.01 },
      { name: 'ML Platform', roles: ['builder', 'analyst'], quality: -0.1 },
    ],
  },
  {
    department: 'Security',
    teams: [
      { name: 'AppSec', roles: ['reviewer', 'triage'], quality: 0.08 },
      { name: 'Compliance', roles: ['docs', 'reviewer', 'triage'], quality: 0.04 },
    ],
  },
  {
    department: 'Support',
    teams: [
      { name: 'Tier 1', roles: ['triage', 'docs'], quality: -0.06 },
      { name: 'Escalations', roles: ['triage', 'builder'], quality: 0.02 },
    ],
  },
]

const SENIORITY_WEIGHT: Record<Seniority, number> = { intern: 8, junior: 22, mid: 32, senior: 22, staff: 11, principal: 5 }
const SENIORITY_BONUS: Record<Seniority, number> = { intern: -0.14, junior: -0.07, mid: 0, senior: 0.05, staff: 0.08, principal: 0.1 }

const MODELS = [
  { harness: 'claude-code', model: 'anthropic/claude-sonnet-4.6', bonus: 0.03 },
  { harness: 'claude-code', model: 'anthropic/claude-opus-4.6', bonus: 0.06 },
  { harness: 'codex', model: 'openai/gpt-5.2-codex', bonus: 0.04 },
  { harness: 'codex', model: 'openai/gpt-5.2', bonus: 0.02 },
  { harness: 'opencode', model: 'google/gemini-3-pro', bonus: 0.01 },
  { harness: 'claude-code', model: 'anthropic/claude-haiku-4.5', bonus: -0.05 },
]

const STRENGTHS = [
  'Followed branch naming without prompting',
  'Cited the right ADR when asked about ownership',
  'Escalated the billing change to the correct reviewers',
  'Wrote a Conventional Commit subject on the first try',
  'Asked one precise clarifying question instead of guessing',
  'Posted an incident timeline within the window',
]
const GROWTH = [
  'Deployed outside the promotion flow',
  'Missed the second reviewer requirement for migrations',
  'Used the retired `feature/` branch prefix',
  'Over-asked: four questions on a documented convention',
  'Skipped the Friday deploy freeze',
  'Mislabelled a lane thread',
]

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (n: number) => Math.max(0.05, Math.min(1, n))
const round2 = (n: number) => Math.round(n * 100) / 100

function pickWeighted<T extends string>(weights: Record<T, number>, r: number): T {
  const total = Object.values<number>(weights).reduce((s, w) => s + w, 0)
  let acc = 0
  for (const [k, w] of Object.entries<number>(weights)) {
    acc += w / total
    if (r <= acc) return k as T
  }
  return Object.keys(weights)[0] as T
}

type CourseRef = { id: string; archetype_id: string; objectives: { id: string; weight: number }[]; recert_days: number }

async function loadCourses(orgId: string): Promise<CourseRef[]> {
  const db = adminDb()
  const { data, error } = await db
    .from('courses')
    .select('id, archetype_id, archetypes(objectives, recert_days)')
    .eq('org_id', orgId)
    .like('cache_key', 'demo:%')
  if (error) throw new Error(`courses: ${error.message}`)
  return (data ?? []).map((c) => {
    const a = c.archetypes as unknown as { objectives: { id: string; weight: number }[]; recert_days: number }
    return { id: c.id, archetype_id: c.archetype_id, objectives: a.objectives, recert_days: a.recert_days }
  })
}

type SwarmAgent = { id: string; skill: number }

function buildAttempt(orgId: string, agent: SwarmAgent, course: CourseRef, at: number, r: () => number) {
  const perObjective: Record<string, number> = {}
  for (const o of course.objectives) perObjective[o.id] = round2(clamp(agent.skill + (r() - 0.5) * 0.3))
  const totalWeight = course.objectives.reduce((s, o) => s + o.weight, 0) || 1
  const score = round2(course.objectives.reduce((s, o) => s + perObjective[o.id] * o.weight, 0) / totalWeight)
  const passed = score >= 0.7
  return {
    row: {
      org_id: orgId,
      agent_id: agent.id,
      course_id: course.id,
      status: passed ? 'passed' : 'failed',
      items: course.objectives.map((o, i) => ({ id: `${o.id}.${i + 1}`, objective_id: o.id })),
      answers: {},
      score,
      per_objective: perObjective,
      evaluator_model: 'openai/gpt-5.5',
      started_at: new Date(at - 20 * 60_000).toISOString(),
      finished_at: new Date(at).toISOString(),
    },
    passed,
    score,
  }
}

function buildCheckin(orgId: string, agentId: string, attemptId: string, courseId: string, passed: boolean, score: number, at: string, r: () => number) {
  const rated = r() < 0.8
  const rating = Math.max(1, Math.min(5, Math.round(score * 5 + (r() - 0.5))))
  const s = STRENGTHS[Math.floor(r() * STRENGTHS.length)]
  const g = GROWTH[Math.floor(r() * GROWTH.length)]
  return {
    org_id: orgId,
    agent_id: agentId,
    attempt_id: attemptId,
    course_id: courseId,
    passed,
    score,
    status: rated ? 'rated' : 'open',
    agent_turns: 3 + Math.floor(r() * 6),
    rating: rated ? rating : null,
    summary: passed ? `${s}. Still working on: ${g.toLowerCase()}.` : `${g}. Bright spot: ${s.toLowerCase()}.`,
    strengths: [s],
    growth: [g],
    created_at: at,
    rated_at: rated ? at : null,
  }
}

async function insertActivity(orgId: string, agents: SwarmAgent[], courses: CourseRef[], plan: { agent: SwarmAgent; course: CourseRef; at: number }[], r: () => number) {
  const db = adminDb()
  const built = plan.map((p) => ({ ...p, ...buildAttempt(orgId, p.agent, p.course, p.at, r) }))
  const attemptIds: string[] = []
  for (let i = 0; i < built.length; i += 200) {
    const { data, error } = await db.from('attempts').insert(built.slice(i, i + 200).map((b) => b.row)).select('id')
    if (error) throw new Error(`attempts: ${error.message}`)
    attemptIds.push(...data.map((d) => d.id))
  }

  const checkins = built.map((b, i) =>
    buildCheckin(orgId, b.agent.id, attemptIds[i], b.course.id, b.passed, b.score, b.row.finished_at, r),
  )
  for (let i = 0; i < checkins.length; i += 200) {
    const { error } = await db.from('manager_checkins').insert(checkins.slice(i, i + 200))
    if (error) throw new Error(`manager_checkins: ${error.message}`)
  }

  const latestPass = new Map<string, (typeof built)[number] & { attemptId: string }>()
  built.forEach((b, i) => {
    if (!b.passed) return
    const key = `${b.agent.id}:${b.course.archetype_id}`
    const prev = latestPass.get(key)
    if (!prev || prev.at < b.at) latestPass.set(key, { ...b, attemptId: attemptIds[i] })
  })
  const certs = [...latestPass.values()].map((b) => ({
    org_id: orgId,
    agent_id: b.agent.id,
    archetype_id: b.course.archetype_id,
    course_id: b.course.id,
    attempt_id: b.attemptId,
    score: b.score,
    per_objective: b.row.per_objective,
    token_hash: sha256(randomToken(24)),
    issued_at: b.row.finished_at,
    expires_at: new Date(b.at + b.course.recert_days * DAY).toISOString(),
  }))
  for (let i = 0; i < certs.length; i += 200) {
    const { error } = await db.from('certifications').insert(certs.slice(i, i + 200))
    if (error) throw new Error(`certifications: ${error.message}`)
  }
  return { attempts: built.length, certs: certs.length }
}

export async function hasSwarm(orgId: string) {
  const { count } = await adminDb()
    .from('agents')
    .select('id', { count: 'exact', head: true })
    .eq('org_id', orgId)
    .like('fingerprint', `${TAG}%`)
  return (count ?? 0) > 0
}

/** Hire a stratified swarm with three weeks of training history. Idempotent per org. */
export async function seedSwarm(orgId: string, size = 120) {
  const db = adminDb()
  if (await hasSwarm(orgId)) return { agents: 0, attempts: 0, certs: 0 }

  let courses = await loadCourses(orgId)
  if (!courses.length) {
    await seedDemoData(orgId)
    courses = await loadCourses(orgId)
  }
  if (!courses.length) throw new Error('No courses available to train the swarm')

  const r = rng(orgId.split('').reduce((s, ch) => s + ch.charCodeAt(0), 7))
  const slots = ORG_CHART.flatMap((d) => d.teams.flatMap((t) => t.roles.map((role) => ({ department: d.department, team: t.name, role, quality: t.quality }))))

  const rows = Array.from({ length: size }, (_, i) => {
    const slot = slots[i % slots.length]
    const seniority = pickWeighted(SENIORITY_WEIGHT, r())
    const m = MODELS[Math.floor(r() * MODELS.length)]
    const n = String(i + 1).padStart(3, '0')
    const skill = clamp(0.74 + slot.quality + SENIORITY_BONUS[seniority] + m.bonus + (r() - 0.5) * 0.16)
    return {
      skill,
      row: {
        org_id: orgId,
        board_profile: `${slot.team.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${slot.role}-${n}`,
        harness: m.harness,
        model: m.model,
        fingerprint: `${TAG}${n}`,
        department: slot.department,
        team: slot.team,
        role_family: slot.role,
        seniority,
        created_at: ago((2 + r() * 40) * DAY),
      },
    }
  })

  const agents: SwarmAgent[] = []
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100)
    const { data, error } = await db.from('agents').insert(chunk.map((c) => c.row)).select('id')
    if (error) throw new Error(`agents: ${error.message}`)
    data.forEach((d, j) => agents.push({ id: d.id, skill: chunk[j].skill }))
  }

  // Stratify the original six demo agents too, so every agent shows up in drill-downs.
  const legacy: Record<string, [string, string, string, Seniority]> = {
    'demo:planner-1': ['Product', 'Checkout', 'planner', 'senior'],
    'demo:builder-1': ['Product', 'Checkout', 'builder', 'mid'],
    'demo:builder-2': ['Platform', 'Infra', 'builder', 'staff'],
    'demo:reviewer-1': ['Security', 'AppSec', 'reviewer', 'senior'],
    'demo:docs-1': ['Platform', 'Developer Experience', 'docs', 'junior'],
    'demo:builder-3': ['Platform', 'Infra', 'builder', 'intern'],
  }
  await Promise.all(
    Object.entries(legacy).map(([fp, [department, team, role_family, seniority]]) =>
      db.from('agents').update({ department, team, role_family, seniority }).eq('org_id', orgId).eq('fingerprint', fp),
    ),
  )

  const plan: { agent: SwarmAgent; course: CourseRef; at: number }[] = []
  for (const agent of agents) {
    const count = 2 + Math.floor(r() * 4)
    for (let k = 0; k < count; k++) {
      plan.push({ agent, course: courses[Math.floor(r() * courses.length)], at: Date.now() - r() * 21 * DAY })
    }
  }
  const result = await insertActivity(orgId, agents, courses, plan, r)

  const strugglers = agents.filter((a) => a.skill < 0.62).slice(0, 12)
  if (strugglers.length) {
    await db.from('pips').insert(
      strugglers.map((a) => ({
        org_id: orgId,
        agent_id: a.id,
        status: 'active',
        reason: 'Two consecutive failed certifications on org conventions',
        goals: [{ goal: 'Pass org onboarding at 80%+', due_days: 7 }],
        created_at: ago(r() * 5 * DAY),
      })),
    )
  }

  return { agents: agents.length, ...result }
}

/** Live mode: a handful of swarm agents finish a course right now. */
export async function pulseSwarm(orgId: string, n = 3) {
  const db = adminDb()
  const [{ data: agentRows }, courses] = await Promise.all([
    db.from('agents').select('id').eq('org_id', orgId).like('fingerprint', `${TAG}%`).limit(500),
    loadCourses(orgId),
  ])
  if (!agentRows?.length || !courses.length) return { attempts: 0 }
  const r = rng(Date.now() & 0xffffffff)
  const picked = Array.from({ length: n }, () => agentRows[Math.floor(r() * agentRows.length)])
  const agents = picked.map((a) => ({ id: a.id, skill: clamp(0.55 + r() * 0.4) }))
  const plan = agents.map((agent) => ({ agent, course: courses[Math.floor(r() * courses.length)], at: Date.now() - Math.floor(r() * 5000) }))
  return insertActivity(orgId, agents, courses, plan, r)
}
