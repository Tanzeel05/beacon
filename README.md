# Beacon

**A feature-flag and experimentation platform with a provably-correct rule engine and a from-scratch statistics pipeline.**

Beacon is the kind of internal infrastructure large engineering orgs (Airbnb, Uber, Meta, Stripe) build for themselves: deterministic percentage rollouts, ordered targeting rules, and an experimentation pipeline that checks whether its own traffic split is broken *before* it lets you trust a result. It's not a wrapper around a SaaS API — the bucketing algorithm, the z-test, and the chi-square Sample Ratio Mismatch detector are implemented from first principles and unit-tested against known reference values.

![Landing page](docs/screenshots/landing.png)

---

## Why this project exists

Most portfolio projects demonstrate CRUD plus an AI API call. Beacon is deliberately different: it's an infrastructure/platform engineering project, the category of system most reputable companies build in-house and rarely let junior engineers touch — which is exactly why building one end-to-end, correctly, is a strong signal. The two things that make it more than "another dashboard":

1. **A deterministic rule engine.** Flag evaluation is a pure function — `evaluateFlag(flagKey, state, rules, context)` — that hashes `(salt, subjectKey)` with FNV-1a into a stable bucket, so a given user always lands in the same rollout slice, with zero per-user state stored. The exact same function runs in the dashboard's live preview, the server's SDK endpoint, and the unit tests — there's only one evaluation path in the whole system, so "dashboard preview" and "what the SDK actually returns" can never drift apart.
2. **A real statistics engine.** Two-proportion z-tests with confidence intervals, and Sample Ratio Mismatch detection via a chi-square goodness-of-fit test — built on a Lanczos-approximation `lnGamma`, a regularized incomplete gamma function (the Numerical Recipes series/continued-fraction split), and an Abramowitz–Stegun `erf` approximation. No stats library. Verified in `tests/unit` against textbook chi-square critical values (3.841 → p≈0.05, 6.635 → p≈0.01, 10.828 → p≈0.001 at df=1, etc.).

## Features

| | |
|---|---|
| 🎯 **Deterministic rollouts** | Consistent-hash bucketing (FNV-1a) means percentage rollouts are stable per subject and resizable without reshuffling existing users. |
| 📋 **Ordered targeting rules** | Attribute conditions (`equals`, `in`, `contains`, `greaterThan`, …) evaluated top-to-bottom, first match wins, drag-to-reorder in the UI via `dnd-kit`. |
| 🧮 **Real experiment statistics** | Two-proportion z-test with 95% confidence intervals, plus a chi-square Sample Ratio Mismatch check that flags broken traffic splits *before* you trust a lift number. |
| ✨ **AI targeting assistant** | "roll out to 25% of users" → structured conditions/rollout JSON, via OpenAI structured output with a deterministic regex-based heuristic fallback — the rule builder works with zero API key configured. |
| 📡 **Live propagation** | Flag/rule changes publish to Redis and stream to SDK consumers over Server-Sent Events — no polling. |
| 🛰️ **A real SDK** | `src/sdk/client.ts` is a framework-agnostic client (local caching, safe fallback on network failure, SSE live updates) — not a fetch call bolted onto the UI. |
| 🔑 **Scoped, hashed API keys** | Per-environment keys shown once, bcrypt-hashed at rest, rate-limited (Redis token-bucket) on every public SDK endpoint. |
| 📜 **Immutable audit log** | Every flag/rule/state mutation is recorded with a diff, append-only. |
| 🔐 **Real auth, real authorization** | Credential auth (Auth.js v5), bcrypt-hashed passwords, JWT sessions, every mutation re-checks workspace membership server-side. |
| 🧪 **Tested** | 49 Vitest unit tests on the rule/stats engines (including numerical verification against known statistical reference values), Playwright e2e covering signup→flag→rule→experiment. |
| 🐳 **Containerized** | Multi-stage Dockerfile + `docker-compose.yml` (app, Postgres, Redis). |
| ⚙️ **CI-gated** | GitHub Actions runs lint, typecheck, unit tests, build, and e2e tests against real Postgres/Redis on every push. |

<details>
<summary>Rule builder — targeting rules, live Try It panel, AI assistant</summary>

![Rule builder](docs/screenshots/rule-builder.png)
</details>

<details>
<summary>Experiment results — Sample Ratio Mismatch correctly flagged on broken traffic split</summary>

![Experiment with SRM warning](docs/screenshots/experiment-srm.png)

The seeded demo deliberately includes one experiment with a broken ~62/38 traffic split (intended 50/50). The SRM check catches it via a chi-square goodness-of-fit test and refuses to let the lift number look trustworthy.
</details>

<details>
<summary>Experiment results — a clean, statistically significant win</summary>

![Experiment with a clean win](docs/screenshots/experiment-clean-win.png)
</details>

## Tech stack

