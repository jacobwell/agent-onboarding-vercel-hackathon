'use client'

import { useActionState } from 'react'
import { createOrg } from '@/app/actions'
import { Field, FormError, Input } from '@/components/field'
import { Button } from '@/components/ui/button'

export function CreateOrgForm() {
  const [state, action, pending] = useActionState(createOrg, null)
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Organization name" htmlFor="name">
        <Input id="name" name="name" required minLength={2} maxLength={80} placeholder="Acme" />
      </Field>
      <Field label="Board channel" htmlFor="board_channel" hint="The channel your workers claim tasks from. Recert tasks are posted here.">
        <Input id="board_channel" name="board_channel" required pattern="[a-z0-9][a-z0-9_\-]{0,79}" placeholder="eng-swarm" className="font-mono" />
      </Field>
      <FormError message={state?.error} />
      <Button type="submit" disabled={pending}>
        {pending ? 'Creating…' : 'Create organization'}
      </Button>
    </form>
  )
}
