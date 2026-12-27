# @trainheroic-unofficial/cloudflare

## 4.3.6

### Patch Changes

- Updated dependencies [f91dfad]
  - @trainheroic-unofficial/core@4.3.6
  - @trainheroic-unofficial/dto@4.3.6
  - @trainheroic-unofficial/js@4.3.6
  - @trainheroic-unofficial/db@4.3.6

## 4.3.5

### Patch Changes

- 134f7ac: When TrainHeroic rejects a client's saved email and password (HTTP 401 or 403 from the login endpoint, which almost always means the TrainHeroic password changed), `TrainHeroicAuthError` now says so and tells the reader to sign in again: reconnect the connector for the hosted server, or update `TRAINHEROIC_PASSWORD` for a local server or the CLI. Other login failures name their HTTP status. A credential rejection no longer reaches `onHttpError`, because it is a normal answer to a wrong or changed password; every other login failure still does. New `attemptTrainHeroicLogin` returns the rejection status alongside the session, and `loginTrainHeroic` is unchanged for callers.
- Updated dependencies [99d4d32]
- Updated dependencies [05f6b8d]
- Updated dependencies [134f7ac]
- Updated dependencies [b0b4ebc]
- Updated dependencies [b694200]
  - @trainheroic-unofficial/js@4.3.5
  - @trainheroic-unofficial/core@4.3.5
  - @trainheroic-unofficial/db@4.3.5
  - @trainheroic-unofficial/dto@4.3.5

## 4.3.4

### Patch Changes

- Updated dependencies [316ab58]
  - @trainheroic-unofficial/js@4.3.4
  - @trainheroic-unofficial/core@4.3.4
  - @trainheroic-unofficial/db@4.3.4
  - @trainheroic-unofficial/dto@4.3.4

## 4.3.3

### Patch Changes

- Updated dependencies [950f881]
- Updated dependencies [def471c]
  - @trainheroic-unofficial/js@4.3.3
  - @trainheroic-unofficial/core@4.3.3
  - @trainheroic-unofficial/db@4.3.3
  - @trainheroic-unofficial/dto@4.3.3

## 4.3.2

### Patch Changes

- Updated dependencies [dcb63fe]
- Updated dependencies [a6e7ff4]
- Updated dependencies [716af9b]
  - @trainheroic-unofficial/js@4.3.2
  - @trainheroic-unofficial/dto@4.3.2
  - @trainheroic-unofficial/core@4.3.2
  - @trainheroic-unofficial/db@4.3.2

## 4.3.1

### Patch Changes

- Updated dependencies [afb1619]
- Updated dependencies [ff722f5]
- Updated dependencies [e0bd3f5]
  - @trainheroic-unofficial/js@4.3.1
  - @trainheroic-unofficial/core@4.3.1
  - @trainheroic-unofficial/db@4.3.1
  - @trainheroic-unofficial/dto@4.3.1

## 4.3.0

### Patch Changes

- Updated dependencies [5764ab4]
- Updated dependencies [580f62d]
- Updated dependencies [fd07a53]
- Updated dependencies [da269f0]
  - @trainheroic-unofficial/js@4.3.0
  - @trainheroic-unofficial/core@4.3.0
  - @trainheroic-unofficial/dto@4.3.0
  - @trainheroic-unofficial/db@4.3.0

## 4.2.0

### Patch Changes

- 6f56d6e: Stop opening Sentry issues for OAuth resource rejections at `/token` that match no live grant.
  These come from a client retrying a refresh token for a grant the server no longer holds, which
  no user action on this side can fix; they are now counted as the
  `oauth.resource.rejected_unattributed` metric. Rejections that match a live grant still report a
  warning with the account email. Attribution now also reads the client ID from HTTP Basic client
  credentials, so a `client_secret_basic` client is matched to its grant.
