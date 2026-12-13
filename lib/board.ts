import 'server-only'
import type { RetryInfo } from '@/lib/retry-policy'

/**
 * Board is optional for local development: every call is best-effort and returns null
 * when the deployment has no Board credentials, so the certification flow never blocks on it.
 */
async function handle() {
  try {
    const { board } = await import('@vercel/board')
    return board().as('firstday')
  } catch (err) {
    console.warn('[firstday] board unavailable', (err as Error).message)
    return null
  }
}

export async function readTaskBrief(taskRef: string): Promise<string | null> {
  try {
    const team = await handle()
    if (!team) return null
    const view = await team.thread(taskRef, { limit: 5 })
    const root = (view as { message?: { text?: string } }).message?.text ?? ''
    return root.slice(0, 4000) || null
  } catch (err) {
    console.warn('[firstday] readTaskBrief failed', (err as Error).message)
    return null
  }
}

export async function postCertResult(taskRef: string, input: {
  passed: boolean
  archetype: string
  score: number
  certId?: string
  weakObjectives?: string[]
  retry?: RetryInfo | null
}) {
  try {
    const team = await handle()
    if (!team) return null
    const pct = Math.round(input.score * 100)
    const phase = input.retry?.phase ?? 'practice'
    const text = input.passed
      ? `FirstDay: certified for \`${input.archetype}\` (${pct}%). Cert \`${input.certId}\`.\n\n\`\`\`json firstday.cert\n${JSON.stringify({ cert_id: input.certId, archetype: input.archetype, score: input.score })}\n\`\`\``
      : `FirstDay: still learning \`${input.archetype}\` (${pct}%). Weak areas: ${(input.weakObjectives ?? []).join(', ') || 'n/a'}. ${input.retry?.message ?? ''}`.trim()
    const label = input.passed ? 'certified' : phase === 'hr_review' ? 'hr-review' : phase === 'coached' ? 'coached' : 'learning'
    await team.reply(taskRef, text)
    await team.label(taskRef, { set: { firstday: label } })
    return true
  } catch (err) {
    console.warn('[firstday] postCertResult failed', (err as Error).message)
    return null
  }
}

export async function createRecertTask(channel: string, input: { profile: string; archetype: string; reason: string }) {
  try {
    const team = await handle()
    if (!team) return null
    const { task } = await team.tasks.create(channel, {
      text: `recert:${input.profile}:${input.archetype}\n\nA certification was revoked (${input.reason}). Run \`firstday gate --require ${input.archetype}\` before your next claim.`,
      labels: { firstday: 'recert', role: 'worker' },
    })
    return task.id as string
  } catch (err) {
    console.warn('[firstday] createRecertTask failed', (err as Error).message)
    return null
  }
}
