import 'server-only'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export function sha256(input: string) {
  return createHash('sha256').update(input).digest('hex')
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url')
}

export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}

export function agentFingerprint(orgId: string, profile: string, harness: string, model: string) {
  return sha256([orgId, profile, harness, model].join('|'))
}

/** Deterministic PRNG so an attempt's item sample is reproducible from its seed. */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = parseInt(sha256(seed).slice(0, 8), 16)
  const next = () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
