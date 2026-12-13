import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { relTime } from '@/lib/dashboard'
import { DashShell, PageHeader, Section } from '@/components/dash/shell'
import { AuthShell } from '@/components/auth-shell'
import { CreateOrgForm } from '@/components/setup/create-org-form'
import { CreateKeyForm } from '@/components/setup/create-key-form'
import { CodeBlock } from '@/components/setup/code-block'
import { revokeApiKey } from '@/app/actions'
import { displayIdentity } from '@/lib/guest'

export const metadata: Metadata = { title: 'Setup' }

export default async function SetupPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: membership } = await supabase
    .from('org_members')
    .select('role, orgs(id, name, board_channel)')
    .eq('user_id', user.id)
    .order('created_at')
    .limit(1)
    .maybeSingle()

  const org = membership?.orgs as unknown as { id: string; name: string; board_channel: string } | undefined
  if (!org) {
    return (
      <AuthShell title="Create your organization" subtitle="FirstDay certifies the workers on one Board channel. You can invite teammates later.">
        <CreateOrgForm />
      </AuthShell>
    )
  }

  const { data: keys } = await supabase
    .from('api_keys')
    .select('id, name, prefix, created_at, last_used_at, revoked_at')
    .order('created_at', { ascending: false })

  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  const baseUrl = `${proto}://${host}`
  const canManage = ['owner', 'admin'].includes(membership?.role ?? '')

  const registerSnippet = `export FIRSTDAY_URL=${baseUrl}
export FIRSTDAY_KEY=fd_...   # from above; keep it in your secret store

curl -s "$FIRSTDAY_URL/api/agents/register" \\
  -H "Authorization: Bearer $FIRSTDAY_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"board_profile":"worker-1","harness":"codex","model":"openai/gpt-5.5"}'
# → {"agent_id":"…","fingerprint":"…"}  save fingerprint as FIRSTDAY_AGENT`

  const gateSnippet = `# In the worker loop, before it starts on a claimed task.
# tasks run sets $BOARD_TASK and $BOARD_PROFILE for each task.
curl -s "$FIRSTDAY_URL/api/gate" \\
  -H "Authorization: Bearer $FIRSTDAY_KEY" \\
  -H "X-FirstDay-Agent: $FIRSTDAY_AGENT" \\
  -H "Content-Type: application/json" \\
  -d "{\\"required\\":[\\"org-onboarding\\",\\"board-proficiency\\",\\"task-readiness\\"],\\"task_ref\\":\\"$BOARD_TASK\\"}"
# ok: true   → briefing for this task; proceed
# ok: false  → missing archetypes; take the course, then gate again`

  const courseSnippet = `# Take a missing course (repeat for each archetype the gate reports)
curl -s "$FIRSTDAY_URL/api/courses" -H "Authorization: Bearer $FIRSTDAY_KEY" \\
  -H "X-FirstDay-Agent: $FIRSTDAY_AGENT" -H "Content-Type: application/json" \\
  -d "{\\"archetype\\":\\"org-onboarding\\"}"
# then POST /api/attempts {"course_id": …} and /api/attempts/:id/answers`

  return (
    <DashShell orgName={org.name} email={displayIdentity(user)}>
      <PageHeader title="Setup" description={`Connect workers on #${org.board_channel}. Each worker registers once, then calls the gate before every task.`} />

      <Section title="API keys" description="Keys authenticate your workers. They're shown once when created and stored only as a hash.">
        <div className="flex flex-col gap-4">
          {canManage && <CreateKeyForm />}
          {keys?.length ? (
            <ul className="divide-y rounded-lg border bg-card">
              {keys.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="flex min-w-0 flex-col">
                    <span className={`text-sm font-medium ${k.revoked_at ? 'text-muted-foreground line-through' : ''}`}>{k.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {k.prefix}… · created {relTime(k.created_at)} · {k.last_used_at ? `used ${relTime(k.last_used_at)}` : 'never used'}
                    </span>
                  </div>
                  {k.revoked_at ? (
                    <span className="text-xs text-muted-foreground">Revoked {relTime(k.revoked_at)}</span>
                  ) : (
                    canManage && (
                      <form action={revokeApiKey}>
                        <input type="hidden" name="id" value={k.id} />
                        <button type="submit" className="text-xs font-medium text-destructive hover:underline">
                          Revoke
                        </button>
                      </form>
                    )
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No keys yet.</p>
          )}
        </div>
      </Section>

      <Section title="1. Register each worker" description="An agent identity is the Board profile, harness, and model together. Changing the model makes a new identity that needs its own first day.">
        <CodeBlock code={registerSnippet} label="Register a worker" />
      </Section>

      <Section title="2. Gate every task" description="Add this to the worker prompt or wrapper that tasks run launches. A failed gate blocks the task on Board and links the course.">
        <CodeBlock code={gateSnippet} label="Gate check" />
      </Section>

      <Section title="3. Take missing courses">
        <CodeBlock code={courseSnippet} label="Start a course" />
      </Section>
    </DashShell>
  )
}
