'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { start } from 'workflow/api'
import { z } from 'zod'
import { adminDb } from '@/lib/supabase/admin'
import { requireOrgForAction } from '@/lib/auth'
import { getScenario } from '@/lib/sim/scenarios'
import { simWorkflow } from '@/workflows/sim'

export type SimFormState = { error?: string } | null

export const PERSONA_OPTIONS = [10, 50, 100, 250, 500, 1000] as const

async function requireSimAdmin() {
  const { user, orgId } = await requireOrgForAction()
  const { data } = await adminDb().from('org_members').select('role').eq('org_id', orgId).eq('user_id', user.id).maybeSingle()
  if (!data || !['owner', 'admin'].includes(data.role)) throw new Error('Only org owners and admins can run simulations')
  return { user, orgId }
}

const startSchema = z.object({
  scenario: z.string().min(1).max(40),
  persona_count: z.coerce.number().int().refine((n) => (PERSONA_OPTIONS as readonly number[]).includes(n), 'Pick a cohort size'),
  rounds: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(80).optional(),
  task: z.string().trim().max(400).optional(),
  source_md: z.string().trim().max(20000).optional(),
})

export async function startSimulation(_prev: SimFormState, formData: FormData): Promise<SimFormState> {
  let runId: string
  try {
    const { user, orgId } = await requireSimAdmin()
    const parsed = startSchema.safeParse(Object.fromEntries(formData))
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' }
    const input = parsed.data

    const { count } = await adminDb()
      .from('sim_runs')
      .select('id', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .in('status', ['queued', 'running'])
    if ((count ?? 0) >= 2) return { error: 'Two simulations are already running. Wait for one to finish or cancel it.' }

    let fields: { scenario_slug: string; title: string; task: string; source_md: string; objectives: unknown[] }
    if (input.scenario === 'custom') {
      if (!input.title || input.title.length < 3) return { error: 'Give the custom scenario a title' }
      if (!input.task || input.task.length < 10) return { error: 'Describe the job task in a sentence' }
      if (!input.source_md || input.source_md.length < 200) return { error: 'Paste a training document of at least 200 characters' }
      fields = { scenario_slug: 'custom', title: input.title, task: input.task, source_md: input.source_md, objectives: [] }
    } else {
      const s = getScenario(input.scenario)
      if (!s) return { error: 'Unknown scenario' }
      fields = { scenario_slug: s.slug, title: s.title, task: s.task, source_md: s.source_md, objectives: s.objectives }
    }

    const { data: run, error } = await adminDb()
      .from('sim_runs')
      .insert({ ...fields, org_id: orgId, created_by: user.id, persona_count: input.persona_count, rounds: input.rounds })
      .select('id')
      .single()
    if (error || !run) return { error: 'Could not create the simulation' }
    runId = run.id

    const wf = await start(simWorkflow, [run.id, input.persona_count, input.rounds])
    await adminDb().from('sim_runs').update({ workflow_run_id: wf.runId }).eq('id', run.id)
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Something went wrong' }
  }
  revalidatePath('/lab')
  redirect(`/lab/${runId}`)
}

export async function cancelSimulation(runId: string) {
  const { orgId } = await requireSimAdmin()
  const id = z.string().uuid().parse(runId)
  await adminDb()
    .from('sim_runs')
    .update({ status: 'cancelled', finished_at: new Date().toISOString() })
    .eq('id', id)
    .eq('org_id', orgId)
    .in('status', ['queued', 'running'])
  revalidatePath(`/lab/${id}`)
}
