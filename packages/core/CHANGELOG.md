# @trainheroic-unofficial/core

## 4.3.6

### Patch Changes

- f91dfad: Add a read-only workout preview for coaches and track preview use, build outcomes, and failure stages in the hosted MCP. A saved draft with a failed read-back now gives the coach the IDs needed to retry the read instead of creating another draft.
- Updated dependencies [f91dfad]
  - @trainheroic-unofficial/dto@4.3.6
  - @trainheroic-unofficial/js@4.3.6

## 4.3.5

### Patch Changes

- Updated dependencies [99d4d32]
- Updated dependencies [05f6b8d]
- Updated dependencies [134f7ac]
- Updated dependencies [b0b4ebc]
- Updated dependencies [b694200]
  - @trainheroic-unofficial/js@4.3.5
  - @trainheroic-unofficial/dto@4.3.5

## 4.3.4

### Patch Changes

- Updated dependencies [316ab58]
  - @trainheroic-unofficial/js@4.3.4
  - @trainheroic-unofficial/dto@4.3.4

## 4.3.3

### Patch Changes

- def471c: `buildSession` (and the `workout_build` tool) now removes the draft session it created when a later save fails, so a failed build leaves nothing on the calendar and building the same day again does not create a duplicate. When an exercise save fails, the error names the block position, title, and exercises it was saving. If removing the draft also fails, the error gives the program id and session id to pass to `session_remove`.
- Updated dependencies [950f881]
- Updated dependencies [def471c]
  - @trainheroic-unofficial/js@4.3.3
  - @trainheroic-unofficial/dto@4.3.3

## 4.3.2

### Patch Changes

- a6e7ff4: `workout_build`, `buildSession`, and `workoutSpecSchema` now reject an empty `blocks` list before any request is sent. TrainHeroic answered that case with HTTP 400 only after creating the session, which left an empty draft on the calendar. The new `workoutBlocksSchema` export (with its `WorkoutBlocks` type) holds the rule.
- 716af9b: Program ids passed to `workout_build`, `workout_read`, `workout_publish`, `session_remove`, and `session_copy` must now be positive integers. TrainHeroic answers a calendar read for program 0 with HTTP 500, and the input check now rejects that id before any request, with a message that says where a valid program id comes from. The new dto export `programIdArgSchema` holds the rule. The CLI's `coach workout build`, `coach workout read`, `coach workout remove`, and `coach session-copy` reject a program id below 1 the same way.
- Updated dependencies [dcb63fe]
- Updated dependencies [a6e7ff4]
- Updated dependencies [716af9b]
  - @trainheroic-unofficial/js@4.3.2
  - @trainheroic-unofficial/dto@4.3.2

## 4.3.1

### Patch Changes

- afb1619: `analytics_query` checks `exerciseId` against the exercise library before it calls the exercise analytics (`lift-1rm-history`, `working-max-history`, `lift-progress-team`). TrainHeroic charts only exercises recorded as a load lifted for reps, and a live probe of every param-type pair showed the rule: slot 1 is weight, or slot 1 is reps or unset and slot 2 is lb, %max, or the kettlebell load code. Loaded carries and holds such as KB Farmer's Walk ([ft, lb]) and Step Up (Goblet) ([sec, lb]) are rejected even though they are weighted. A mirrored exercise outside that rule now gets a tool error naming the exercise and its units, with no upstream request. The SDK exports the rule as `supportsLiftAnalytics` and `analyticsMetricUsesExercise`, and the tool description and the "Invalid exercise id" hint state the rule in exercise_search units.
- Updated dependencies [afb1619]
- Updated dependencies [ff722f5]
- Updated dependencies [e0bd3f5]
  - @trainheroic-unofficial/js@4.3.1
  - @trainheroic-unofficial/dto@4.3.1

## 4.3.0

### Minor Changes