- 46d178c: Treat a TrainHeroic outage as an outage. `loginTrainHeroic` now throws `TrainHeroicUnavailableError`
  when the login endpoint answers 502, 503, 504, or a Cloudflare 520-530 status (such as 522, when
  Cloudflare cannot reach TrainHeroic's origin), instead of returning `null` as if the credentials
  were wrong. Tools relay "TrainHeroic is not responding right now, try again in a few minutes", and
  the hosted login form shows that message with a 503. The hosted Worker counts these statuses as
  the `trainheroic.upstream.unavailable` metric and no longer opens a Sentry issue for them.
- Updated dependencies [46d178c]
  - @trainheroic-unofficial/js@4.2.0
  - @trainheroic-unofficial/core@4.2.0
  - @trainheroic-unofficial/db@4.2.0
  - @trainheroic-unofficial/dto@4.2.0

## 4.1.1

### Patch Changes

- 2111a05: Attach the verified account email and correlation key to OAuth token errors when the submitted
  token matches a live grant. Report resource rejections as warnings grouped by reason, and
  explain how to copy a clean connector URL and recover from a URL containing a pasted citation.
- @trainheroic-unofficial/core@4.1.1
  - @trainheroic-unofficial/db@4.1.1
  - @trainheroic-unofficial/dto@4.1.1
  - @trainheroic-unofficial/js@4.1.1

## 4.1.0

### Patch Changes

- 4f83b95: Upgrade the MCP TypeScript SDK to 2.3.1 and the hosted Worker's `agents` package to 0.27.0. Servers convert tool schemas only when tools are listed, which cuts the work the hosted Worker does on every request, and a closed connection no longer raises an unhandled rejection on Cloudflare Workers.
- f288f5b: Upgrade the hosted Worker to `@cloudflare/workers-oauth-provider` 1.2.3. Tokens are bound to `<origin>/mcp`, which is the resource existing grants already carry, so connected users stay signed in. A user whose connector was added with a `/mcp/coach` or `/mcp/athlete` URL is asked to reconnect once. The daily OAuth purge now resumes where the previous run stopped, and Sentry receives only server errors and resource or client-metadata failures from the OAuth provider.
- 4fb4bed: Update zod to 4.6.5, Hono to 4.13.13, and the Drizzle ORM 1.0 release candidate to its newest snapshot.
- fd0d12c: Upgrade the hosted Worker to Sentry 11.5 with every data-collection category switched off, so request headers, bodies, cookies, query strings, and database query parameters stay out of Sentry. `makeD1Warehouse` in `@trainheroic-unofficial/db/d1` no longer takes an `instrument` option; pass a binding that is already instrumented.
- dad246b: Run the test suites on vitest 5.0.3. The hosted Worker's tests move to `@cloudflare/vitest-plugin` 1.4.0, the first release with vitest 5 support, and wrangler moves to 4.149.0 to match the plugin. These are development dependencies, so published package contents are unchanged.
- b473739: Run the hosted Worker's tests with `@cloudflare/vitest-plugin`, the renamed successor to the deprecated `@cloudflare/vitest-pool-workers`.
- Updated dependencies [4f83b95]
- Updated dependencies [4fb4bed]
- Updated dependencies [fd0d12c]
- Updated dependencies [dad246b]
  - @trainheroic-unofficial/core@4.1.0
  - @trainheroic-unofficial/dto@4.1.0
  - @trainheroic-unofficial/js@4.1.0
  - @trainheroic-unofficial/db@4.1.0

## 4.0.0

### Patch Changes

- Updated dependencies [c94a5f9]
  - @trainheroic-unofficial/dto@4.0.0
  - @trainheroic-unofficial/js@4.0.0
  - @trainheroic-unofficial/core@4.0.0
  - @trainheroic-unofficial/db@4.0.0

## 3.7.2

### Patch Changes

- Updated dependencies [300caee]
  - @trainheroic-unofficial/core@3.7.2
  - @trainheroic-unofficial/db@3.7.2
  - @trainheroic-unofficial/dto@3.7.2
  - @trainheroic-unofficial/js@3.7.2

## 3.7.1

### Patch Changes

- Updated dependencies [2dc17ec]
- Updated dependencies [2a4a66f]
  - @trainheroic-unofficial/dto@3.7.1
  - @trainheroic-unofficial/js@3.7.1
  - @trainheroic-unofficial/core@3.7.1
  - @trainheroic-unofficial/db@3.7.1

## 3.7.0

### Patch Changes

- Updated dependencies [8ea6507]
  - @trainheroic-unofficial/js@3.7.0
  - @trainheroic-unofficial/core@3.7.0
  - @trainheroic-unofficial/db@3.7.0
  - @trainheroic-unofficial/dto@3.7.0

## 3.6.0

### Patch Changes

- Updated dependencies [50744bc]
  - @trainheroic-unofficial/js@3.6.0
  - @trainheroic-unofficial/core@3.6.0
  - @trainheroic-unofficial/db@3.6.0
  - @trainheroic-unofficial/dto@3.6.0

## 3.5.2

### Patch Changes

- Updated dependencies [c218865]
- Updated dependencies [c36add1]
- Updated dependencies [38824dd]
  - @trainheroic-unofficial/js@3.5.2
  - @trainheroic-unofficial/core@3.5.2
  - @trainheroic-unofficial/db@3.5.2
  - @trainheroic-unofficial/dto@3.5.2

## 3.5.1

### Patch Changes

- Updated dependencies [d2692c8]
  - @trainheroic-unofficial/js@3.5.1
  - @trainheroic-unofficial/core@3.5.1
  - @trainheroic-unofficial/dto@3.5.1
  - @trainheroic-unofficial/db@3.5.1

## 3.5.0

### Patch Changes

- Updated dependencies [385a944]
  - @trainheroic-unofficial/dto@3.5.0
  - @trainheroic-unofficial/js@3.5.0
  - @trainheroic-unofficial/core@3.5.0
  - @trainheroic-unofficial/db@3.5.0

## 3.4.0

### Patch Changes

- 4419e25: Update hosted Worker runtime dependencies, including agents 0.21 and the hono 4.13.5 security release.
- Updated dependencies [466e51e]
  - @trainheroic-unofficial/dto@3.4.0
  - @trainheroic-unofficial/js@3.4.0
  - @trainheroic-unofficial/core@3.4.0
  - @trainheroic-unofficial/db@3.4.0

## 3.3.3

### Patch Changes

- Updated dependencies [bcb590d]
  - @trainheroic-unofficial/core@3.3.3
  - @trainheroic-unofficial/db@3.3.3
  - @trainheroic-unofficial/dto@3.3.3
  - @trainheroic-unofficial/js@3.3.3

## 3.3.2

### Patch Changes

- 4af48dc: Fix ChatGPT OAuth redirects and expose the OpenAI Apps domain-verification challenge.
- @trainheroic-unofficial/core@3.3.2
  - @trainheroic-unofficial/db@3.3.2
  - @trainheroic-unofficial/dto@3.3.2
  - @trainheroic-unofficial/js@3.3.2

## 3.3.1

### Patch Changes

- Updated dependencies [3317d39]
  - @trainheroic-unofficial/core@3.3.1
  - @trainheroic-unofficial/db@3.3.1
  - @trainheroic-unofficial/dto@3.3.1
  - @trainheroic-unofficial/js@3.3.1

## 3.3.0

### Patch Changes

- Updated dependencies [48fe6bc]
  - @trainheroic-unofficial/dto@3.3.0
  - @trainheroic-unofficial/core@3.3.0
  - @trainheroic-unofficial/db@3.3.0
  - @trainheroic-unofficial/js@3.3.0

## 3.2.0

### Patch Changes

- Updated dependencies [6c2400e]
- Updated dependencies [c6b63fe]
  - @trainheroic-unofficial/js@3.2.0
  - @trainheroic-unofficial/core@3.2.0
  - @trainheroic-unofficial/db@3.2.0

## 3.1.1

### Patch Changes

- Updated dependencies [0d0a9e9]
  - @trainheroic-unofficial/js@3.1.1
  - @trainheroic-unofficial/core@3.1.1
  - @trainheroic-unofficial/db@3.1.1

## 3.1.0

### Patch Changes

- Updated dependencies [77fd0ec]
  - @trainheroic-unofficial/js@3.1.0
  - @trainheroic-unofficial/core@3.1.0
  - @trainheroic-unofficial/db@3.1.0

## 3.0.1

### Patch Changes

- Updated dependencies [100bc29]
  - @trainheroic-unofficial/js@3.0.1
  - @trainheroic-unofficial/core@3.0.1
  - @trainheroic-unofficial/db@3.0.1

## 3.0.0

### Patch Changes

- Updated dependencies [5e3cf8e]
  - @trainheroic-unofficial/js@3.0.0
  - @trainheroic-unofficial/core@3.0.0
  - @trainheroic-unofficial/db@3.0.0

## 2.1.2

### Patch Changes

- Updated dependencies [c8914cf]
  - @trainheroic-unofficial/js@2.1.2
  - @trainheroic-unofficial/core@2.1.2
  - @trainheroic-unofficial/db@2.1.2

## 2.1.1

### Patch Changes

- 3c60f9d: Harden the hosted OAuth flow for workers-oauth-provider 0.10: return safe authorization error redirects, report CIMD resolution failures without leaking request details, and preserve concurrent device grants for CIMD clients.
- Updated dependencies [448d5de]
  - @trainheroic-unofficial/js@2.1.1
  - @trainheroic-unofficial/core@2.1.1
  - @trainheroic-unofficial/db@2.1.1

## 2.1.0

### Patch Changes

- Updated dependencies [28bb2fe]
  - @trainheroic-unofficial/js@2.1.0
  - @trainheroic-unofficial/core@2.1.0
  - @trainheroic-unofficial/db@2.1.0

## 2.0.2

### Patch Changes

- Updated dependencies [d76fe73]
  - @trainheroic-unofficial/js@2.0.2
  - @trainheroic-unofficial/core@2.0.2
  - @trainheroic-unofficial/db@2.0.2

## 2.0.1

### Patch Changes

- bb488b9: Bump hono to 4.13.0 (cloudflare, eval) and @hono/node-server to 2.1.0 (eval).
  - @trainheroic-unofficial/js@2.0.1
  - @trainheroic-unofficial/core@2.0.1
  - @trainheroic-unofficial/db@2.0.1

## 2.0.0

### Major Changes

- 627318f: Migrate MCP servers to SDK v2 (`@modelcontextprotocol/server@2.0.0`).

  Hosted worker replaces deprecated `McpAgent` Durable Objects with stateless `createMcpHandler` factories. `confirmGate` uses multi-round-trip `input_required` (with `confirm:true` fallback). OAuth enables Client ID Metadata Documents, backed by the `global_fetch_strictly_public` compatibility flag; protected-resource metadata stays request-derived so all three mount paths and every origin advertise a correct RFC 9728 identifier. DCR `/register` remains for the deprecation window. Local stdio servers use `serveStdio`. See ADR 0001 and #73.

  `TrainHeroicClient` gains an `onSession` callback so a caller can hold the session token across short-lived clients; the hosted worker uses it to avoid re-authenticating on every stateless MCP request.

  **Breaking (CLI):** removes the `trainheroic request <METHOD> <path>` raw-request command. Every endpoint is reached through a typed command, matching the MCP surface, which never had a raw tool.

### Patch Changes

- Updated dependencies [627318f]
  - @trainheroic-unofficial/js@2.0.0
  - @trainheroic-unofficial/core@2.0.0
  - @trainheroic-unofficial/db@2.0.0

## 1.7.4

### Patch Changes

- e677387: Fix Durable Object OOM during full exercise-library refresh: upsert in bounded batches instead of materializing every Drizzle statement at once (Sentry TRAINHEROIC-MCP-K).
- Updated dependencies [e677387]
  - @trainheroic-unofficial/db@1.7.4
  - @trainheroic-unofficial/js@1.7.4
  - @trainheroic-unofficial/core@1.7.4

## 1.7.3

### Patch Changes

- Updated dependencies [066de31]
  - @trainheroic-unofficial/js@1.7.3
  - @trainheroic-unofficial/core@1.7.3
  - @trainheroic-unofficial/db@1.7.3

## 1.7.2

### Patch Changes

- Updated dependencies [7025fbe]
  - @trainheroic-unofficial/js@1.7.2
  - @trainheroic-unofficial/core@1.7.2
  - @trainheroic-unofficial/db@1.7.2

## 1.7.1

### Patch Changes

- 6ef808a: Fix `report_feedback` always attaching "(none recorded)" for recent tool calls.

  The recent-call ring buffer lived only in the Durable Object's memory. The `McpAgent` hibernates and evicts the DO between MCP messages and re-runs `init()` on each cold start (persisting only the session's initialize state), so every cold start rebuilt an empty buffer. Because `report_feedback` almost always fires in a later message than the calls it should describe, the DO had usually hibernated in between and the buffer read empty.

  The buffer is now persisted to the DO's storage under a per-session key: `instrumentToolMetrics` takes an optional store, seeds the in-memory buffer from it via `hydrate()` in `init()`, and write-through-saves after each recorded call (kept alive past the call with `ctx.waitUntil`). A bug report now carries the real recent-call trail across the session's messages. The persisted fields stay non-PII (tool name, surface, ok/error, duration), matching what the metrics and spans already hold.

