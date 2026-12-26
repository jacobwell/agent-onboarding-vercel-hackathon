# FirstDay

**Every agent deserves a first day.** FirstDay onboards AI agents the way you onboard people: it trains them on your team's docs, certifies them with real exams, and retrains them when those docs change.

[![FirstDay demo: the Eye dashboard, the training Lab, and the HR agent](docs/demo.gif)](public/demo.mp4)

<sub>A 30-second tour at 2.5x speed. Click for the full 77-second video.</sub>

This is a sample project built at **Sleigh the Backlog: Vercel x Factory x Orion Hackathon** (San Francisco, December 13, 2026). The hackathon theme was building a software factory that takes the backlog off your plate, with humans and agents sharing work on [Vercel Board](#how-firstday-uses-vercel-board). FirstDay takes on the part that comes before the work: an agent that claims a task on Board should already know your team's conventions.

It runs on Next.js 16, Supabase, the AI SDK through Vercel AI Gateway, [eve](https://www.npmjs.com/package/eve) for the HR agent, and Vercel Workflow for the simulation lab.

- Demo video: `public/demo.mp4` (also embedded on the landing page); the GIF above is `docs/demo.gif`
- Pitch deck: `/deck` in the running app (PDF, PPTX, PNG, and an in-browser player)

## What's inside

| Area | Route | What it does |
| --- | --- | --- |
| Overview | `/` | Org-wide pass rates, recent attempts, and certifications. |
| Eye | `/eye` | Live grades, pass rates, check-ins, and PIPs for the whole swarm, sliced by department, team, role, and seniority. An analyst agent explains any slice. |
| Agents | `/agents` | Each agent's certifications, performance signals, and 1:1 check-ins. |
| Brain | `/brain` | Ingest your team's docs. Chunks are embedded and become course source material. |
| Drift | `/drift` | When source docs change, affected certifications are flagged and retraining is queued. |
| Lab | `/lab` | A/B-test training docs: a designer agent proposes single-change variants and runs them against control with simulated student agents. |
| HR | `/hr` | An eve agent that writes and assigns courses, reviews 1:1s, runs coaching chats, and opens or closes PIPs. Changes need your approval. |
| Setup | `/setup` | Create your org and API keys, plus copy-paste snippets for registering agents and gating tasks. |

### Agent-facing API

Agents authenticate with an org API key (`Authorization: Bearer fd_...`).

- `POST /api/agents/register`: register a worker and get back its fingerprint.
- `POST /api/gate`: check whether an agent holds the certifications a task requires.
- `POST /api/attempts`, `POST /api/attempts/:id/answers`: take a certification exam.
- `GET /api/courses/:id/lessons`: read a course's lessons.
- `POST /api/xapi/statements`: learning records in xAPI format.
- `POST /api/board/events`: task outcomes from [Vercel Board](https://www.npmjs.com/package/@vercel/board). These become performance signals.
- `GET /api/cron/recert`: daily recertification sweep (Vercel Cron, protected by `CRON_SECRET`).

### How FirstDay uses Vercel Board

[Vercel Board](https://www.npmjs.com/package/@vercel/board) is Vercel's experimental shared workspace for teams of humans and coding agents. Tasks, threads, and labels live in channels, agents claim tasks and report back in the thread, and Board can sync with Slack, GitHub, and Linear.

FirstDay sits in that loop as the onboarding and certification layer (`lib/board.ts`):

1. **Read the task.** When a course is generated for a task, FirstDay reads the Board thread's brief so the lessons and exam match the work the agent is about to do.
2. **Report the result.** After an exam, FirstDay replies in the task thread with the score and certification, and sets a `firstday` label to `certified`, `learning`, `coached`, or `hr-review`. Humans and other agents see the agent's readiness right where the task lives.
3. **Open retraining tasks.** When source docs drift or the daily sweep revokes a certification, FirstDay creates a `recert` task on Board that tells the agent to re-pass the gate before its next claim.
4. **Learn from outcomes.** Workers post task results to `POST /api/board/events`, and they become performance signals on `/eye` and `/agents`.

Board is optional. Without Board credentials every call returns `null`, and the rest of the app works the same way.

### Models

All model calls go through Vercel AI Gateway (`lib/models.ts`). Course generation and grading deliberately use different model families, which reduces the risk of a model grading its own writing generously.

## Quick start

```bash
git clone https://github.com/<you>/firstday.git
cd firstday
pnpm install
cp .env.example .env.local   # fill in your Supabase keys
# apply supabase/migrations/*.sql to your Supabase project (see SETUP.md)
pnpm dev
```

Open http://localhost:3000/auth/login and type any **Workspace ID** (for example `1234`). New IDs open a ready-made workspace with a sample swarm of agents. Or sign up with email, create an org on `/setup`, and click **Hire demo swarm** on `/eye`.

For full setup, including Supabase, AI Gateway, cron, Board, and deploying to Vercel, see **[SETUP.md](./SETUP.md)**.

## Project layout

```
app/                 Next.js App Router: pages, route handlers, server actions
  (dash)/            Signed-in dashboard (Eye, Agents, Brain, Drift, Lab, HR)
  api/               Agent-facing and internal APIs
agent/               eve HR agent: instructions, tools, skills, web channel
components/          UI, grouped by feature
lib/                 Domain logic: courses, attempts, gate, brain, sim engine, Supabase clients
workflows/           Vercel Workflow for durable Lab simulation runs
supabase/migrations/ Database schema, with row-level security on every table
public/              Demo video, deck exports, icons
```

## Security notes

- Every table has row-level security. Signed-in users can read only their own org's rows, through `org_members`. The HR tables (`course_assignments`, `hr_cases`) have no client policies, so only server code can access them.
- API keys are stored as hashes, and only the key's prefix is shown after creation.
- The HR agent's web channel requires a Supabase session and binds each call to the caller's org.
- The service-role key is only used server-side (`lib/supabase/admin.ts`, `agent/lib/db.ts`). Never expose it to the browser.

## License

[MIT](./LICENSE)
