'use client'

import { useActionState } from 'react'
import { loadDemoData, removeDemoData } from '@/app/actions'

export function LoadDemoData() {
  const [state, action, pending] = useActionState(loadDemoData, null)
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-dashed bg-card p-4 md:flex-row md:items-center md:justify-between">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">No agents yet</p>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          Load six demo workers with certifications, Board outcomes, and a handbook change that revoked four certs two hours ago.
        </p>
        {state?.error && (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        )}
      </div>
      <form action={action}>
        <button
          type="submit"
          disabled={pending}
          className="h-9 shrink-0 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {pending ? 'Loading…' : 'Load demo data'}
        </button>
      </form>
    </div>
  )
}

export function ClearDemoData() {
  const [state, action, pending] = useActionState(removeDemoData, null)
  return (
    <form action={action} className="flex items-center gap-3">
      {state?.error && (
        <span role="alert" className="text-xs text-destructive">
          {state.error}
        </span>
      )}
      <button
        type="submit"
        disabled={pending}
        className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-60"
      >
        {pending ? 'Clearing…' : 'Clear demo data'}
      </button>
    </form>
  )
}