- Updated dependencies [6ef808a]
  - @trainheroic-unofficial/core@1.7.1
  - @trainheroic-unofficial/js@1.7.1
  - @trainheroic-unofficial/db@1.7.1

## 1.7.0

### Patch Changes

- Updated dependencies [e2bcad3]
- Updated dependencies [b0240c3]
  - @trainheroic-unofficial/core@1.7.0
  - @trainheroic-unofficial/js@1.7.0
  - @trainheroic-unofficial/db@1.7.0

## 1.6.1

### Patch Changes

- e7aa780: Update dependencies. Worker runtime deps move: `agents` 0.16.2 → 0.17.1, `hono` 4.12.26 → 4.12.27, `@sentry/cloudflare` 10.59.0 → 10.62.0. Dev tooling also refreshed (`oxlint`, `oxfmt`, `wrangler`, `@cloudflare/vitest-pool-workers`, `@types/node`, and `@hono/node-server` v1 → v2 in the eval harness).
  - @trainheroic-unofficial/js@1.6.1
  - @trainheroic-unofficial/core@1.6.1
  - @trainheroic-unofficial/db@1.6.1

## 1.6.0

### Patch Changes

- Updated dependencies [6f7da89]
  - @trainheroic-unofficial/js@1.6.0
  - @trainheroic-unofficial/core@1.6.0
  - @trainheroic-unofficial/db@1.6.0

