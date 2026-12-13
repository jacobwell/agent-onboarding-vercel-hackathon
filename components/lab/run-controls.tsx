'use client'

import { useEffect, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { cancelSimulation } from '@/app/(dash)/lab/actions'
import { Button } from '@/components/ui/button'

export function AutoRefresh({ active, intervalMs = 4000 }: { active: boolean; intervalMs?: number }) {
  const router = useRouter()
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => router.refresh(), intervalMs)
    return () => clearInterval(id)
  }, [active, intervalMs, router])
  return null
}

export function CancelButton({ runId }: { runId: string }) {
  const [pending, startTransition] = useTransition()
  return (
    <Button variant="outline" size="sm" disabled={pending} onClick={() => startTransition(() => cancelSimulation(runId))}>
      {pending ? 'Cancelling…' : 'Cancel run'}
    </Button>
  )
}