- da269f0: Let `workout_build` and `buildSession` prescribe a unit other than an exercise's library default,
  such as a percentage of max (`"secondaryUnit": "%max"`) or RPE on a built-in pounds lift like Back
  Squat, or meters on the stock miles `Run`. TrainHeroic stores an inserted exercise row with the
  library's param types, and keeps the requested types when the row is saved again by id, which is how
  the coach web app's unit picker works.

  `buildSession` resolves each stated unit to a param type (new `resolveExerciseUnits`), inserts the
  rows, and saves again by id each row whose overridden slots (new `overriddenSlots`) the insert
  stored in the library type. It throws when the save response is not a row list, when a sent
  exercise has no matching row, or when the second save still does not keep the requested types. A
  unit that differs from the default is set on the session and reported as an advisory note. An
  explicit `param_N_type` on a slot without values is ignored with a warning, so that slot keeps the
  library default as before. The build still fails before writing when a unit is unknown, conflicts
  with an explicit `param_N_type`, or is `sec` or `in` without a `param_N_type` (each names two
  TrainHeroic types).

### Patch Changes

- 5764ab4: `analytics_query` errors now include TrainHeroic's response text. Before, a lift metric called with
  an exercise that is not a weighted lift failed with only "Analytics lift-1rm-history failed
  (HTTP 400)." The error now relays "Invalid exercise id" and explains that `exerciseId` must be a
  weighted lift such as Back Squat, so an agent can correct the call.
- fd07a53: Fix `session_save_as_template` and `coach session-save-template`, which failed with HTTP 500 for
  every caller. TrainHeroic's `saveWorkoutAsTemplate/{workoutId}` endpoint also needs a body whose
  `id` is the session's programWorkout id; the tool sent no body. The new SDK function
  `saveSessionAsTemplate(client, { workoutId, pwId, title })` sends `{ id: pwId, title }`, and the
  tool and CLI command now take `workoutId`, `pwId`, and `title` (`--workout`, `--pw`, `--title`).
  `workout_read` and `readSession` now return the session's `workoutId`, so a session found on a
  calendar date has both ids.
- Updated dependencies [5764ab4]
- Updated dependencies [580f62d]
- Updated dependencies [fd07a53]
- Updated dependencies [da269f0]
  - @trainheroic-unofficial/js@4.3.0
  - @trainheroic-unofficial/dto@4.3.0

## 4.2.0

### Patch Changes

- Updated dependencies [46d178c]
  - @trainheroic-unofficial/js@4.2.0
  - @trainheroic-unofficial/dto@4.2.0

## 4.1.1

### Patch Changes

- @trainheroic-unofficial/dto@4.1.1
  - @trainheroic-unofficial/js@4.1.1

## 4.1.0

### Patch Changes

- 4f83b95: Upgrade the MCP TypeScript SDK to 2.3.1 and the hosted Worker's `agents` package to 0.27.0. Servers convert tool schemas only when tools are listed, which cuts the work the hosted Worker does on every request, and a closed connection no longer raises an unhandled rejection on Cloudflare Workers.
- 4fb4bed: Update zod to 4.6.5, Hono to 4.13.13, and the Drizzle ORM 1.0 release candidate to its newest snapshot.
- dad246b: Run the test suites on vitest 5.0.3. The hosted Worker's tests move to `@cloudflare/vitest-plugin` 1.4.0, the first release with vitest 5 support, and wrangler moves to 4.149.0 to match the plugin. These are development dependencies, so published package contents are unchanged.
- Updated dependencies [4fb4bed]
- Updated dependencies [dad246b]
  - @trainheroic-unofficial/dto@4.1.0
  - @trainheroic-unofficial/js@4.1.0

## 4.0.0

### Major Changes

- c94a5f9: Require intended units for populated workout exercise slots. `buildSession` now requires an exercise index and checks current TrainHeroic units before creating or publishing a workout. The coach CLI and MCP builder use the same validation.

### Patch Changes

- Updated dependencies [c94a5f9]
  - @trainheroic-unofficial/dto@4.0.0
  - @trainheroic-unofficial/js@4.0.0

## 3.7.2

### Patch Changes

- 300caee: Use the explicit `confirm:true` recovery flow when a modern MCP client cannot show confirmation
  prompts, returning model-readable guidance while keeping the confirmation gate closed.
- @trainheroic-unofficial/dto@3.7.2
  - @trainheroic-unofficial/js@3.7.2

## 3.7.1

### Patch Changes

- 2dc17ec: Supply TrainHeroic's required `points_of_performance` field when creating custom exercises,
  validate exercise parameter-type codes, and preserve bounded, credential-scrubbed provider error
  diagnostics in telemetry and exercise write failures.
