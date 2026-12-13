import type { Audience } from './scenarios'

export type PersonaProfile = {
  kind: 'human' | 'agent'
  experience: 'new' | 'some' | 'veteran'
  attention: 'focused' | 'distracted' | 'rushed'
  learning: 'reads carefully' | 'skims' | 'learns by doing'
  language: string
  habit: string
  context: string
}

export type Persona = { idx: number; name: string; profile: PersonaProfile }

const FIRST = ['Ana', 'Marcus', 'Priya', 'Jamal', 'Sofia', 'Wei', 'Diego', 'Fatima', 'Liam', 'Keisha', 'Tomás', 'Mei', 'Omar', 'Grace', 'Ravi', 'Nia', 'Hugo', 'Yuki', 'Kofi', 'Elena', 'Sam', 'Aisha', 'Mateo', 'Hana']
const LAST = ['Reyes', 'Okafor', 'Nguyen', 'Patel', 'Kim', 'Haddad', 'Silva', 'Novak', 'Brooks', 'Mensah', 'Rossi', 'Tanaka', 'Cohen', 'Diaz', 'Ivanova', 'Walker']
const AGENT_HARNESS = ['claude-code', 'codex', 'cursor-agent', 'aider', 'custom-harness']
const AGENT_MODEL = ['frontier model', 'small fast model', 'open-weights model', 'older model']
const LANGUAGES = ['native English', 'English as a second language', 'native Spanish, basic English', 'native English, dyslexic']
const HUMAN_CONTEXT = ['first week on the job', 'covering a double shift, tired', 'transferred from another location', 'part-time student, evenings only', 'returning after two years away', 'came from a competitor with different rules']
const AGENT_CONTEXT = ['tends to be overconfident', 'follows instructions very literally', 'verbose, buries the answer', 'invents details it does not know', 'cautious, asks before acting', 'optimizes for speed over correctness']

const EXPERIENCE: PersonaProfile['experience'][] = ['new', 'new', 'some', 'some', 'veteran']
const ATTENTION: PersonaProfile['attention'][] = ['focused', 'distracted', 'rushed']
const LEARNING: PersonaProfile['learning'][] = ['reads carefully', 'skims', 'learns by doing']

function rng(seed: string) {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}

/** Deterministic, diverse cohort: same seed always yields the same people, so retests compare like with like. */
export function generatePersonas(seed: string, count: number, audience: Audience, habits: string[]): Persona[] {
  const r = rng(seed)
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]
  return Array.from({ length: count }, (_, idx) => {
    const kind: PersonaProfile['kind'] = audience === 'mixed' ? (r() < 0.5 ? 'human' : 'agent') : audience
    const name = kind === 'agent' ? `${pick(AGENT_HARNESS)}-${String(idx + 1).padStart(4, '0')}` : `${pick(FIRST)} ${pick(LAST)}`
    return {
      idx,
      name,
      profile: {
        kind,
        experience: pick(EXPERIENCE),
        attention: pick(ATTENTION),
        learning: pick(LEARNING),
        language: kind === 'agent' ? pick(AGENT_MODEL) : pick(LANGUAGES),
        habit: habits.length ? pick(habits) : 'none in particular',
        context: kind === 'agent' ? pick(AGENT_CONTEXT) : pick(HUMAN_CONTEXT),
      },
    }
  })
}

export function describePersona(p: Persona) {
  const x = p.profile
  return x.kind === 'agent'
    ? `${p.name}: AI agent on a ${x.language}, ${x.experience} to this codebase, ${x.attention}, ${x.learning}, ${x.context}. Bad habit: ${x.habit}.`
    : `${p.name}: ${x.experience} worker, ${x.language}, ${x.attention}, ${x.learning}, ${x.context}. Bad habit: ${x.habit}.`
}

export const SEGMENT_KEYS = ['experience', 'attention', 'learning', 'kind'] as const
