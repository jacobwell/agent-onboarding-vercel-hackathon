import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Download, FileImage, FileText, MonitorPlay, Presentation } from 'lucide-react'
import { DECK_SLIDES } from '@/lib/deck'

export const metadata: Metadata = {
  title: 'Slide deck · FirstDay',
  description: 'The FirstDay pitch deck: 8 slides as PDF, PNG images, or PowerPoint.',
}

const DOWNLOADS = [
  {
    href: '/deck/firstday-deck.pdf',
    file: 'firstday-deck.pdf',
    label: 'PDF',
    detail: '8 pages · 16:9 · 1.7 MB',
    Icon: FileText,
  },
  {
    href: '/deck/firstday-deck-png.zip',
    file: 'firstday-deck-png.zip',
    label: 'PNG',
    detail: '8 images · 2560×1440 · ZIP · 1.7 MB',
    Icon: FileImage,
  },
  {
    href: '/deck/firstday-deck.pptx',
    file: 'firstday-deck.pptx',
    label: 'PowerPoint',
    detail: '8 slides · speaker notes · 2.0 MB',
    Icon: Presentation,
  },
] as const

export default function DeckPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <Link href="/welcome" className="flex items-center gap-2 font-mono text-sm font-semibold">
            <span aria-hidden className="size-3 rounded-sm bg-primary" />
            FirstDay
          </Link>
          <Link
            href="/welcome"
            className="flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            <ArrowLeft aria-hidden className="size-4" />
            Back to home
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-12 md:py-16">
        <div className="flex max-w-2xl flex-col gap-4">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-primary">Slide deck</p>
          <h1 className="text-balance text-4xl font-semibold tracking-tighter md:text-6xl">The FirstDay pitch, in eight slides.</h1>
          <p className="text-pretty text-lg leading-relaxed text-muted-foreground">
            Problem, how it works, the 1:1 loop, Eye, Lab, and the numbers. Pick a format.
          </p>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DOWNLOADS.map(({ href, file, label, detail, Icon }) => (
            <li key={href}>
              <a
                href={href}
                download={file}
                className="group flex h-full flex-col gap-6 rounded-xl border bg-card p-6 text-card-foreground transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:p-8"
              >
                <span className="flex items-center justify-between">
                  <Icon aria-hidden className="size-8 text-primary" />
                  <Download
                    aria-hidden
                    className="size-5 text-muted-foreground transition-colors group-hover:text-primary"
                  />
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-2xl font-semibold tracking-tight md:text-3xl">
                    <span className="sr-only">Download </span>
                    {label}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">{detail}</span>
                </span>
              </a>
            </li>
          ))}
          <li>
            <Link
              href="/deck/play"
              className="group flex h-full flex-col gap-6 rounded-xl border border-primary bg-primary p-6 text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:p-8"
            >
              <span className="flex items-center justify-between">
                <MonitorPlay aria-hidden className="size-8" />
                <ArrowRight aria-hidden className="size-5 transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-2xl font-semibold tracking-tight md:text-3xl">Play</span>
                <span className="font-mono text-xs opacity-80">In browser · arrow keys · fullscreen</span>
              </span>
            </Link>
          </li>
        </ul>

        <section aria-labelledby="slides-heading" className="flex flex-col gap-6">
          <h2 id="slides-heading" className="text-xl font-semibold tracking-tight">
            All slides
          </h2>
          <ol className="grid gap-6 sm:grid-cols-2">
            {DECK_SLIDES.map((alt, i) => (
              <li key={alt} className="flex flex-col gap-2">
                <a
                  href={`/deck/slides/slide-${i + 1}.png`}
                  target="_blank"
                  rel="noopener"
                  className="overflow-hidden rounded-lg border bg-card transition-colors hover:border-primary"
                >
                  <Image
                    src={`/deck/slides/slide-${i + 1}.png`}
                    alt={alt}
                    width={2560}
                    height={1440}
                    sizes="(min-width: 1152px) 552px, (min-width: 640px) 50vw, 100vw"
                    priority={i < 2}
                    className="h-auto w-full"
                  />
                  <span className="sr-only"> (opens full-size PNG in a new tab)</span>
                </a>
                <span className="font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  )
}