- 2a4a66f: Refresh runtime dependencies and workspace tooling across the published packages.
- Updated dependencies [2dc17ec]
- Updated dependencies [2a4a66f]
  - @trainheroic-unofficial/dto@3.7.1
  - @trainheroic-unofficial/js@3.7.1

## 3.7.0

### Patch Changes

- Updated dependencies [8ea6507]
  - @trainheroic-unofficial/js@3.7.0
  - @trainheroic-unofficial/dto@3.7.0

## 3.6.0

### Patch Changes

- Updated dependencies [50744bc]
  - @trainheroic-unofficial/js@3.6.0
  - @trainheroic-unofficial/dto@3.6.0

## 3.5.2

### Patch Changes

- c218865: Fix `searchExerciseHistory` (and the `athlete_exercises` tool / `athlete exercises --q` command built on it) returning up to `limit` unrelated exercises for a query that matches nothing: rows are now filtered to titles carrying every query token before ranking, and a blank query returns no rows. Fix `coach athlete-lift-history --until` dropping a session whose completion date carries a time component, by sharing the `historyInRange` window helper between the SDK, the MCP tools, and the CLI.
- c36add1: Performance: set-logging writes (`athlete_log_set`, `log_athlete_set`, the prescribe tools, and the session-log tools) fan out their per-exercise and per-set PUTs with a small pool instead of one round trip at a time, with session failures reporting every confirmed partial write; `roster_activity` uses a true pool rather than batches that wait for their slowest member; main-lift discovery tallies performed exercises straight off the saved copies instead of building the full merged workout view for a year of sessions; the MCP result serializer serializes once for both text and structured content and stops walking an oversized list at the first element that no longer fits; the in-memory exercise library dedupes concurrent cold loads; shared collection operations use `es-toolkit`; invalid concurrency limits fail fast; the messaging warehouse syncs streams with a bounded pool; and the coach PR warehouse writes one multi-row insert per athlete.
- Updated dependencies [c218865]
- Updated dependencies [c36add1]
- Updated dependencies [38824dd]
  - @trainheroic-unofficial/js@3.5.2
  - @trainheroic-unofficial/dto@3.5.2

## 3.5.1

### Patch Changes

- d2692c8: Split exercise prescriptions above TrainHeroic's ten-set limit into consecutive blocks after explicit user confirmation, and reject mismatched per-set rep and weight arrays.
- Updated dependencies [d2692c8]
  - @trainheroic-unofficial/js@3.5.1
  - @trainheroic-unofficial/dto@3.5.1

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
  - @trainheroic-unofficial/dto@3.5.0
  - @trainheroic-unofficial/js@3.5.0

## 3.4.0

### Minor Changes

- 466e51e: feat(athlete): add a session note (and optional RPE) on a workout

  Athletes can leave the free-text note on a saved workout via `PUT /1.0/athlete/savedworkout/{id}`.
  Adds SDK `setAthleteWorkoutNote`, MCP `athlete_workout_note`, and CLI `athlete workout-note`.
  `athlete_workouts` now surfaces `notes` and `rpe` from the saved copy, distinct from coach
  `instruction`.

### Patch Changes

- Updated dependencies [466e51e]
  - @trainheroic-unofficial/dto@3.4.0
  - @trainheroic-unofficial/js@3.4.0

## 3.3.3

### Patch Changes

- bcb590d: Correct MCP open-world annotations so private TrainHeroic operations remain closed-world while invitations and athlete-facing messages retain their external-action hints.
- @trainheroic-unofficial/dto@3.3.3
  - @trainheroic-unofficial/js@3.3.3

## 3.3.2

### Patch Changes

- @trainheroic-unofficial/dto@3.3.2
  - @trainheroic-unofficial/js@3.3.2

## 3.3.1

### Patch Changes

- 3317d39: Require confirmation for tool actions that overwrite existing records or submit feedback.
- @trainheroic-unofficial/dto@3.3.1
  - @trainheroic-unofficial/js@3.3.1

## 3.3.0

### Minor Changes

- 48fe6bc: Add structured MCP tool results and reusable output schemas for hosted tool validation.

### Patch Changes

