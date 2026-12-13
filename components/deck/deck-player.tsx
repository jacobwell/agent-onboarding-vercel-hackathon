'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Maximize, Minimize, X } from 'lucide-react'
import { DECK_SLIDES, slideSrc } from '@/lib/deck'

const LAST = DECK_SLIDES.length - 1

export function DeckPlayer({ initialSlide }: { initialSlide: number }) {
  const [index, setIndex] = useState(initialSlide)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const swipeStartX = useRef<number | null>(null)

  const go = useCallback((next: number) => {
    const clamped = Math.min(LAST, Math.max(0, next))
    setIndex(clamped)
    window.history.replaceState(null, '', `/deck/play?s=${clamped + 1}`)
  }, [])

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen()
    else stageRef.current?.requestFullscreen?.()
  }, [])

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
          e.preventDefault()
          go(index + 1)
          break
        case 'ArrowLeft':
        case 'PageUp':
          e.preventDefault()
          go(index - 1)
          break
        case 'Home':
          go(0)
          break
        case 'End':
          go(LAST)
          break
        case 'f':
        case 'F':
          toggleFullscreen()
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, go, toggleFullscreen])

  return (
    <div
      ref={stageRef}
      className="flex h-dvh flex-col bg-foreground text-background"
      onPointerDown={(e) => {
        swipeStartX.current = e.clientX
      }}
      onPointerUp={(e) => {
        if (swipeStartX.current === null) return
        const dx = e.clientX - swipeStartX.current
        swipeStartX.current = null
        if (Math.abs(dx) > 50) go(dx < 0 ? index + 1 : index - 1)
      }}
    >
      <div className="flex min-h-0 flex-1 items-center justify-center p-4 md:p-8">
        <div className="relative aspect-video max-h-full w-full max-w-[calc((100dvh-8rem)*16/9)] overflow-hidden rounded-md shadow-2xl">
          {DECK_SLIDES.map((alt, i) => (
            <Image
              key={alt}
              src={slideSrc(i)}
              alt={alt}
              fill
              sizes="100vw"
              priority={i <= 1}
              aria-hidden={i !== index}
              className={`object-contain transition-opacity duration-300 ${i === index ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
              draggable={false}
            />
          ))}
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            className="absolute inset-y-0 left-0 w-1/3 cursor-w-resize disabled:cursor-default"
            aria-label="Previous slide"
          />
          <button
            type="button"
            onClick={() => go(index + 1)}
            disabled={index === LAST}
            className="absolute inset-y-0 right-0 w-2/3 cursor-e-resize disabled:cursor-default"
            aria-label="Next slide"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 px-4 pb-4 md:px-8 md:pb-6">
        <Link
          href="/deck"
          className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-background/70 transition-colors hover:text-background"
        >
          <X aria-hidden className="size-4" />
          Exit
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            className="rounded-md p-2 text-background/80 transition-colors hover:bg-background/10 hover:text-background disabled:opacity-30"
            aria-label="Previous slide"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <p className="min-w-16 text-center font-mono text-sm tabular-nums" aria-live="polite">
            {index + 1} / {DECK_SLIDES.length}
          </p>
          <button
            type="button"
            onClick={() => go(index + 1)}
            disabled={index === LAST}
            className="rounded-md p-2 text-background/80 transition-colors hover:bg-background/10 hover:text-background disabled:opacity-30"
            aria-label="Next slide"
          >
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={toggleFullscreen}
          className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-background/70 transition-colors hover:text-background"
        >
          {isFullscreen ? <Minimize aria-hidden className="size-4" /> : <Maximize aria-hidden className="size-4" />}
          <span className="hidden sm:inline">{isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}</span>
          <span className="sr-only sm:hidden">{isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}</span>
        </button>
      </div>

      <div className="h-1 bg-background/10" aria-hidden>
        <div className="h-full bg-primary transition-all duration-300" style={{ width: `${((index + 1) / DECK_SLIDES.length) * 100}%` }} />
      </div>
    </div>
  )
}
