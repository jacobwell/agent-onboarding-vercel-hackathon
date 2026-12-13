import 'server-only'
import { randomUUID } from 'node:crypto'
import { adminDb } from '@/lib/supabase/admin'

const BASE = 'https://firstday.dev'
const ADL = 'http://adlnet.gov/expapi/verbs/'

export const VERBS = {
  launched: ADL + 'launched',
  experienced: ADL + 'experienced',
  answered: ADL + 'answered',
  passed: ADL + 'passed',
  failed: ADL + 'failed',
  completed: ADL + 'completed',
  scored: ADL + 'scored',
  certified: BASE + '/verbs/certified',
  revoked: BASE + '/verbs/revoked',
} as const
export type Verb = keyof typeof VERBS

export const activity = {
  archetype: (org: string, slug: string, v: number) => `${BASE}/org/${org}/archetype/${slug}/v${v}`,
  course: (org: string, id: string) => `${BASE}/org/${org}/course/${id}`,
  item: (org: string, id: string) => `${BASE}/org/${org}/item/${id}`,
  boardTask: (org: string, id: string) => `${BASE}/org/${org}/board-task/${id}`,
}

export type XapiAgent = { id: string; board_profile: string; harness: string; model: string; fingerprint: string }

export async function emit(input: {
  orgId: string
  agent: XapiAgent | null
  verb: Verb
  objectId: string
  objectName?: string
  result?: Record<string, unknown>
  extensions?: Record<string, unknown>
}) {
  const ext: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(input.extensions ?? {})) ext[`${BASE}/ext/${k}`] = v
  if (input.agent) {
    ext[`${BASE}/ext/model`] = input.agent.model
    ext[`${BASE}/ext/harness`] = input.agent.harness
  }

  const statement = {
    id: randomUUID(),
    actor: input.agent
      ? {
          objectType: 'Agent',
          name: `${input.agent.board_profile} (${input.agent.model} / ${input.agent.harness})`,
          account: { homePage: 'https://vercel.com/board', name: input.agent.fingerprint },
        }
      : { objectType: 'Agent', name: 'firstday', account: { homePage: BASE, name: 'system' } },
    verb: { id: VERBS[input.verb], display: { 'en-US': input.verb } },
    object: {
      objectType: 'Activity',
      id: input.objectId,
      ...(input.objectName ? { definition: { name: { 'en-US': input.objectName } } } : {}),
    },
    ...(input.result ? { result: input.result } : {}),
    context: { extensions: ext },
    timestamp: new Date().toISOString(),
  }

  const { error } = await adminDb().from('xapi_statements').insert({
    id: statement.id,
    org_id: input.orgId,
    agent_id: input.agent?.id ?? null,
    verb: input.verb,
    object_id: input.objectId,
    statement,
  })
  if (error) console.error('[firstday] xapi insert failed', error.message)
  return statement
}
