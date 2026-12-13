import { FatalError } from 'workflow'
import {
  BATCH_SIZE,
  createRound,
  finishRound,
  generateCurriculum,
  isCancelled,
  prepareRun,
  runTrialBatch,
  setRunStatus,
  type Curriculum,
} from '@/lib/sim/engine'

const WAVE = 25

async function prepareStep(runId: string) {
  'use step'
  return prepareRun(runId)
}

async function curriculumStep(runId: string) {
  'use step'
  const curriculum = await generateCurriculum(runId)
  if (!curriculum.items.length) throw new FatalError('Curriculum generation produced no exam items')
  return curriculum
}

async function roundStep(runId: string, round: number, curriculum: Curriculum) {
  'use step'
  return createRound(runId, round, curriculum)
}

async function batchStep(runId: string, roundId: string, start: number, end: number) {
  'use step'
  return runTrialBatch(runId, roundId, start, end)
}

async function cancelledStep(runId: string) {
  'use step'
  return isCancelled(runId)
}

async function finishRoundStep(runId: string, roundId: string, isLast: boolean) {
  'use step'
  return finishRound(runId, roundId, isLast)
}

async function statusStep(runId: string, patch: Record<string, unknown>) {
  'use step'
  await setRunStatus(runId, patch)
}

/** Train, test, learn, regenerate, retest: one durable run per simulation, fanned out in waves of persona batches. */
export async function simWorkflow(runId: string, personaCount: number, rounds: number) {
  'use workflow'
  try {
    await prepareStep(runId)
    let curriculum = await curriculumStep(runId)

    for (let round = 1; round <= rounds; round++) {
      const roundId = await roundStep(runId, round, curriculum)
      const batches: [number, number][] = []
      for (let s = 0; s < personaCount; s += BATCH_SIZE) batches.push([s, Math.min(s + BATCH_SIZE, personaCount)])

      for (let w = 0; w < batches.length; w += WAVE) {
        if (await cancelledStep(runId)) return { status: 'cancelled' }
        await Promise.allSettled(batches.slice(w, w + WAVE).map(([s, e]) => batchStep(runId, roundId, s, e)))
      }

      const next = await finishRoundStep(runId, roundId, round === rounds)
      if (next) curriculum = next
    }

    await statusStep(runId, { status: 'completed', finished_at: new Date().toISOString() })
    return { status: 'completed' }
  } catch (err) {
    await statusStep(runId, { status: 'failed', error: err instanceof Error ? err.message.slice(0, 500) : 'Unknown error', finished_at: new Date().toISOString() })
    throw err
  }
}
