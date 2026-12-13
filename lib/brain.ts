import 'server-only'
import { embed, embedMany } from 'ai'
import { adminDb } from '@/lib/supabase/admin'
import { sha256 } from '@/lib/crypto'
import { EMBEDDING_MODEL } from '@/lib/models'
import { emit, activity } from '@/lib/xapi'
import { createRecertTask } from '@/lib/board'

const MAX_CHUNK = 900

/** Split Markdown on headings, then pack paragraphs into ~900 char chunks that keep their heading. */
export function chunkMarkdown(md: string): string[] {
  const sections = md.replace(/\r\n/g, '\n').split(/\n(?=#{1,4} )/)
  const chunks: string[] = []
  for (const section of sections) {
    const lines = section.trim().split('\n')
    const heading = /^#{1,4} /.test(lines[0] ?? '') ? lines[0] : ''
    const paras = (heading ? lines.slice(1) : lines).join('\n').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
    let buf = heading
    for (const p of paras) {
      if (buf.length + p.length + 2 > MAX_CHUNK && buf.length > heading.length) {
        chunks.push(buf.trim())
        buf = heading
      }
      buf += (buf ? '\n\n' : '') + p
    }
    if (buf.trim() && buf.trim() !== heading.trim()) chunks.push(buf.trim())
    else if (!paras.length && heading) chunks.push(heading)
  }
  return chunks.filter((c) => c.length > 0)
}

const toVector = (v: number[]) => `[${v.join(',')}]`

export async function embedQuery(text: string) {
  const { embedding } = await embed({ model: EMBEDDING_MODEL, value: text })
  return embedding
}

export type MatchedChunk = { id: string; source_id: string; source_title: string; source_version: number; text: string; similarity: number }

export async function searchBrain(orgId: string, query: string, k = 8): Promise<MatchedChunk[]> {
  const embedding = await embedQuery(query)
  const { data, error } = await adminDb().rpc('match_chunks', { p_org: orgId, p_embedding: toVector(embedding), p_k: k })
  if (error) throw new Error(`Brain search failed: ${error.message}`)
  return (data ?? []) as MatchedChunk[]
}

export type IngestResult = {
  sourceId: string
  version: number
  status: 'created' | 'unchanged' | 'updated'
  chunks: number
  drift?: { changedChunks: number; revokedCerts: number; affectedObjectives: string[] }
}

export async function ingestSource(orgId: string, input: { title: string; content: string; kind?: string; uri?: string | null }): Promise<IngestResult> {
  const db = adminDb()
  const contentHash = sha256(input.content)

  const { data: existing } = await db
    .from('brain_sources')
    .select('id, version, content_hash')
    .eq('org_id', orgId)
    .eq('title', input.title)
    .maybeSingle()

  if (existing && existing.content_hash === contentHash) {
    const { count } = await db.from('brain_chunks').select('id', { count: 'exact', head: true }).eq('source_id', existing.id).is('superseded_at', null)
    return { sourceId: existing.id, version: existing.version, status: 'unchanged', chunks: count ?? 0 }
  }

  const texts = chunkMarkdown(input.content)
  if (!texts.length) throw new Error('Source has no text to ingest')

  let sourceId: string
  let version: number
  if (existing) {
    version = existing.version + 1
    sourceId = existing.id
    const { error } = await db
      .from('brain_sources')
      .update({ content: input.content, content_hash: contentHash, version, ingested_at: new Date().toISOString(), uri: input.uri ?? null })
      .eq('id', sourceId)
    if (error) throw new Error(error.message)
  } else {
    version = 1
    const { data, error } = await db
      .from('brain_sources')
      .insert({ org_id: orgId, title: input.title, content: input.content, content_hash: contentHash, kind: input.kind ?? 'upload', uri: input.uri ?? null })
      .select('id')
      .single()
    if (error) throw new Error(error.message)
    sourceId = data.id
  }

  // Keep chunks whose text is unchanged (so courses citing them stay valid), add new ones, supersede removed ones.
  const { data: oldChunks } = await db
    .from('brain_chunks')
    .select('id, text_hash')
    .eq('source_id', sourceId)
    .is('superseded_at', null)
  const oldByHash = new Map((oldChunks ?? []).map((c) => [c.text_hash as string, c.id as string]))
  const newHashes = texts.map((t) => sha256(t))
  const keep = new Set<string>()
  const toInsert: { text: string; hash: string; ordinal: number }[] = []
  newHashes.forEach((hash, ordinal) => {
    const oldId = oldByHash.get(hash)
    if (oldId && !keep.has(oldId)) keep.add(oldId)
    else toInsert.push({ text: texts[ordinal], hash, ordinal })
  })
  const changedIds = (oldChunks ?? []).filter((c) => !keep.has(c.id)).map((c) => c.id as string)

  if (keep.size) await db.from('brain_chunks').update({ source_version: version }).in('id', [...keep])
  if (changedIds.length) await db.from('brain_chunks').update({ superseded_at: new Date().toISOString() }).in('id', changedIds)

  if (toInsert.length) {
    const { embeddings } = await embedMany({ model: EMBEDDING_MODEL, values: toInsert.map((c) => c.text) })
    const { error } = await db.from('brain_chunks').insert(
      toInsert.map((c, i) => ({
        org_id: orgId,
        source_id: sourceId,
        source_version: version,
        ordinal: c.ordinal,
        text: c.text,
        text_hash: c.hash,
        embedding: toVector(embeddings[i]),
        token_count: Math.ceil(c.text.length / 4),
      })),
    )
    if (error) throw new Error(`Chunk insert failed: ${error.message}`)
  }

  if (!existing) return { sourceId, version, status: 'created', chunks: texts.length }

  const drift = await applyDrift(orgId, sourceId, existing.version, version, changedIds)
  return { sourceId, version, status: 'updated', chunks: texts.length, drift }
}

/** changed chunks -> course objectives that cited them -> active certs on those courses -> revoke + recert. */
async function applyDrift(orgId: string, sourceId: string, oldVersion: number, newVersion: number, changedChunkIds: string[]) {
  const db = adminDb()
  let affectedObjectives: string[] = []
  let certIds: string[] = []

  if (changedChunkIds.length) {
    const { data: links } = await db
      .from('course_objective_chunks')
      .select('course_id, objective_id')
      .in('chunk_id', changedChunkIds)
    const courseIds = [...new Set((links ?? []).map((l) => l.course_id as string))]
    affectedObjectives = [...new Set((links ?? []).map((l) => l.objective_id as string))]

    if (courseIds.length) {
      const { data: certs } = await db
        .from('certifications')
        .select('id, agent_id, archetype_id, course_id, archetypes(slug, version), agents(id, board_profile, harness, model, fingerprint)')
        .eq('org_id', orgId)
        .in('course_id', courseIds)
        .is('revoked_at', null)
        .gt('expires_at', new Date().toISOString())
      certIds = (certs ?? []).map((c) => c.id as string)

      if (certIds.length) {
        await db.from('certifications').update({ revoked_at: new Date().toISOString(), revoked_reason: 'drift' }).in('id', certIds)
        const { data: org } = await db.from('orgs').select('board_channel').eq('id', orgId).single()

        for (const cert of certs ?? []) {
          const agent = cert.agents as unknown as { id: string; board_profile: string; harness: string; model: string; fingerprint: string }
          const arch = cert.archetypes as unknown as { slug: string; version: number }
          const boardTaskId = await createRecertTask(org?.board_channel ?? 'work', { profile: agent.board_profile, archetype: arch.slug, reason: 'source changed' })
          await db.from('recert_jobs').insert({
            org_id: orgId,
            certification_id: cert.id,
            reason: 'drift',
            board_task_id: boardTaskId,
            status: boardTaskId ? 'posted' : 'queued',
          })
          await emit({
            orgId,
            agent,
            verb: 'revoked',
            objectId: activity.archetype(orgId, arch.slug, arch.version),
            objectName: arch.slug,
            result: { response: 'drift' },
            extensions: { 'brain-snapshot': `${sourceId}@v${newVersion}` },
          })
        }
      }
    }
  }

  await db.from('drift_events').insert({
    org_id: orgId,
    source_id: sourceId,
    old_version: oldVersion,
    new_version: newVersion,
    changed_chunk_ids: changedChunkIds,
    affected_objectives: affectedObjectives,
    affected_cert_ids: certIds,
  })

  return { changedChunks: changedChunkIds.length, revokedCerts: certIds.length, affectedObjectives }
}
