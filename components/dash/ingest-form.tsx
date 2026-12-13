'use client'

import { useActionState } from 'react'
import { ingestBrainSource } from '@/app/actions'
import { Field, FormError, Input, Textarea } from '@/components/field'
import { Button } from '@/components/ui/button'

export function IngestForm() {
  const [state, action, pending] = useActionState(ingestBrainSource, null)
  const r = state?.result

  return (
    <form action={action} className="flex flex-col gap-4 rounded-lg border bg-card p-4">
      <Field label="Title" htmlFor="title" hint="Use the same title to publish a new version of an existing source.">
        <Input id="title" name="title" placeholder="deploy-policy.md" maxLength={200} />
      </Field>
      <Field label="Markdown file" htmlFor="file">
        <Input id="file" name="file" type="file" accept=".md,.mdx,.markdown,.txt,text/markdown,text/plain" className="py-1.5" />
      </Field>
      <Field label="Or paste content" htmlFor="content">
        <Textarea id="content" name="content" rows={8} placeholder={'# Deploy policy\n\nProduction deploys require…'} />
      </Field>
      <FormError message={state?.error} />
      {r && (
        <p role="status" className={`rounded-md px-3 py-2 text-sm leading-relaxed ${r.drift?.revokedCerts ? 'bg-stale/25 text-stale-foreground' : 'bg-accent text-accent-foreground'}`}>
          {r.status === 'unchanged'
            ? `No changes. Still v${r.version}.`
            : r.status === 'created'
              ? `Ingested v${r.version} as ${r.chunks} chunks.`
              : `Published v${r.version}: ${r.drift?.changedChunks ?? 0} chunks changed, ${r.drift?.revokedCerts ?? 0} certifications revoked.`}
        </p>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? 'Ingesting…' : 'Ingest'}
      </Button>
    </form>
  )
}
