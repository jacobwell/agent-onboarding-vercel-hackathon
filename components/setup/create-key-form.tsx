'use client'

import { useActionState } from 'react'
import { createApiKey } from '@/app/actions'
import { FormError, Input } from '@/components/field'
import { Button } from '@/components/ui/button'
import { CodeBlock } from './code-block'

export function CreateKeyForm() {
  const [state, action, pending] = useActionState(createApiKey, null)
  return (
    <div className="flex flex-col gap-3">
      <form action={action} className="flex flex-wrap items-center gap-2">
        <label htmlFor="key-name" className="sr-only">
          Key name
        </label>
        <Input id="key-name" name="name" required maxLength={60} placeholder="Key name, e.g. swarm-prod" className="w-64" />
        <Button type="submit" disabled={pending}>
          {pending ? 'Creating…' : 'Create key'}
        </Button>
      </form>
      <FormError message={state?.error} />
      {state?.key && (
        <div role="status" className="flex flex-col gap-2">
          <p className="text-sm font-medium">Copy this key now. You won&apos;t see it again.</p>
          <CodeBlock code={state.key} label="New API key" />
        </div>
      )}
    </div>
  )
}
