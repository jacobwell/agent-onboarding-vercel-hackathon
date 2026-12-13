'use client'

import { useState } from 'react'
import { useEveAgent } from 'eve/react'
import { openInteractions } from 'eve/events'
import { ArrowUp, Loader2, ShieldCheck } from 'lucide-react'
import { Streamdown } from 'streamdown'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const STARTERS = [
  'Run the weekly review',
  'Who needs coaching this week?',
  'Show the HR queue',
  'Find course gaps and propose fixes',
]

export function HrChat() {
  const agent = useEveAgent()
  const [draft, setDraft] = useState('')
  const busy = agent.status !== 'idle'

  const pending = openInteractions(agent.view).filter(
    (item) => item.request.kind !== 'sign-in' && item.answer === undefined,
  )

  function send(text: string) {
    const message = text.trim()
    if (!message || agent.status === 'resuming') return
    setDraft('')
    void agent.send(message)
  }

  return (
    <section aria-label="HR agent" className="flex flex-col overflow-hidden rounded-lg border bg-card">
      <div className="flex min-h-80 flex-col gap-4 p-4 md:p-6" aria-live="polite">
        {agent.messages.length === 0 ? (
          <div className="flex flex-col gap-4">
            <p className="max-w-prose text-pretty text-muted-foreground">
              Ask about any agent, course, 1:1, or PIP. Try one of these:
            </p>
            <div className="flex flex-wrap gap-2">
              {STARTERS.map((s) => (
                <Button key={s} variant="outline" size="sm" onClick={() => send(s)}>
                  {s}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          agent.messages.map((message) => (
            <article
              key={message.id}
              className={cn('flex flex-col gap-2', message.role === 'user' && 'items-end')}
            >
              {message.parts.map((part, i) => {
                if (part.type === 'text' && message.role === 'assistant') {
                  return (
                    <Streamdown key={part.id ?? i} className="max-w-prose text-pretty leading-relaxed">
                      {part.text}
                    </Streamdown>
                  )
                }
                if (part.type === 'text') {
                  return (
                    <p
                      key={part.id ?? i}
                      className={cn(
                        'max-w-prose text-pretty whitespace-pre-wrap leading-relaxed',
                        message.role === 'user' && 'rounded-lg bg-secondary px-3 py-2 text-secondary-foreground',
                      )}
                    >
                      {part.text}
                    </p>
                  )
                }
                if (part.type === 'tool' && !part.hidden) {
                  return (
                    <p key={part.callId ?? i} className="font-mono text-xs text-muted-foreground">
                      {part.label}
                    </p>
                  )
                }
                return null
              })}
            </article>
          ))
        )}

        {pending.map(({ interactionId, request }) => (
          <fieldset
            key={interactionId}
            disabled={agent.status === 'resuming'}
            className="flex flex-col gap-3 rounded-lg border border-primary/40 bg-background p-4"
          >
            <legend className="flex items-center gap-2 px-1 text-sm font-medium">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              {request.kind === 'approval' ? 'Approval required' : 'Question'}
            </legend>
            <p className="text-pretty text-sm leading-relaxed">{request.prompt}</p>
            <div className="flex flex-wrap gap-2">
              {request.options?.map((option, idx) => (
                <Button
                  key={option.id}
                  size="sm"
                  variant={idx === 0 ? 'default' : 'outline'}
                  onClick={() => void agent.respond([{ interactionId, optionId: option.id }])}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </fieldset>
        ))}

        {busy ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Working
          </p>
        ) : null}
      </div>

      <form
        className="flex items-end gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault()
          send(draft)
        }}
      >
        <label htmlFor="hr-message" className="sr-only">
          Message the HR agent
        </label>
        <textarea
          id="hr-message"
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              e.preventDefault()
              send(draft)
            }
          }}
          placeholder="Assign the escalation course to every agent rated under 3…"
          disabled={agent.status === 'resuming'}
          className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-relaxed outline-none placeholder:text-muted-foreground"
        />
        <Button type="submit" size="icon" disabled={!draft.trim() || agent.status === 'resuming'} aria-label="Send">
          <ArrowUp className="size-4" aria-hidden="true" />
        </Button>
      </form>
    </section>
  )
}
