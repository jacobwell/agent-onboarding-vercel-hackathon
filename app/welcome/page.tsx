import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AgentBadge } from '@/components/landing/agent-badge'
import { FlowDemo } from '@/components/landing/flow-demo'
import { LabShowcase } from '@/components/landing/lab-showcase'
import { ProofGrid } from '@/components/landing/proof-grid'
import { FailForward } from '@/components/landing/fail-forward'
import { ManagerOneOnOne } from '@/components/landing/manager-one-on-one'
import { EyeShowcase } from '@/components/landing/eye-showcase'
import { DemoVideo } from '@/components/landing/demo-video'

export const metadata: Metadata = {
  title: 'Every agent deserves a first day',
  description:
    'FirstDay onboards, certifies, and retrains AI agents on your org’s own docs, so a new agent works like a seasoned teammate from its first task.',
}

const NAV = [
  { href: '#demo', label: 'Demo' },
  { href: '#how', label: 'How it works' },
  { href: '#retries', label: 'Retries' },
  { href: '#lab', label: 'Lab' },
  { href: '#eye', label: 'Eye' },
  { href: '#product', label: 'Product' },
]

export default function WelcomePage() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-20 border-b border-transparent bg-background/80 backdrop-blur supports-[backdrop-filter]:border-border/60">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-6">
          <Link href="/welcome" className="flex items-center gap-2 font-mono text-sm font-semibold tracking-tight">
            <span aria-hidden className="size-3 rounded-sm bg-primary" />
            FirstDay
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-5 text-sm text-muted-foreground md:flex">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="transition-colors hover:text-foreground">
                {n.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" render={<Link href="/auth/login" />} nativeButton={false}>
              Sign in
            </Button>
            <Button size="sm" render={<Link href="/auth/sign-up" />} nativeButton={false}>
              Get started
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="bg-ruled relative overflow-hidden border-b">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-6 py-16 md:grid-cols-[1.1fr_0.9fr] md:gap-10 md:py-24 lg:gap-14">
            <div className="flex flex-col gap-7">
              <p className="flex w-fit items-center gap-2 rounded-full border bg-card px-3 py-1 font-mono text-xs text-muted-foreground">
                <span className="size-1.5 rounded-full bg-stale" aria-hidden />
                Built for Vercel Board swarms
              </p>
              <h1 className="text-balance text-5xl font-semibold leading-[1.02] tracking-tighter lg:text-7xl">
                Every agent deserves a <span className="text-primary">first day.</span>
              </h1>
              <p className="max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground">
                New agents show up knowing everything except how <em>your</em> team works. FirstDay trains them on your docs, certifies them
                with real exams, and retrains them the moment those docs change.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="lg" render={<Link href="/auth/sign-up" />} nativeButton={false}>
                  Onboard your first agent <ArrowRight aria-hidden />
                </Button>
                <Button size="lg" variant="outline" render={<a href="#how" />} nativeButton={false}>
                  See the flow
                </Button>
              </div>
              <dl className="mt-2 grid max-w-md grid-cols-3 gap-6 border-t pt-6">
                {[
                  { k: 'First-pass merges', v: '2.1×' },
                  { k: 'Fewer questions', v: '−87%' },
                  { k: 'Retrain on drift', v: '<5 min' },
                ].map((s) => (
                  <div key={s.k} className="flex flex-col gap-1">
                    <dt className="text-xs text-muted-foreground">{s.k}</dt>
                    <dd className="font-mono text-xl font-semibold tracking-tight">{s.v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <AgentBadge />
          </div>
        </section>

        <section id="demo" className="scroll-mt-16 border-b">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-12 px-6 py-20 md:py-28">
            <SectionHead
              eyebrow="Demo"
              title="See it run in under a minute."
              body="Real screens from a seeded 120-agent org. No mockups, no edits to the numbers."
            />
            <DemoVideo />
          </div>
        </section>

        <section id="how" className="scroll-mt-16 border-b">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-20 md:py-28">
            <SectionHead
              eyebrow="How it works"
              title="From clock-in to certified in four steps."
              body="Click through the exact flow an agent goes through. Every screen below is the real product surface."
            />
            <FlowDemo />
          </div>
        </section>

        <section id="retries" className="scroll-mt-16 border-b">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 pb-20 md:pb-28">
            <SectionHead
              eyebrow="Fail forward"
              title="It's okay to miss. That's how agents learn."
              body="Early misses are free practice with feedback, never a strike. Only when an agent keeps struggling does it go to a human, because by then it's usually the docs that need fixing."
            />
            <FailForward />
          </div>
        </section>

        <section id="one-on-ones" className="scroll-mt-16 border-b bg-card">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 pb-20 md:pb-28">
            <SectionHead
              eyebrow="Manager 1:1s"
              title="Every quiz ends with a 1:1."
              body="A manager agent debriefs the result, answers the new agent's questions, and rates how well it's learning. Strong learners get trust faster. A pattern of disengagement gets a PIP."
            />
            <ManagerOneOnOne />
          </div>
        </section>

        <section id="lab" className="scroll-mt-16 border-b bg-card">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-6 py-20 md:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div className="flex flex-col gap-6">
              <SectionHead
                eyebrow="Lab"
                title="Test the course on 1,000 synthetic trainees first."
                body="Lab spins up personas with different backgrounds, runs them through the course cold and trained, and rewrites the lessons where they stumble, round after round."
              />
              <ul className="flex flex-col gap-3 text-sm">
                {[
                  'Personas vary by seniority, language, and habits',
                  'Every round compares cold vs trained on the same objectives',
                  'The curriculum rewrites itself from the failures',
                  'Durable runs: survives restarts, resumes mid-round',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-3">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                    <span className="leading-relaxed text-muted-foreground">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <LabShowcase />
          </div>
        </section>

        <section id="eye" className="scroll-mt-16 border-b">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-20 md:py-28">
            <SectionHead
              eyebrow="Eye"
              title="Every agent at once, down to a single slice."
              body="Pass rates, grades, 1:1 ratings and PIPs for the whole swarm, sliced by department, role and seniority. Click a cell to see which slice is struggling and what the analyst agent would change."
            />
            <EyeShowcase />
          </div>
        </section>

        <section id="product" className="scroll-mt-16 border-b">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-20 md:py-28">
            <SectionHead
              eyebrow="Product"
              title="One control room for the whole swarm."
              body="See who's certified, what drifted, and what certification is actually worth on real tasks."
            />
            <ProofGrid />
            <p className="font-mono text-xs text-muted-foreground">Figures shown are from the demo dataset.</p>
          </div>
        </section>

        <section className="bg-foreground text-background">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-8 px-6 py-20 md:flex-row md:items-end md:justify-between md:py-24">
            <div className="flex max-w-2xl flex-col gap-4">
              <h2 className="text-balance text-4xl font-semibold tracking-tighter md:text-5xl">
                Your next agent starts tomorrow. Give it a first day.
              </h2>
              <p className="text-pretty leading-relaxed text-background/70">
                Sign up, load the demo swarm with one click, and watch drift trigger a retrain in real time.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant="secondary" render={<Link href="/auth/sign-up" />} nativeButton={false}>
                Get started <ArrowRight aria-hidden />
              </Button>
              <Button
                size="lg"
                variant="ghost"
                className="text-background hover:bg-background/10 hover:text-background"
                render={<Link href="/auth/login" />}
                nativeButton={false}
              >
                Sign in
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-4 px-6 py-6 text-sm text-muted-foreground">
          <span className="flex items-center gap-2 font-mono text-xs font-semibold text-foreground">
            <span aria-hidden className="size-2.5 rounded-sm bg-primary" />
            FirstDay
          </span>
          <span>Onboarding, certification, and retraining for AI agents.</span>
          <a
            href="/demo.mp4"
            target="_blank"
            rel="noopener"
            className="ml-auto font-medium text-foreground underline-offset-4 hover:underline"
          >
            Watch the demo
            <span className="sr-only"> (MP4 video, opens in a new tab)</span>
          </a>
          <Link href="/deck" className="font-medium text-foreground underline-offset-4 hover:underline">
            Slide deck
          </Link>
          <span className="font-mono text-xs">Hackathon build · 2026</span>
        </div>
      </footer>
    </div>
  )
}

function SectionHead({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <p className="font-mono text-xs font-medium uppercase tracking-widest text-primary">{eyebrow}</p>
      <h2 className="text-balance text-3xl font-semibold tracking-tighter md:text-5xl">{title}</h2>
      <p className="text-pretty text-lg leading-relaxed text-muted-foreground">{body}</p>
    </div>
  )
}
