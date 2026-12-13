import { z } from 'zod'
import { handle, json, parseBody } from '@/lib/api'
import { requireApiKey } from '@/lib/auth'
import { ingestSource } from '@/lib/brain'

export const maxDuration = 120

const schema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().min(1).max(400_000),
  kind: z.enum(['upload', 'url', 'repo', 'board_channel']).optional(),
  uri: z.string().max(1000).nullish(),
})

export const POST = handle(async (req) => {
  const { orgId } = await requireApiKey(req)
  const body = await parseBody(req, schema)
  return json(await ingestSource(orgId, body))
})