## 1.5.0

### Minor Changes

- 62dd187: feat(cloudflare): user feedback / bug-report tool for the hosted MCP

  Adds a `report_feedback` MCP tool to every variant of the hosted Worker (`/mcp`, `/mcp/coach`,
  `/mcp/athlete`) so a user can ask the assistant to file a bug report or send feedback about the
  integration itself. When `SENTRY_DSN` is configured it routes to Sentry's user-feedback channel
  (`Sentry.captureFeedback`) and returns a reference id; with no DSN it falls back to a structured
  `console.log`, so a report is never silently dropped in local dev or an unconfigured deploy.

  The report is self-contained: the user's message plus auto-captured, non-PII context — session id,
  role, app version/release, and the last few tool calls. That activity trail comes from a small
  per-session ring buffer now kept by the `tool-metrics.ts` instrumentation (tool name, surface,
  ok/error, duration — never arguments or results). The privacy invariant holds: the only PII sent is
  the reporter's own email, attached as the feedback contact, and it correlates with that session's
  existing error events and traces via the shared `mcp.session` tag.

### Patch Changes

- 44082fd: fix(cloudflare): tighten report_feedback guidance so reports are actionable

  A test report surfaced that the `report_feedback` tool's instructions let the assistant file vague,
  filler reports (one came through with meta commentary about the tool and a fabricated
  `expected`/`actual`). The tool description now tells the assistant to get a concrete problem before
  filing: when the user only says something like "report a bug", it first asks what happened, what
  they were doing, and what they expected, then files with those answers. It holds to what the user
  actually reported instead of inventing detail, and labels a pure test plainly in `message` while
  leaving `expected`/`actual` empty rather than making up a bug. The `message` field now asks for a
  specific summary line first, which Sentry uses as the report title.

