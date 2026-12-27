# @trainheroic-unofficial/coach-mcp

## 4.3.6

### Patch Changes

- Updated dependencies [f91dfad]
  - @trainheroic-unofficial/core@4.3.6
  - @trainheroic-unofficial/js@4.3.6

## 4.3.5

### Patch Changes

- Updated dependencies [99d4d32]
- Updated dependencies [05f6b8d]
- Updated dependencies [134f7ac]
- Updated dependencies [b0b4ebc]
- Updated dependencies [b694200]
  - @trainheroic-unofficial/js@4.3.5
  - @trainheroic-unofficial/core@4.3.5

## 4.3.4

### Patch Changes

- Updated dependencies [316ab58]
  - @trainheroic-unofficial/js@4.3.4
  - @trainheroic-unofficial/core@4.3.4

## 4.3.3

### Patch Changes

- Updated dependencies [950f881]
- Updated dependencies [def471c]
  - @trainheroic-unofficial/js@4.3.3
  - @trainheroic-unofficial/core@4.3.3

## 4.3.2

### Patch Changes

- Updated dependencies [dcb63fe]
- Updated dependencies [a6e7ff4]
- Updated dependencies [716af9b]
  - @trainheroic-unofficial/js@4.3.2
  - @trainheroic-unofficial/core@4.3.2

## 4.3.1

### Patch Changes

- Updated dependencies [afb1619]
- Updated dependencies [ff722f5]
- Updated dependencies [e0bd3f5]
  - @trainheroic-unofficial/js@4.3.1
  - @trainheroic-unofficial/core@4.3.1

## 4.3.0

### Patch Changes

- Updated dependencies [5764ab4]
- Updated dependencies [580f62d]
- Updated dependencies [fd07a53]
- Updated dependencies [da269f0]
  - @trainheroic-unofficial/js@4.3.0
  - @trainheroic-unofficial/core@4.3.0

## 4.2.0

### Patch Changes

- Updated dependencies [46d178c]
  - @trainheroic-unofficial/js@4.2.0
  - @trainheroic-unofficial/core@4.2.0

## 4.1.1

### Patch Changes

- @trainheroic-unofficial/core@4.1.1
  - @trainheroic-unofficial/js@4.1.1

## 4.1.0

### Patch Changes

- 4f83b95: Upgrade the MCP TypeScript SDK to 2.3.1 and the hosted Worker's `agents` package to 0.27.0. Servers convert tool schemas only when tools are listed, which cuts the work the hosted Worker does on every request, and a closed connection no longer raises an unhandled rejection on Cloudflare Workers.
- 4fb4bed: Update zod to 4.6.5, Hono to 4.13.13, and the Drizzle ORM 1.0 release candidate to its newest snapshot.
- dad246b: Run the test suites on vitest 5.0.3. The hosted Worker's tests move to `@cloudflare/vitest-plugin` 1.4.0, the first release with vitest 5 support, and wrangler moves to 4.149.0 to match the plugin. These are development dependencies, so published package contents are unchanged.
- Updated dependencies [4f83b95]
- Updated dependencies [4fb4bed]
- Updated dependencies [dad246b]
  - @trainheroic-unofficial/core@4.1.0
  - @trainheroic-unofficial/js@4.1.0

## 4.0.0

### Major Changes

- c94a5f9: Require intended units for populated workout exercise slots. `buildSession` now requires an exercise index and checks current TrainHeroic units before creating or publishing a workout. The coach CLI and MCP builder use the same validation.

### Patch Changes

- Updated dependencies [c94a5f9]
  - @trainheroic-unofficial/js@4.0.0
  - @trainheroic-unofficial/core@4.0.0

## 3.7.2

### Patch Changes

- Updated dependencies [300caee]
  - @trainheroic-unofficial/core@3.7.2
  - @trainheroic-unofficial/js@3.7.2

## 3.7.1

### Patch Changes

- 2a4a66f: Refresh runtime dependencies and workspace tooling across the published packages.
- Updated dependencies [2dc17ec]
- Updated dependencies [2a4a66f]
  - @trainheroic-unofficial/js@3.7.1
  - @trainheroic-unofficial/core@3.7.1

## 3.7.0

### Patch Changes

- Updated dependencies [8ea6507]
  - @trainheroic-unofficial/js@3.7.0
  - @trainheroic-unofficial/core@3.7.0

## 3.6.0

### Patch Changes

- Updated dependencies [50744bc]
  - @trainheroic-unofficial/js@3.6.0
  - @trainheroic-unofficial/core@3.6.0

## 3.5.2

### Patch Changes

- Updated dependencies [c218865]
- Updated dependencies [c36add1]
- Updated dependencies [38824dd]
  - @trainheroic-unofficial/js@3.5.2
  - @trainheroic-unofficial/core@3.5.2

## 3.5.1

### Patch Changes

- Updated dependencies [d2692c8]
  - @trainheroic-unofficial/js@3.5.1
  - @trainheroic-unofficial/core@3.5.1