- Updated dependencies [48fe6bc]
  - @trainheroic-unofficial/dto@3.3.0
  - @trainheroic-unofficial/js@3.3.0

## 3.2.0

### Minor Changes

- c6b63fe: Add program/exercise delete, custom-exercise update, session-template library CRUD,
  athlete circuit/program/recent-exercise reads, notifications list, subscriptions,
  prescription templates, coach-athlete-team calendar, and team auto-publish after
  live-probing the undocumented TrainHeroic paths.

### Patch Changes

- 6c2400e: Fix team auto-publish when targeting a team id: resolve `group_program` first, then GET that program. The `--team` / `teamId` path previously requested `/3.0/coach/program/undefined`.
- Updated dependencies [6c2400e]
- Updated dependencies [c6b63fe]
  - @trainheroic-unofficial/dto@3.2.0
  - @trainheroic-unofficial/js@3.2.0

## 3.1.1

### Patch Changes

- 0d0a9e9: Resolve standalone container ids to their underlying TrainHeroic program ids instead of reporting an authentication error, and add typed SDK, MCP, and CLI support for creating standalone calendars and fixed programs.
- Updated dependencies [0d0a9e9]
  - @trainheroic-unofficial/js@3.1.1
  - @trainheroic-unofficial/dto@3.1.1

## 3.1.0

### Minor Changes

- 77fd0ec: feat(athlete): set planned reps or weight without logging the set

  Adds `prescribeAthleteSet` to the SDK, `athlete_prescribe_set` to the MCP athlete surface, and
  `athlete prescribe-set` to the CLI. The write updates the logged-in athlete's prescription while
  leaving every performed/completion flag clear, so an assistant can record a target load before the
  workout without falsely adding a completed set to exercise history.

### Patch Changes

- Updated dependencies [77fd0ec]
  - @trainheroic-unofficial/dto@3.1.0
  - @trainheroic-unofficial/js@3.1.0

## 3.0.1

### Patch Changes

- 100bc29: Reduce repeated exercise, roster, workout, and messaging requests. Message reads now accept an
  incremental comment cursor, and large workout builds bound their concurrent upstream writes.
- Updated dependencies [100bc29]
  - @trainheroic-unofficial/js@3.0.1
  - @trainheroic-unofficial/dto@3.0.1

## 3.0.0

### Patch Changes

- Updated dependencies [5e3cf8e]
  - @trainheroic-unofficial/js@3.0.0
  - @trainheroic-unofficial/dto@3.0.0

## 2.1.2

### Patch Changes

- Updated dependencies [c8914cf]
  - @trainheroic-unofficial/js@2.1.2
  - @trainheroic-unofficial/dto@2.1.2

## 2.1.1

### Patch Changes

- Updated dependencies [448d5de]
  - @trainheroic-unofficial/js@2.1.1
  - @trainheroic-unofficial/dto@2.1.1

## 2.1.0

### Minor Changes

- 28bb2fe: Allow team_update to reassign a team's calendar via groupProgram, and workout_build athleteId to write on a roster athlete's coach calendar (GET /v5/calendars/athletes/{id}).

### Patch Changes

- Updated dependencies [28bb2fe]
  - @trainheroic-unofficial/js@2.1.0
  - @trainheroic-unofficial/dto@2.1.0

## 2.0.2

### Patch Changes

- d76fe73: Support text-only Circuit / Conditioning blocks in workout_build, clarify personal_cal coach-write errors, and add a live-api-probe skill.
- Updated dependencies [d76fe73]
  - @trainheroic-unofficial/dto@2.0.2
  - @trainheroic-unofficial/js@2.0.2

## 2.0.1

### Patch Changes

- @trainheroic-unofficial/dto@2.0.1
- @trainheroic-unofficial/js@2.0.1

## 2.0.0

### Major Changes

