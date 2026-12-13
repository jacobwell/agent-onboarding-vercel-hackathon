'use client'

import { useActionState } from 'react'
import { Split } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { startVariantTest, type SimFormState } from '@/app/(dash)/lab/actions'

const selectCls = 'h-9 rounded-md border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function VariantForm({ scenarios }: { scenarios: { slug: string; title: string }[] }) {
  const [state, action, pending] = useActionState<SimFormState, FormData>(startVariantTest, null)
  return (
    <form action={action} className="flex flex-col gap-4 rounded-lg border bg-card p-4 md:p-6">
      <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
        A designer agent proposes small single-change tweaks to the training doc (tone, ordering, a worked example). Rewriter agents apply them in parallel, then every variant runs against a control cohort at the same time.
      </p>
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <label className="flex flex-1 flex-col gap-1.5 text-sm">
          <span className="font-medium">Scenario</span>
          <select name="scenario" className={selectCls} defaultValue={scenarios[0]?.slug}>
            {scenarios.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Variants</span>
          <select name="variants" className={selectCls} defaultValue="3">
            {[2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n} + control
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Cohort per arm</span>
          <select name="persona_count" className={selectCls} defaultValue="50">
            {[10, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" disabled={pending}>
          <Split className="size-4" aria-hidden />
          {pending ? 'Designing variants…' : 'Run A/B test'}
        </Button>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  )
}