## 3.5.0

### Minor Changes

- 385a944: feat(athlete): add a per-exercise note on a saved slot

  Athletes can write the "Add exercise note" field (band color, etc.) via
  `PUT /1.0/athlete/savedworkoutsetexercise/{id}` with `{id, notes}`. Adds
  SDK `setAthleteExerciseNote`, MCP `athlete_exercise_note`, and CLI
  `athlete exercise-note`. Workout, log-target, and history reads surface the note.

  Fixes TRAINHEROIC-MCP-X

### Patch Changes

- Updated dependencies [385a944]
  - @trainheroic-unofficial/js@3.5.0
  - @trainheroic-unofficial/core@3.5.0

## 3.4.0

### Minor Changes

- 466e51e: feat(athlete): add a session note (and optional RPE) on a workout

  Athletes can leave the free-text note on a saved workout via `PUT /1.0/athlete/savedworkout/{id}`.
  Adds SDK `setAthleteWorkoutNote`, MCP `athlete_workout_note`, and CLI `athlete workout-note`.
  `athlete_workouts` now surfaces `notes` and `rpe` from the saved copy, distinct from coach
  `instruction`.

### Patch Changes

- Updated dependencies [466e51e]
  - @trainheroic-unofficial/js@3.4.0
  - @trainheroic-unofficial/core@3.4.0

## 3.3.3

### Patch Changes

- Updated dependencies [bcb590d]
  - @trainheroic-unofficial/core@3.3.3
  - @trainheroic-unofficial/js@3.3.3

## 3.3.2

### Patch Changes

- @trainheroic-unofficial/core@3.3.2
  - @trainheroic-unofficial/js@3.3.2

## 3.3.1

### Patch Changes

- Updated dependencies [3317d39]
  - @trainheroic-unofficial/core@3.3.1
  - @trainheroic-unofficial/js@3.3.1

## 3.3.0

### Patch Changes

- Updated dependencies [48fe6bc]
  - @trainheroic-unofficial/core@3.3.0
  - @trainheroic-unofficial/js@3.3.0

## 3.2.0

### Patch Changes

- Updated dependencies [6c2400e]
- Updated dependencies [c6b63fe]
  - @trainheroic-unofficial/js@3.2.0
  - @trainheroic-unofficial/core@3.2.0

## 3.1.1

### Patch Changes

- Updated dependencies [0d0a9e9]
  - @trainheroic-unofficial/js@3.1.1
  - @trainheroic-unofficial/core@3.1.1

## 3.1.0

### Minor Changes

- 77fd0ec: feat(athlete): set planned reps or weight without logging the set

  Adds `prescribeAthleteSet` to the SDK, `athlete_prescribe_set` to the MCP athlete surface, and
  `athlete prescribe-set` to the CLI. The write updates the logged-in athlete's prescription while
  leaving every performed/completion flag clear, so an assistant can record a target load before the
  workout without falsely adding a completed set to exercise history.

### Patch Changes

- Updated dependencies [77fd0ec]
  - @trainheroic-unofficial/js@3.1.0
  - @trainheroic-unofficial/core@3.1.0

## 3.0.1

### Patch Changes

- Updated dependencies [100bc29]
  - @trainheroic-unofficial/js@3.0.1
  - @trainheroic-unofficial/core@3.0.1

## 3.0.0

### Patch Changes

- Updated dependencies [5e3cf8e]
  - @trainheroic-unofficial/js@3.0.0
  - @trainheroic-unofficial/core@3.0.0

## 2.1.2

### Patch Changes

- Updated dependencies [c8914cf]
  - @trainheroic-unofficial/js@2.1.2
  - @trainheroic-unofficial/core@2.1.2

## 2.1.1

### Patch Changes

- Updated dependencies [448d5de]
  - @trainheroic-unofficial/js@2.1.1
  - @trainheroic-unofficial/core@2.1.1

## 2.1.0

### Minor Changes

- 28bb2fe: Allow team_update to reassign a team's calendar via groupProgram, and workout_build athleteId to write on a roster athlete's coach calendar (GET /v5/calendars/athletes/{id}).

### Patch Changes

- Updated dependencies [28bb2fe]
  - @trainheroic-unofficial/js@2.1.0
  - @trainheroic-unofficial/core@2.1.0

## 2.0.2

### Patch Changes

- Updated dependencies [d76fe73]
  - @trainheroic-unofficial/js@2.0.2
  - @trainheroic-unofficial/core@2.0.2

## 2.0.1

### Patch Changes

- @trainheroic-unofficial/js@2.0.1
- @trainheroic-unofficial/core@2.0.1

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

## 1.7.4

### Patch Changes

- @trainheroic-unofficial/js@1.7.4
- @trainheroic-unofficial/core@1.7.4

## 1.7.3

### Patch Changes

- Updated dependencies [066de31]
  - @trainheroic-unofficial/js@1.7.3
  - @trainheroic-unofficial/core@1.7.3