- 627318f: Migrate MCP servers to SDK v2 (`@modelcontextprotocol/server@2.0.0`).

  Hosted worker replaces deprecated `McpAgent` Durable Objects with stateless `createMcpHandler` factories. `confirmGate` uses multi-round-trip `input_required` (with `confirm:true` fallback). OAuth enables Client ID Metadata Documents, backed by the `global_fetch_strictly_public` compatibility flag; protected-resource metadata stays request-derived so all three mount paths and every origin advertise a correct RFC 9728 identifier. DCR `/register` remains for the deprecation window. Local stdio servers use `serveStdio`. See ADR 0001 and #73.

  `TrainHeroicClient` gains an `onSession` callback so a caller can hold the session token across short-lived clients; the hosted worker uses it to avoid re-authenticating on every stateless MCP request.

  **Breaking (CLI):** removes the `trainheroic request <METHOD> <path>` raw-request command. Every endpoint is reached through a typed command, matching the MCP surface, which never had a raw tool.

### Patch Changes

- Updated dependencies [627318f]
  - @trainheroic-unofficial/js@2.0.0
  - @trainheroic-unofficial/dto@2.0.0

## 1.7.4

### Patch Changes

- @trainheroic-unofficial/dto@1.7.4
- @trainheroic-unofficial/js@1.7.4

## 1.7.3

### Patch Changes

- Updated dependencies [066de31]
  - @trainheroic-unofficial/js@1.7.3
  - @trainheroic-unofficial/dto@1.7.3

## 1.7.2

### Patch Changes

- Updated dependencies [7025fbe]
  - @trainheroic-unofficial/js@1.7.2
  - @trainheroic-unofficial/dto@1.7.2

## 1.7.1

### Patch Changes

- 6ef808a: Stop `athlete_exercises` from silently truncating the exercise catalog.

  The tool capped `limit` at 200 and, on a no-query call, sliced the full catalog down to whatever `limit` the model passed. A model reaching for the whole library would pass the advertised maximum (200) and get exactly 200 rows back with no signal that more existed, so an account with 322 exercises looked like it only had 200 (the missing ones only showed up via the synced warehouse). The underlying `/v5/users/exercises/history` endpoint returns the entire catalog in one response; the cap was purely in the tool layer.

  The `limit` cap is removed (`jsonResult` still budget-bounds an oversized payload), and a no-query call that a `limit` clips now returns the results wrapped in the standard `__truncated` marker (`returned`/`total`/`omitted` plus a hint to re-call without `limit`), so a partial catalog can no longer read as complete. That marker is now produced by a single `clipArray` helper shared with the size-budget path, so the model-facing shape has one definition. The description now states that calling with no arguments returns the athlete's full catalog and that `limit` only caps a search.

  - @trainheroic-unofficial/dto@1.7.1
  - @trainheroic-unofficial/js@1.7.1

## 1.7.0

### Minor Changes

- e2bcad3: Let an athlete substitute a prescribed exercise in a coach-scheduled workout. closes #44

  The athlete surface gains `athlete_swap_exercise` (MCP) and `athlete swap-exercise` (CLI), the self-service counterpart to the coach's `swap_athlete_exercise`. An athlete reads a slot's `savedWorkoutSetExerciseId` from `athlete_log_targets` and a replacement exercise id from `athlete_exercises`, then swaps the movement in a non-personal (coach-scheduled) session for their own copy only — the team/program prescription is untouched. Previously the athlete write surface could log results into a prescribed slot but never change which exercise the slot was, so an in-app substitution had no representation through the integration.

  Both surfaces reuse the existing SDK `swapAthleteExercise` and the `swapAthleteExerciseArgsSchema` shape, and the write is gated the same way as the other athlete-facing writes (elicitation or `confirm: true` / `--yes`).

### Patch Changes

- Updated dependencies [b0240c3]
  - @trainheroic-unofficial/dto@1.7.0
  - @trainheroic-unofficial/js@1.7.0

## 1.6.1

### Patch Changes

- @trainheroic-unofficial/dto@1.6.1
- @trainheroic-unofficial/js@1.6.1

## 1.6.0

### Minor Changes

