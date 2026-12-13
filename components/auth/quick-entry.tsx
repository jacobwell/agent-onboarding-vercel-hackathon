'use client'

import { useActionState, useState } from 'react'
import { ArrowRight, Shuffle, Zap } from 'lucide-react'
import { enterWorkspace, forgetWorkspace } from '@/app/auth/guest-actions'
import { FormError } from '@/components/field'
import { Button } from '@/components/ui/button'

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length])
  return `${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`
}

export function QuickEntry({ rememberedCode }: { rememberedCode: string | null }) {
  const [state, action, pending] = useActionState(enterWorkspace, null)
  const [code, setCode] = useState('')

  return (
    <section aria-labelledby="quick-entry-h" className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 id="quick-entry-h" className="text-sm font-semibold">
          Enter with an ID
        </h2>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
          Type any code, like 0000 or 1234, or shuffle one. The same ID always opens the same workspace, and this device
          remembers it.
        </p>
      </div>

      {rememberedCode && (
        <form action={action}>
          <input type="hidden" name="code" value={rememberedCode} />
          <Button type="submit" disabled={pending} className="w-full justify-between">
            <span>
              {'Continue as '}
              <span className="font-mono">{rememberedCode}</span>
            </span>
            <ArrowRight aria-hidden className="size-4" />
          </Button>
        </form>
      )}

      <form action={action} className="flex flex-col gap-3">
        <label htmlFor="code" className="sr-only">
          Workspace ID
        </label>
        <div className="flex gap-2">
          <input
            id="code"
            name="code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="0000"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            inputMode="text"
            maxLength={32}
            className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 font-mono text-base tracking-wider outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-10"
            onClick={() => setCode(randomCode())}
            aria-label="Shuffle a new ID"
          >
            <Shuffle aria-hidden className="size-4" />
          </Button>
        </div>
        <FormError message={state?.error} />
        <div className="flex gap-2">
          <Button type="submit" disabled={pending || !code.trim()} variant={rememberedCode ? 'outline' : 'default'} className="flex-1">
            {pending ? 'Opening…' : 'Enter'}
          </Button>
          <Button
            type="submit"
            name="mode"
            value="go"
            disabled={pending}
            variant="outline"
            className="flex-1"
          >
            <Zap aria-hidden className="size-4" />
            One-click go
          </Button>
        </div>
        {pending && (
          <p className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
            New IDs get a ready-made workspace with a sample swarm. This takes a few seconds.
          </p>
        )}
      </form>

      {rememberedCode && (
        <form action={forgetWorkspace}>
          <button type="submit" className="text-xs text-muted-foreground underline-offset-4 hover:underline">
            Forget this ID on this device
          </button>
        </form>
      )}
    </section>
  )
}
