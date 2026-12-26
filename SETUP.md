# Setup guide

This guide takes FirstDay from a fresh clone to a running local app and a Vercel deployment.

## 1. Prerequisites

- Node.js 22 or newer (developed on Node 24)
- pnpm (`corepack enable` picks up the version pinned in `package.json`)
- A [Supabase](https://supabase.com) project (the free tier works)
- A [Vercel](https://vercel.com) account, for AI Gateway and deployment

## 2. Install

```bash
pnpm install
```

`pnpm-workspace.yaml` lists which dependencies are allowed to run install scripts. Packages marked `false` are optional native compression addons that the app doesn't need.

## 3. Create the database

The schema lives in `supabase/migrations/`. Apply the files **in filename order**:

| File | Adds |
| --- | --- |
| `…_firstday_core_schema.sql` | Orgs, members, API keys, agents, archetypes, courses, attempts, certifications, brain sources and chunks (pgvector), RLS policies |
| `…_sim_lab.sql` | Lab simulations, variants, and runs |
| `…_manager_checkins_and_pips.sql` | 1:1 check-ins, messages, and PIPs |
| `…_eye_mode.sql` | Seniority, department, and team fields used by Eye |
| `…_hr_agent.sql` | Course assignments and the HR case queue used by the eve HR agent |

You can apply them in one of two ways:

- **Supabase CLI:** `supabase link --project-ref <ref>` then `supabase db push`
- **Dashboard:** paste each file into the SQL Editor and run it, in order

The schema uses the `vector` extension. The first migration enables it, and Supabase supports it on every plan.

### Auth settings

In **Authentication → URL Configuration**, set:

- **Site URL:** `http://localhost:3000` for local work, or your production URL
- **Redirect URLs:** `http://localhost:3000/auth/callback` and `https://<your-domain>/auth/callback`

Workspace ID entry on the login page creates users on the server with the service-role key, so it works even when email confirmation is turned on.

## 4. Environment variables

Copy the template and fill it in:

```bash
cp .env.example .env.local
```

| Variable | Required | Where to find it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Same page, the `anon` public key |
| `SUPABASE_URL` | yes | Same value as `NEXT_PUBLIC_SUPABASE_URL` (used by server code and the eve agent) |
| `SUPABASE_ANON_KEY` | yes | Same value as the anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Same page, the `service_role` key. **Server only, never commit it.** |
| `SUPABASE_JWT_SECRET` | yes | Project Settings → API → JWT secret. Used to derive guest-workspace passwords. |
| `CRON_SECRET` | for cron | Any long random string, for example `openssl rand -hex 32` |
| `NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL` | optional | Overrides the sign-up email redirect, for example when developing behind a tunnel |
| `AI_GATEWAY_API_KEY` | local only | Vercel → AI Gateway → API keys. Not needed on Vercel, where OIDC handles auth. |

If you connect Supabase through the Vercel Marketplace integration, Vercel sets all the Supabase variables for you. Then run `vercel env pull .env.local`.

## 5. Run locally

```bash
pnpm dev
```

Open http://localhost:3000.

1. **Fastest path:** on `/auth/login`, type any **Workspace ID** (for example `1234`). The same ID always opens the same workspace. New IDs get an org and a sample swarm automatically.
2. **Or sign up** with email and password, then create an org on `/setup`.
3. **Seed data:** on `/eye`, click **Hire demo swarm** to create 120 agents across departments and seniority levels, with attempts, grades, check-ins, and PIPs. Then click **AI-author role courses** to generate courses with the AI author.
4. **Try the HR agent** on `/hr`. For example, ask "Who needs coaching this week?"
5. **Run a Lab A/B test** on `/lab`: pick a scenario, generate variants, and run them against control.

### Connecting a real agent

`/setup` creates org API keys and shows ready-to-paste `curl` snippets for:

1. Registering a worker (`POST /api/agents/register`), which returns a fingerprint.
2. Gating a task (`POST /api/gate`) before the worker starts it. The response says whether the agent holds the required certifications, and if not, which course to take.

## 6. Optional integrations

### Vercel Board

`lib/board.ts` reads task briefs from Board, posts certification results back to the task thread, and creates recertification tasks. It runs on a best-effort basis. To give your own coding agents Board access, install its skill:

```bash
npx skills add vercel/board
```

The app posts as the `firstday` identity. Without Board credentials, every Board call returns `null` and the certification flow still works. Workers can post task outcomes to `POST /api/board/events`, where they become performance signals.

### Daily recertification

`vercel.json` schedules `GET /api/cron/recert` every day at 06:00 UTC. Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically once `CRON_SECRET` is set on the project. The route rejects any request without that header.

To trigger it locally:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/recert
```

## 7. Deploy to Vercel

1. Push the repo to GitHub and import it in Vercel. The framework preset is Next.js and the install command is `pnpm install`.
2. Add the Supabase integration, or set the variables from step 4 manually. Also set `CRON_SECRET`.
3. AI Gateway needs no key on Vercel, because the deployment authenticates with OIDC.
4. Add `https://<your-domain>/auth/callback` to Supabase's redirect URLs.
5. Deploy.

## Troubleshooting

- **`pnpm install` fails with "Ignored build scripts":** a newly added dependency wants to run an install script. Add it under `allowBuilds` in `pnpm-workspace.yaml`, set to `true` or `false`.
- **Login loops back to `/auth/login`:** check the Supabase Site URL and redirect URLs, and that both anon-key variables are set.
- **HR agent replies "Unauthorized":** the eve channel needs a signed-in Supabase session and an org membership. Create an org on `/setup` first.
- **AI calls fail locally with 401:** set `AI_GATEWAY_API_KEY`, or run `vercel env pull` to get a short-lived OIDC token.