- 6f7da89: feat(athlete): log-targets read, personal-session removal, and a scheduled-duplicate warning

  Closes the athlete-logging friction reported from real usage (GitHub #28, #29): logging into a coach-scheduled workout was hard to reach, and the workaround left a stray session nothing could delete.

  `athlete_log_targets` (CLI: `athlete log-targets`) is a new athlete read that returns the `savedWorkoutSetId` + `savedWorkoutSetExerciseId` that `athlete_log_set` needs, as a compact one-row-per-set view — no `raw` blob to dig through, and a `program`/`programId`/`teamId` filter to pick one workout when several fall on the same day. It mirrors the coach `athlete_saved_workouts` tool on the athlete's own surface. `athlete_log_set`'s description now points here for the ids.

  `athlete_session_remove` (CLI: `athlete session-remove`) deletes a personal (self-created) workout session — the cleanup for a stray ad-hoc log. It is gated (confirmation / `--yes`) and personal-only: it re-reads the day and refuses a coach-scheduled workout.

  `athlete_log_session` keeps its off-plan semantics but now flags when a logged lift was already on a coach-scheduled workout that day: the result carries `scheduledAlternatives` (the matching ids), the MCP tool adds a hint, and the CLI prints an advisory to stderr — pointing at `athlete_log_set` to log into the schedule, or `athlete_session_remove` to drop the personal session.

  `athlete_workouts` views now carry a `personal` flag so a stray personal session is identifiable (its `id` is what `athlete_session_remove` takes).

  The eval harness gains three scenarios for these paths (log into one of several same-day workouts, remove a stray personal session, the scheduled-duplicate warning), run on both the MCP and CLI surfaces, plus a `packages/eval/CLAUDE.md` documenting the harness.

### Patch Changes

- Updated dependencies [6f7da89]
  - @trainheroic-unofficial/dto@1.6.0
  - @trainheroic-unofficial/js@1.6.0

## 1.5.0

### Patch Changes

- dffd968: fix(log-set): place partial logs in the right slots and stop completing supersets early

  Two fixes to the set-logging write (`athlete_log_set`, the coach `log_athlete_set`, and `coach`/`athlete log-set`), both reported from real usage.

  A logged set now carries an optional 1-based `slot` so a caller can place a result at a specific prescribed position — e.g. logging three top singles into positions 4–6 of an `8,5,3,1,1,1` "find a 1RM" ramp instead of into the 8/5/3 ramp positions. Omitting `slot` fills positions sequentially as before. A partial log records only the positions it sends, keeps any positions logged in an earlier call, and leaves the rest unlogged — so completing the set no longer marks untouched prescribed sets as performed. (Coach `prescribe_athlete_set` keeps its full-replacement contract and is unaffected.)

  Verified end-to-end against the live API with the test athlete: slot-targeted singles land in positions 4–6, the un-logged warm-up positions stay unmarked through set completion, and logging one exercise of a superset leaves its siblings untouched.

  In a superset/circuit, the block is marked complete only once every exercise in it has logged results (written in the call, or already logged). Logging one exercise no longer flips its siblings to "done" with empty fields — the cause of the app's "NAN LB" session total. A log that carries no values for any exercise also no longer completes the set. The log response now reports `setCompleted` so a caller can tell whether the block was closed or left open for the remaining exercises.

- Updated dependencies [dffd968]
  - @trainheroic-unofficial/dto@1.5.0
  - @trainheroic-unofficial/js@1.5.0

## 1.4.0

### Minor Changes

- b776fe2: fix(coach): reach a high-enrollment athlete's log ids without the raw view (#18)

  For an athlete enrolled in many programs on one day, `athlete_saved_workouts` with `raw:true`
  truncated the response to a single workout, so the `savedWorkoutSetId` / `savedWorkoutSetExerciseId`
  that `prescribe_athlete_set` and `log_athlete_set` need were unreachable for every program past the
  first — blocking prescription and logging for those athletes.

  Two changes fix it:

  - The default (non-`raw`) view of `athlete_saved_workouts` is now COMPACT — one row per saved set
    carrying the program/programId, the savedWorkoutSetId, and each exercise's savedWorkoutSetExerciseId
    (with prescribed/performed values). It stays small even for a high-enrollment athlete, so those ids
    no longer depend on the large `raw` blob that truncates. `presentLogTargets` (the SDK projection
    behind it, also surfaced by the CLI's `--log-ids`) now includes program/team identity.
  - `athlete_saved_workouts` and the CLI `coach athlete-workouts` take an optional `programId` / `teamId`
    filter (via the new `selectWorkoutsByProgram` SDK helper) to target one program's session directly.

  The `log_athlete_set`, `prescribe_athlete_set`, and `swap_athlete_exercise` tool descriptions no
  longer point at `raw:true`; they direct callers to the compact default view (and `programId` when the
  athlete is on several programs).

- b776fe2: fix(coach): filter a roster athlete's saved workouts by program name, and clarify a write error

  Two usability fixes the eval harness surfaced:

  - `athlete_saved_workouts` now accepts a `program` title substring (case-insensitive) to target one
    program's session, so a coach no longer has to side-call `list_teams` to resolve a `programId`
    first. `selectWorkoutsByProgram` gains a `programTitle` match; the CLI `coach athlete-workouts`
    gains `--program <title>` (and renames the id form to `--program-id`).
  - The set-write error thrown when a saved-copy exercise has no `workout_set_exercise_id` now states
    the id is a `savedWorkoutSetExerciseId` (not an `exercise_id`) and points back at
    `athlete_saved_workouts`, instead of the ambiguous "Could not resolve workout_set_exercise_id for
    exercise N" wording that conflated the two id types.

### Patch Changes

- b776fe2: fix(coach): steer per-date "what did they do today" reads to the date-precise tool

  An eval surfaced that a model asking "what did <athlete> do today" reached for `athlete_training`
  (a whole-month overview with no per-session date) and thrashed, instead of `athlete_saved_workouts`
  with a one-day window (which carries the date and the performed/logged sets). The capability was
  always there; the descriptions didn't point at it. Now:

  - `athlete_saved_workouts` leads with being the DATE-PRECISE coach read — pass startDate=endDate=the
    day to see what an athlete did/logged on it — rather than only "the source of log ids for writes".
  - `athlete_training` states it has NO per-session date and redirects day-specific questions to
    `athlete_saved_workouts`.

  Verified with a new eval (`coach-per-date-log`): on the weaker model the steering went from flaky
  (1/4) to reliable (4/4 on MCP, 2/2 on CLI), with a clean 2–3 call path.

- Updated dependencies [b776fe2]
- Updated dependencies [b776fe2]
- Updated dependencies [b776fe2]
  - @trainheroic-unofficial/js@1.4.0
  - @trainheroic-unofficial/dto@1.4.0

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
  - @trainheroic-unofficial/dto@1.3.0
  - @trainheroic-unofficial/js@1.3.0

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
  - @trainheroic-unofficial/dto@1.2.0
  - @trainheroic-unofficial/js@1.2.0

## 1.1.1

### Patch Changes

- bb0b826: docs: revise all package READMEs for a direct prose style (remove em dashes and rhetorical framing)
- Updated dependencies [bb0b826]
  - @trainheroic-unofficial/dto@1.1.1
  - @trainheroic-unofficial/js@1.1.1

## 1.1.0

### Patch Changes

- @trainheroic-unofficial/dto@1.1.0
- @trainheroic-unofficial/js@1.1.0

## 1.0.0

### Patch Changes

- @trainheroic-unofficial/dto@1.0.0
- @trainheroic-unofficial/js@1.0.0

## 0.6.5

### Patch Changes

- b0a0ca8: feat(core): coach "Log for Athlete" — log/edit a roster athlete's reps & weights via `PUT /1.0/coach/savedworkoutsetexercise/{id}/{athleteId}` (+ block-complete). Adds SDK `logForAthlete` / `fetchCoachAthleteWorkouts` (sharing `logAthleteSet`'s two-step write), the `log_athlete_set` + `athlete_saved_workouts` MCP tools, and the `coach log-set` / `coach athlete-workouts` CLI commands. Note: TrainHeroic's seeded demo athletes are read-only and 401 on the data write; real invited athletes persist.
- Updated dependencies [d0770f1]
  - @trainheroic-unofficial/js@0.6.5
  - @trainheroic-unofficial/dto@0.6.5

## 0.6.4

### Patch Changes

- New coach `roster_activity(athleteIds)` tool ranks a roster by actual training recency (each athlete's all-time session count and first/last logged date, sorted most-recently-active first), so "who is my most recently active athlete / who is falling behind" no longer needs an analytics fan-out off the misleading app-login signal. Backed by `fetchRosterActivity` in the SDK, which fans out the per-athlete profile summary, normalizes the API's epoch placeholder to null, and breaks recency ties by session count.
  - @trainheroic-unofficial/dto@0.6.4
  - @trainheroic-unofficial/js@0.6.4

## 0.6.3

### Patch Changes

- Eval-driven usability batch (rounds 3 / 3b). `athlete_workouts` gains a `summary` mode (one compact row per session) that ends the dense-week file offload; new coach `athlete_training(athleteId, year, month)` tool returns a roster athlete's logged month with the exercises they performed, which is also the discovery handle for picking lifts to query in `athlete_lift_history`; `list_athletes` name filter now matches each word independently ("Kyle Jones" finds "Jones, [Demo] Kyle"); plus discovery-triage and accuracy description tuning across the athlete and coach surfaces.
  - @trainheroic-unofficial/dto@0.6.3
  - @trainheroic-unofficial/js@0.6.3

## 0.6.2

### Patch Changes

- Require Node >= 24 and move the toolchain to pnpm 11. Release is now automated in CI (deploy on merge to main, publish on a version tag via npm OIDC trusted publishing).
  - @trainheroic-unofficial/dto@0.6.2
  - @trainheroic-unofficial/js@0.6.2

## 0.6.1

### Patch Changes

- Improve MCP tool usability from eval findings: add coach-side `athlete_lift_history` (a roster athlete's PR board + dated session series for one lift), add `since`/`until` date filtering to `athlete_exercise_history`, and fix `athlete_exercises` to honor `limit` when no query is given. Sharpen descriptions so all-time totals route to `athlete_profile` (not window-summing), `analytics_query` documents that `userIds` takes the whole roster in one call, and `list_teams`/`list_athletes`/`list_programs`/exercise/messaging/working-maxes clarify their semantics.
  - @trainheroic-unofficial/dto@0.6.1
  - @trainheroic-unofficial/js@0.6.1

## 0.6.0

### Minor Changes

- 6075bc4: Surface logged results in `athlete_workouts`: the presenter now merges the athlete's logged
  copy onto the prescription, so each exercise carries both `prescribed` and `performed` sets and
  each workout a top-level `logged` flag (keyed off the per-set `param_N_made` signal, since the
  API leaves completion flags at 0 on logged sessions). Adds `loggedOnly` and `limit` arguments
  (and a `selectWorkouts` SDK helper, CLI `--logged-only`/`--limit`) so "did I record anything /
  what did I do" answers in one call. The hosted warehouse mirrors this (migration 0004 adds
  `athlete_workout.logged` and `athlete_workout_exercise.performed`). Also sharpens the athlete
  history and coach analytics tool descriptions, and adds exhaustive fail-closed tests for every
  gated coach tool.

### Patch Changes

- @trainheroic-unofficial/dto@0.6.0
- @trainheroic-unofficial/js@0.6.0

## 0.5.0

### Patch Changes

- @trainheroic-unofficial/dto@0.5.0
- @trainheroic-unofficial/js@0.5.0

## 0.4.2

### Patch Changes

- Add a server `instructions` string so the host model describes actions in the app's own terms
  and stops surfacing internal tool names (e.g. `athlete_session_create`) and ids in user-facing
  replies. Each server now reports its own `package.json` version instead of a hardcoded string.
  - @trainheroic-unofficial/dto@0.4.2
  - @trainheroic-unofficial/js@0.4.2

## 0.4.1

### Patch Changes

- Updated dependencies
  - @trainheroic-unofficial/js@0.4.1
  - @trainheroic-unofficial/dto@0.4.1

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
  - @trainheroic-unofficial/js@0.4.0
  - @trainheroic-unofficial/dto@0.4.0

## 0.3.0

### Minor Changes

- dbe2c63: Replace the raw `th_request` escape hatch with typed tools so the model never has to guess endpoints. Adds athlete `invite`/`archive`/`restore`, team `create`/`update`/`delete` and join-code create/delete, an `analytics_query` tool covering readiness, 1RM and working-max history, training summary, compliance, and lift progress, and session `unpublish`/`copy`/`save_as_template`. Destructive and athlete-facing actions still gate through `confirmGate`; additive writes are ungated. Request shapes were verified against the live TrainHeroic API.

### Patch Changes

- @trainheroic-unofficial/dto@0.3.0
- @trainheroic-unofficial/js@0.3.0