## 1.7.2

### Patch Changes

- Updated dependencies [7025fbe]
  - @trainheroic-unofficial/js@1.7.2
  - @trainheroic-unofficial/core@1.7.2

## 1.7.1

### Patch Changes

- Updated dependencies [6ef808a]
  - @trainheroic-unofficial/core@1.7.1
  - @trainheroic-unofficial/js@1.7.1

## 1.7.0

### Patch Changes

- Updated dependencies [e2bcad3]
- Updated dependencies [b0240c3]
  - @trainheroic-unofficial/core@1.7.0
  - @trainheroic-unofficial/js@1.7.0

## 1.6.1

### Patch Changes

- @trainheroic-unofficial/js@1.6.1
- @trainheroic-unofficial/core@1.6.1

## 1.6.0

### Patch Changes

- Updated dependencies [6f7da89]
  - @trainheroic-unofficial/js@1.6.0
  - @trainheroic-unofficial/core@1.6.0

## 1.5.0

### Patch Changes

- Updated dependencies [dffd968]
  - @trainheroic-unofficial/js@1.5.0
  - @trainheroic-unofficial/core@1.5.0

## 1.4.0

### Patch Changes

- Updated dependencies [b776fe2]
- Updated dependencies [b776fe2]
- Updated dependencies [b776fe2]
- Updated dependencies [b776fe2]
  - @trainheroic-unofficial/js@1.4.0
  - @trainheroic-unofficial/core@1.4.0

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

## 1.2.0

### Minor Changes

- 72bd48b: feat(coach): prescribe reps/weight for one athlete without marking the set done

  Adds a per-athlete prescription override: a coach can set the prescribed reps and/or weight on
  one of a roster athlete's scheduled sets, for that athlete only, leaving the set open (not marked
  performed) and the team/program prescription untouched. This is the API equivalent of editing an
  athlete's prescribed values in the app, and writes to the same `savedworkoutsetexercise` endpoint
  as logging but with every `param_N_made`/`completed` flag left at 0.

  Surfaces: the `prescribeForAthlete` SDK call, the `prescribe_athlete_set` MCP tool, and the
  `coach prescribe-set` CLI command. param1 is reps, param2 is weight; the write replaces the slot's
  prescribed values. Use `log_athlete_set` / `coach log-set` instead to record a set as performed.

  The internal `buildExerciseLogPayload` helper was generalized and renamed to
  `buildExerciseSetPayload`, taking a `markPerformed` flag that selects logging vs. prescribing.

- f41ac54: feat(coach): swap one exercise in a roster athlete's prescribed workout

  Adds a per-athlete exercise swap: a coach can replace one exercise in an athlete's scheduled
  team/program workout with a different one, for that athlete only, leaving the team prescription
  untouched. The new exercise carries over the slot's prescribed sets.

  Surfaces: the `swapAthleteExercise` SDK call, the `swap_athlete_exercise` MCP tool (coach
  surface, confirmation-gated), and the `coach swap-exercise --set-exercise <id> --exercise <id>
  --yes` CLI command. The slot id comes from `athlete_saved_workouts` / `coach athlete-workouts
  --log-ids`; the replacement exercise from `exercise_resolve` / `exercise_search`. Backed by
  `PUT /v5/savedWorkoutSetExercises/{id}?exerciseId=`; seeded demo athletes are read-only.

### Patch Changes

- 0f99401: fix(cloudflare): make hosted login and open-registration copy role-neutral

  Athletes authenticate through the same OAuth flow as coaches, but the consent page, the
  DEPLOY.md open-registration note, and the open-registration warning all framed it as
  coach-only. They now say "account" (coach or athlete) instead.

- Updated dependencies [0f99401]
- Updated dependencies [72bd48b]
- Updated dependencies [f41ac54]
  - @trainheroic-unofficial/js@1.2.0
  - @trainheroic-unofficial/core@1.2.0

## 1.1.1

### Patch Changes

- bb0b826: docs: revise all package READMEs for a direct prose style (remove em dashes and rhetorical framing)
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

### Patch Changes

- Updated dependencies [92a422f]
  - @trainheroic-unofficial/core@0.4.0
  - @trainheroic-unofficial/js@0.4.0

## 0.3.0

### Minor Changes

- dbe2c63: Replace the raw `th_request` escape hatch with typed tools so the model never has to guess endpoints. Adds athlete `invite`/`archive`/`restore`, team `create`/`update`/`delete` and join-code create/delete, an `analytics_query` tool covering readiness, 1RM and working-max history, training summary, compliance, and lift progress, and session `unpublish`/`copy`/`save_as_template`. Destructive and athlete-facing actions still gate through `confirmGate`; additive writes are ungated. Request shapes were verified against the live TrainHeroic API.

### Patch Changes

- Updated dependencies [dbe2c63]
  - @trainheroic-unofficial/core@0.3.0
  - @trainheroic-unofficial/js@0.3.0
