import 'server-only'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { HttpError } from '@/lib/auth'

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status })
}

export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    throw new HttpError(400, 'Body must be JSON')
  }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) throw new HttpError(400, `Invalid body: ${parsed.error.issues.map((i) => i.path.join('.') + ' ' + i.message).join('; ')}`)
  return parsed.data
}

export function handle(fn: (req: Request, ctx: any) => Promise<Response>) {
  return async (req: Request, ctx: any) => {
    try {
      return await fn(req, ctx)
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status)
      console.error('[firstday] api error', err)
      return json({ error: 'Internal error' }, 500)
    }
  }
}