- Updated dependencies [dffd968]
  - @trainheroic-unofficial/js@1.5.0
  - @trainheroic-unofficial/core@1.5.0
  - @trainheroic-unofficial/db@1.5.0

## 1.4.0

### Patch Changes

- Updated dependencies [b776fe2]
- Updated dependencies [b776fe2]
- Updated dependencies [b776fe2]
- Updated dependencies [b776fe2]
  - @trainheroic-unofficial/js@1.4.0
  - @trainheroic-unofficial/core@1.4.0
  - @trainheroic-unofficial/db@1.4.0

## 1.3.0

### Minor Changes

- 6d64d72: feat(coach): main-lift PRs across SDK, MCP, and CLI + shared db package

  A coach can pull every roster athlete's personal records for the main barbell lifts (squat,
  bench, deadlift, overhead press, clean & jerk, snatch) in one call. Resolution is
  discovery-driven: it reads what each athlete actually logged (the program-workout range, not the
  monthly calendar summary, which comes back empty for some accounts) and buckets the real variant
  they train — so "Back Squat", "Goblet Squat", "Incline DB Bench Press", or "Shoulder Press" land
  in the right family instead of a naive name lookup hitting an empty library entry.

  Surfaces: the `fetchAthleteMainLiftPRs` / `fetchRosterMainLiftPRs` / `classifyMainLift` SDK calls
  (plus `fetchCoachRoster`), the `athlete_main_lift_prs` and `roster_main_lift_prs` MCP tools (local
  coach server and hosted worker), and the `coach main-lift-prs [--athlete | --athletes | --months]`
  CLI command. `presentExerciseHistory` now carries each PR's units.

  Also extracts the Drizzle warehouse layer into a new `@trainheroic-unofficial/db` package shared
  by the worker and any local tool, with two adapters: `db/d1` (Cloudflare D1) and `db/sqlite`
  (Node's built-in `node:sqlite`). The one driver-specific operation, atomic batch, is injected as a
  `BatchExec` (D1 `batch()` vs sqlite `BEGIN`/`COMMIT`), so one store body runs on both. The worker
  now consumes this package; its behaviour is unchanged. Migrations are single-sourced in the db
  package (wrangler reads them there) and embedded so the `db/sqlite` `applyMigrations` runner brings
  a local SQLite database up to schema. A `CoachAthletePrStore` syncs the roster PR board into either
  warehouse.

### Patch Changes

- Updated dependencies [6d64d72]
  - @trainheroic-unofficial/js@1.3.0
  - @trainheroic-unofficial/core@1.3.0
  - @trainheroic-unofficial/db@1.3.0

## 1.2.0

### Patch Changes

- Updated dependencies [0f99401]
- Updated dependencies [72bd48b]
- Updated dependencies [f41ac54]
  - @trainheroic-unofficial/js@1.2.0
  - @trainheroic-unofficial/core@1.2.0

## 1.1.1

### Patch Changes

- Updated dependencies [bb0b826]
  - @trainheroic-unofficial/js@1.1.1
  - @trainheroic-unofficial/core@1.1.1

## 1.1.0

### Patch Changes

- @trainheroic-unofficial/js@1.1.0
- @trainheroic-unofficial/core@1.1.0

## 1.0.0

### Patch Changes

- @trainheroic-unofficial/js@1.0.0
- @trainheroic-unofficial/core@1.0.0

## 0.6.5

### Patch Changes

- Updated dependencies [d0770f1]
- Updated dependencies [b0a0ca8]
  - @trainheroic-unofficial/js@0.6.5
  - @trainheroic-unofficial/core@0.6.5

## 0.6.4

### Patch Changes

- Updated dependencies
  - @trainheroic-unofficial/core@0.6.4
  - @trainheroic-unofficial/js@0.6.4

## 0.6.3

### Patch Changes

- Updated dependencies
  - @trainheroic-unofficial/core@0.6.3
  - @trainheroic-unofficial/js@0.6.3

## 0.6.2

### Patch Changes

- Updated dependencies
  - @trainheroic-unofficial/core@0.6.2
  - @trainheroic-unofficial/js@0.6.2

## 0.6.1

### Patch Changes

- Updated dependencies
  - @trainheroic-unofficial/core@0.6.1
  - @trainheroic-unofficial/js@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [6075bc4]
  - @trainheroic-unofficial/core@0.6.0
  - @trainheroic-unofficial/js@0.6.0

## 0.5.0

### Patch Changes

- @trainheroic-unofficial/js@0.5.0
- @trainheroic-unofficial/core@0.5.0

## 0.4.2

### Patch Changes

- Updated dependencies
  - @trainheroic-unofficial/core@0.4.2
  - @trainheroic-unofficial/js@0.4.2

## 0.4.1

### Patch Changes

- Updated dependencies
  - @trainheroic-unofficial/js@0.4.1
  - @trainheroic-unofficial/core@0.4.1

## 0.4.0

### Minor Changes

- 92a422f: Add first-class athlete API support, mirroring the coach offering.

  - `dto`/`js`: schemas, fetchers, and presenters for the athlete surface (profile/summary,
    scheduled + completed workouts, per-exercise history, PRs, working maxes), plus a
    set-logging write (reverse-engineered two-step PUT, verified against the live API).
  - `core`: `registerAthleteTrainingTools` — live athlete read tools and a gated
    `athlete_log_set`. (Distinct from the coach's roster `registerAthleteTools`.)
  - `athlete-mcp`: a new local stdio MCP server for an athlete account.
  - `cloudflare`: role-aware registration — every account gets the athlete surface plus a D1
    athlete history warehouse (`athlete_workouts_sync`/`_stored`,
    `athlete_training_sync`/`_stored`); coach accounts also keep the coaching surface.
  - `cli`: an `athlete` command group and `athlete export` for dumping historicals to JSON.
  - A new `trainheroic-athlete` skill.

### Patch Changes

- Updated dependencies [92a422f]
  - @trainheroic-unofficial/core@0.4.0
  - @trainheroic-unofficial/js@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [dbe2c63]
  - @trainheroic-unofficial/core@0.3.0
  - @trainheroic-unofficial/js@0.3.0
