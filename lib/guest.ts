import 'server-only'
import { createHmac, randomInt } from 'node:crypto'
import { sha256 } from '@/lib/crypto'

export const GUEST_COOKIE = 'fd_ws'
export const GUEST_EMAIL_DOMAIN = 'guest.firstday.dev'

const CODE_PATTERN = /^[a-z0-9-]{4,32}$/
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

export function normalizeGuestCode(raw: unknown) {
  const code = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
  return CODE_PATTERN.test(code) ? code : null
}

export function generateGuestCode() {
  const pick = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
  return `${pick()}-${pick()}`
}

export function guestCredentials(code: string) {
  const secret = process.env.SUPABASE_JWT_SECRET
  if (!secret) throw new Error('Guest workspaces are not configured')
  return {
    email: `ws-${sha256(`firstday-guest:${code}`).slice(0, 32)}@${GUEST_EMAIL_DOMAIN}`,
    password: createHmac('sha256', secret).update(`firstday-guest:${code}`).digest('hex'),
  }
}

export function guestBoardChannel(code: string) {
  return `ws-${sha256(`firstday-channel:${code}`).slice(0, 16)}`
}

export function displayIdentity(user: { email?: string | null; user_metadata?: Record<string, unknown> }) {
  const code = user.user_metadata?.guest_code
  if (typeof code === 'string' && user.email?.endsWith(`@${GUEST_EMAIL_DOMAIN}`)) return `ID ${code}`
  return user.email ?? ''
}