- **Framework:** Next.js 16 (App Router, Server Actions, Turbopack), React 19, TypeScript
- **Database:** PostgreSQL + Prisma ORM
- **Auth:** Auth.js v5 (Credentials provider, JWT sessions, bcrypt)
- **Real-time:** Redis pub/sub + Server-Sent Events
- **Math/stats:** Hand-implemented FNV-1a hashing, Lanczos `lnGamma`, regularized incomplete gamma, Abramowitz–Stegun `erf` — see `src/lib/rules` and `src/lib/stats`
- **AI:** OpenAI (structured JSON output) with deterministic heuristic fallback — no vendor lock-in required to run the app
- **UI:** Tailwind CSS v4, Radix UI primitives, `dnd-kit`, `lucide-react`
- **Validation:** Zod on every Server Action and public API boundary
- **Testing:** Vitest (unit, including numerical verification) + Playwright (e2e)
- **Infra:** Docker, Docker Compose, GitHub Actions

## Architecture

```mermaid
flowchart LR
    subgraph Client["Dashboard / Browser"]
        UI["React 19 UI<br/>(rule builder, dnd-kit)"]
    end

    subgraph SDKConsumer["External app using the SDK"]
        SDK["BeaconClient<br/>(cache + SSE + fallback)"]
    end

    subgraph Server["Next.js 16 Server"]
        SA["Server Actions<br/>(Zod-validated, session auth)"]
        API["/api/sdk/evaluate · /track<br/>(API-key auth, rate-limited)"]
        SSE["/api/sdk/stream (SSE)"]
        ENGINE["Rule engine<br/>evaluateFlag() — pure fn"]
        STATS["Stats engine<br/>z-test · chi-square SRM"]
    end

    DB[(PostgreSQL via Prisma)]
    REDIS[(Redis pub/sub + rate limiter)]
    AI[OpenAI API — optional]

    UI -- "invoke action" --> SA
    SDK -- "evaluate / track" --> API
    SDK -- "subscribe" --> SSE
    API --> ENGINE
    SA --> ENGINE
    SA -- "read/write" --> DB
    API -- "read" --> DB
    SA -- "publish on change" --> REDIS
    REDIS -- "fan out" --> SSE
    SA -- "compute results" --> STATS
    SA -. "parse rule / summarize" .-> AI
```

The rule engine is a pure function with no I/O — the dashboard's "Try It" panel, the server's evaluation, and the unit tests all call the exact same code path, so there is no second implementation that could silently drift from production behavior.

## Getting started

### Option A: Docker (fastest)

```bash
cp .env.example .env          # edit AUTH_SECRET at minimum
docker compose up -d
```

The app will be available at `http://localhost:3000` once Postgres and Redis pass their health checks.

### Option B: Local development

Requires Node 22+, a running PostgreSQL instance, and a running Redis instance.

```bash
npm install
cp .env.example .env           # set DATABASE_URL, REDIS_URL, AUTH_SECRET
npx prisma db push             # create the schema
npm run db:seed                # creates demo@beacon.dev / password123 with sample flags + experiments
npm run dev
```

Generate `AUTH_SECRET` with `npx auth secret` or `openssl rand -base64 32`.

### Trying the SDK

```ts
import { BeaconClient } from "./src/sdk/client";

const beacon = new BeaconClient({ apiKey: "bcn_prod_demokey.local-dev-secret-not-for-production-use" });

const enabled = await beacon.isEnabled("checkout-redesign", "user-123", { plan: "beta" });
await beacon.trackExposure(experimentId, "treatment", "user-123");
await beacon.trackMetric(experimentId, "purchase", "user-123");

const unsubscribe = beacon.subscribe((event) => console.log("flag changed:", event));
```

### Enabling real AI (optional)

Without `OPENAI_API_KEY`, the targeting-rule assistant and experiment summaries use deterministic heuristics (regex-based rule parsing, a template assembled directly from the already-computed stats) — the app, including every statistical guarantee, is 100% functional without a paid API key. Set `OPENAI_API_KEY` in `.env` to upgrade both to real LLM calls with no code changes.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm run start` | Production build / start |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `npm test` | Vitest unit tests (rule engine + stats engine) |
| `npm run test:e2e` | Playwright e2e tests (requires the app + Postgres + Redis running) |
| `npm run db:push` | Sync the Prisma schema |
| `npm run db:seed` | Create a demo account with sample flags and experiments (including a deliberately SRM-mismatched one) |
| `npm run db:studio` | Open Prisma Studio |

## Data model

`User` → `WorkspaceMember` ↔ `Workspace` → `Project` → `Environment` (production/staging/development) → `FeatureFlag` → `FlagState` (per environment) + `TargetingRule` (ordered, per environment) + `FlagVariant`. `ApiKey` is scoped to one `Environment`. `Experiment` belongs to a `FeatureFlag`/`Environment` and owns `ExperimentMetric`, `ExposureEvent` (unique per subject, preventing double-counting), and `MetricEvent`. `AuditLogEntry` is immutable and append-only. Every mutation is authorization-checked against `WorkspaceMember` server-side, independent of UI state.

## Known trade-offs

This is a focused demonstration project, not a SaaS roadmap. Notable intentional simplifications:
- Single workspace-per-user onboarding (no invite flow) — the data model supports multi-member workspaces, but the UI for inviting teammates isn't built.
- The z-test uses the unpooled standard error for both the confidence interval and the significance test (the standard simplification most experimentation platforms make); it doesn't implement sequential testing or multiple-comparison correction.
- The `middleware.ts` convention is used for route protection; Next.js 16 is migrating this to `proxy.ts` (currently a soft deprecation warning, not a breaking change).

## License

MIT — see [LICENSE](LICENSE).
