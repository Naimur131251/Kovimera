# Kovimera — Client

Next.js (App Router) + TypeScript + Tailwind CSS v4. No extra UI libraries; inline SVG icons.

Product name, tagline and API base live in **one file**: `src/lib/config.ts`
(rename there = rename everywhere). API base defaults to `http://localhost:5000`,
override with `NEXT_PUBLIC_API_URL` (see `.env.example`).

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint
npm run typecheck
```

The API server is a separate app (`../server`). If it is not running, pages show a
friendly "can't reach the server" message with a retry button instead of crashing.

## Deploy — Cloudflare Workers (free, via OpenNext)

Live (placeholder until first deploy): https://kovimera.craftdev.workers.dev

One-time: log in to Cloudflare from this folder:

```bash
npx wrangler login
```

Then deploy (builds with OpenNext, then uploads the Worker):

```bash
npm run deploy
```

Other commands: `npm run preview` (build + local Workers preview),
`npm run upload` (build + upload a new version without promoting it).

Config lives in `wrangler.jsonc` (Worker name `kovimera`, `nodejs_compat`) and
`open-next.config.ts`. No secrets are needed in the client.

### Environment

Production public URLs are committed in `.env.production` (public URLs only,
no secrets) and baked into the build:

```
NEXT_PUBLIC_API_URL=https://kovimera-server.onrender.com
NEXT_PUBLIC_SITE_URL=https://kovimera.craftdev.workers.dev
```

If the Render service name differs, edit `NEXT_PUBLIC_API_URL` in
`.env.production` (that one file) and redeploy. For local development copy
`.env.example` to `.env.local` (localhost API + site URL); `.env.local` is
git-ignored, while `.env.example` and `.env.production` are committed on purpose.

## Routes

| Route | What |
|---|---|
| `/` | Landing for guests (logged-in users go to `/home`) |
| `/login`, `/register` | Email + password, one-click demo (`/login?demo=1` auto-starts demo) |
| `/home` | Feed: streak stories, Daily Mission, For you / Following / Projects, reactions, comments, save, follow |
| `/learn` | Concept Map: streak/XP/level, track progress, Continue, Level 0–3+ nodes |
| `/lesson/[slug]` | Flow diagram, What/Why/How (+When/Where/Which/What-if), code, quiz, complete → XP + next |
| `/explore` | Search + topic chips, weekly challenge, concept/post grid, trending learners |
| `/profile/[username]` | Public verified portfolio, Share to LinkedIn, skills, projects, streak graph, posts |
| `/create` | New post: Project / Progress / Question |
| `/notifications` | List + mark all read |
| `/settings` | Edit profile, logout |

Splash: animated Steps K once per session (`sessionStorage`), click to skip,
`prefers-reduced-motion` shows the final mark instantly.

## API contract (aligned with `../server/index.js`, verified by smoke test)

All endpoints are centralized in `src/lib/api.ts`, which also normalizes responses
defensively (alternate field names, wrappers) so small server changes don't break the UI.
Auth token is sent as `Authorization: Bearer <token>`; token + user live in `localStorage`.

```
POST /api/auth/register   { name, username (required), email, password } -> { token, user }
POST /api/auth/login      { email, password } -> { token, user }
POST /api/auth/demo       {} -> { token, user }
GET  /api/auth/me         -> { user }
PATCH /api/users/me       { name, headline, targetRole, bio, location } -> { user }
GET  /api/users/:username -> { user, posts, projects, verifiedSkills, stats, isFollowing }
POST /api/users/:username/follow -> { following, followers }

GET  /api/feed            -> { posts, stories, mission, trendingLearners }
POST /api/posts           { type, title, body, tags, link } -> { post }
POST /api/posts/:id/react { kind: "helpful" | "inspiring" } -> { post }
POST /api/posts/:id/save  -> { saved, post }
GET/POST /api/posts/:id/comments

GET  /api/concepts        -> { levels: [{ level, title, concepts }], progress, streak, xp, level, continueConcept }
GET  /api/concepts/:slug  -> { concept: { ..., lesson: { what, why, how, when, where, which, whatIf,
                               flow: [{ label, sub }], code: { lang, code },
                               quiz: [{ q, options, answer, explain }] } }, status, nextSlug }
POST /api/concepts/:slug/complete { score } -> { progress, streak, xp (total), level, nextSlug, unlocked }

GET  /api/explore?q=&topic= -> { concepts, posts, learners, challenge: { title, desc } }
GET  /api/notifications   -> { notifications }
POST /api/notifications/read
```

Client-side notes:
- Author summaries don't include `isFollowing`, so follow toggles are remembered in
  `localStorage` (`kovimera_following`) to render Following states and the Following feed filter.
- There is no challenge-join endpoint yet; joining is remembered locally
  (`kovimera_challenge_joined`) and will use the endpoint automatically if one appears.
- "What I can do" is derived from verified skills when the server sends no list;
  the streak graph shows an empty state until the server sends daily activity.
- Complete returns total XP, so earned XP is derived from the lesson's XP value
  (0 when the concept was already proven).
