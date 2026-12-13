import type { Metadata } from 'next'
import { DeckPlayer } from '@/components/deck/deck-player'
import { DECK_SLIDES } from '@/lib/deck'

export const metadata: Metadata = {
  title: 'Play deck · FirstDay',
  description: 'Present the FirstDay pitch deck in your browser.',
}

export default async function PlayDeckPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams
  const requested = Number.parseInt(s ?? '1', 10)
  const initialSlide = Number.isFinite(requested) ? Math.min(DECK_SLIDES.length, Math.max(1, requested)) - 1 : 0

  return (
    <main>
      <h1 className="sr-only">FirstDay pitch deck</h1>
      <DeckPlayer initialSlide={initialSlide} />
    </main>
  )
}
