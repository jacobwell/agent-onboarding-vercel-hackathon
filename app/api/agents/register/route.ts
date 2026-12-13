import { z } from 'zod'
import { handle, json, parseBody } from '@/lib/api'
import { requireApiKey } from '@/lib/auth'
import { adminDb } from '@/lib/supabase/admin'
import { agentFingerprint } from '@/lib/crypto'

const schema = z.object({
  board_profile: z.string().trim().min(1).max(80),
  harness: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1).max(120),
})

export const POST = handle(async (req) => {
  const { orgId } = await requireApiKey(req)
  const body = await parseBody(req, schema)
  const fingerprint = agentFingerprint(orgId, body.board_profile, body.harness, body.model)

  const { data, error } = await adminDb()
    .from('agents')
    .upsert({ org_id: orgId, fingerprint, ...body }, { onConflict: 'org_id,fingerprint' })
    .select('id, fingerprint')
    .single()
  if (error) throw new Error(error.message)
  return json({ agent_id: data.id, fingerprint: data.fingerprint })
})
