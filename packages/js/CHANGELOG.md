# @trainheroic-unofficial/js

## 4.3.6

### Patch Changes

- f91dfad: Add a read-only workout preview for coaches and track preview use, build outcomes, and failure stages in the hosted MCP. A saved draft with a failed read-back now gives the coach the IDs needed to retry the read instead of creating another draft.
- Updated dependencies [f91dfad]
  - @trainheroic-unofficial/dto@4.3.6

## 4.3.5

### Patch Changes

- 99d4d32: `addExercisesToWorkout` now recognizes TrainHeroic's two HTTP 404 responses for a bad id. "Workout not found" means the workout id is not one of the athlete's personal workouts, and the thrown message says to pass the workoutId returned when the personal session was created. "Exercise/Circuit not found" means an exercise id does not exist, and the thrown message lists the exercise ids sent. Both responses stay out of HTTP error telemetry because they are caller input errors. Other failures are still reported, and their message now includes TrainHeroic's error text. The `athlete_session_add_exercises` and `athlete_log_session` tools and the CLI read through this function.
- 05f6b8d: The coach reads of one athlete now recognize TrainHeroic's HTTP 401 for an athlete who exists but is not on the coach's roster, in addition to the HTTP 404 "Athlete not found" for an id no user has. This covers the date-range workout read (`fetchCoachAthleteWorkouts`), the individual calendar read (`fetchCoachAthleteCalendar`), and the new `fetchCoachAthleteTeamCalendar` for the coach-athlete team calendar. Each throws a message that names the athlete id and says to use an id from the coach's roster list, and keeps the response out of HTTP error telemetry. The `athlete_saved_workouts`, `workout_build`, and `coach_athlete_team_calendar` tools and the matching CLI commands read through these functions.
- 134f7ac: When TrainHeroic rejects a client's saved email and password (HTTP 401 or 403 from the login endpoint, which almost always means the TrainHeroic password changed), `TrainHeroicAuthError` now says so and tells the reader to sign in again: reconnect the connector for the hosted server, or update `TRAINHEROIC_PASSWORD` for a local server or the CLI. Other login failures name their HTTP status. A credential rejection no longer reaches `onHttpError`, because it is a normal answer to a wrong or changed password; every other login failure still does. New `attemptTrainHeroicLogin` returns the rejection status alongside the session, and `loginTrainHeroic` is unchanged for callers.
- b0b4ebc: New `fetchTeam` reads one team (`GET /v5/teams/{teamId}`). TrainHeroic answers HTTP 404 "Team not found" for an id no team has and HTTP 401 "Unauthorized" for another coach's team. For both, `fetchTeam` throws a message that names the team id and says to use an id from the coach's team list, and keeps the response out of HTTP error telemetry. Other failures are still reported. The `get_team` tool, the CLI `coach team` command, `updateTeam` when it reads the current title, and team-targeted auto-publish settings read through it.
- b694200: New `unpublishSession` unpublishes a session by pwId. TrainHeroic answers HTTP 401 when the pwId is a session the coach cannot change, such as another coach's session or a workoutId passed in place of the pwId. `unpublishSession` throws a message that names the pwId and says which id to pass, and keeps that response out of HTTP error telemetry. A pwId no session has gets HTTP 500 "Server Error" from TrainHeroic; that failure is still reported, and its message now says what causes it. The `session_unpublish` tool and the CLI `coach session-unpublish` command go through this function.
- @trainheroic-unofficial/dto@4.3.5

## 4.3.4

### Patch Changes

- 316ab58: `fetchCoachAthleteWorkouts` now recognizes TrainHeroic's HTTP 404 "Athlete not found" response, which the coach date-range read returns for an athlete id outside the coach's roster. It throws a message that names the athlete id and says to use an id from the coach's roster list, and it keeps that response out of HTTP error telemetry because it is a caller input error. Other failures of the date-range read are still reported. The `athlete_saved_workouts`, `log_athlete_set`, `prescribe_athlete_set`, and `coach_log_session` tools and the CLI read through this function.
- @trainheroic-unofficial/dto@4.3.4

## 4.3.3

### Patch Changes

- 950f881: `TrainHeroicHttpError.requestBody` now describes an array of row objects, such as a `saveWorkoutSetExercises` payload, with one line for each of the first ten rows. A line holds the exercise id, order, and set count, the documented param types, whether the row carries an `id`, how many set slots are filled and how many are not plain numbers, the longest slot value, and the length of the title and instruction. It never contains the title, instruction, or slot text. Before this change, an array body was reported only by its length, so a rejected exercise save could not be traced to the row that caused it.
- def471c: `buildSession` (and the `workout_build` tool) now removes the draft session it created when a later save fails, so a failed build leaves nothing on the calendar and building the same day again does not create a duplicate. When an exercise save fails, the error names the block position, title, and exercises it was saving. If removing the draft also fails, the error gives the program id and session id to pass to `session_remove`.
- @trainheroic-unofficial/dto@4.3.3

## 4.3.2

### Patch Changes

- dcb63fe: `copySession` no longer reports TrainHeroic's HTTP 401 for a copy target the coach cannot write to the client's `onHttpError` hook. The client still re-logs in once before treating the 401 as final, `copySession` still throws the error that explains the cause, and other HTTP failures are still reported.
- a6e7ff4: `workout_build`, `buildSession`, and `workoutSpecSchema` now reject an empty `blocks` list before any request is sent. TrainHeroic answered that case with HTTP 400 only after creating the session, which left an empty draft on the calendar. The new `workoutBlocksSchema` export (with its `WorkoutBlocks` type) holds the rule.
- Updated dependencies [a6e7ff4]
- Updated dependencies [716af9b]
  - @trainheroic-unofficial/dto@4.3.2

## 4.3.1

### Patch Changes

- afb1619: `analytics_query` checks `exerciseId` against the exercise library before it calls the exercise analytics (`lift-1rm-history`, `working-max-history`, `lift-progress-team`). TrainHeroic charts only exercises recorded as a load lifted for reps, and a live probe of every param-type pair showed the rule: slot 1 is weight, or slot 1 is reps or unset and slot 2 is lb, %max, or the kettlebell load code. Loaded carries and holds such as KB Farmer's Walk ([ft, lb]) and Step Up (Goblet) ([sec, lb]) are rejected even though they are weighted. A mirrored exercise outside that rule now gets a tool error naming the exercise and its units, with no upstream request. The SDK exports the rule as `supportsLiftAnalytics` and `analyticsMetricUsesExercise`, and the tool description and the "Invalid exercise id" hint state the rule in exercise_search units.
- ff722f5: Analytics reads (`queryAnalytics`) no longer report TrainHeroic's HTTP 400 "Invalid exercise id" rejection to the client's `onHttpError` hook. The read still throws an error that explains which exercises the metric accepts, and other analytics failures are still reported. `RequestOptions` gains `isExpectedFailure`, a predicate over the final status and parsed response body that marks a handled failure as expected.
- e0bd3f5: The coach month-summary read (`fetchCoachAthleteCalendarSummary`) no longer reports TrainHeroic's known HTTP 500 to the client's `onHttpError` hook. The read still throws `CoachMonthSummaryError` for that status, and other HTTP failures are still reported.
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
- 580f62d: When TrainHeroic's coach month summary (`athlete_training`) answers HTTP 500 for an athlete, the
  error now names the athlete and month and points to the date-range read
  (`athlete_saved_workouts`), which still answers for athletes whose month summary fails.
- fd07a53: Fix `session_save_as_template` and `coach session-save-template`, which failed with HTTP 500 for
  every caller. TrainHeroic's `saveWorkoutAsTemplate/{workoutId}` endpoint also needs a body whose
  `id` is the session's programWorkout id; the tool sent no body. The new SDK function
  `saveSessionAsTemplate(client, { workoutId, pwId, title })` sends `{ id: pwId, title }`, and the
  tool and CLI command now take `workoutId`, `pwId`, and `title` (`--workout`, `--pw`, `--title`).
  `workout_read` and `readSession` now return the session's `workoutId`, so a session found on a
  calendar date has both ids.
- Updated dependencies [fd07a53]
- Updated dependencies [da269f0]
  - @trainheroic-unofficial/dto@4.3.0

## 4.2.0

### Minor Changes

- 46d178c: Treat a TrainHeroic outage as an outage. `loginTrainHeroic` now throws `TrainHeroicUnavailableError`
  when the login endpoint answers 502, 503, 504, or a Cloudflare 520-530 status (such as 522, when
  Cloudflare cannot reach TrainHeroic's origin), instead of returning `null` as if the credentials
  were wrong. Tools relay "TrainHeroic is not responding right now, try again in a few minutes", and
  the hosted login form shows that message with a 503. The hosted Worker counts these statuses as
  the `trainheroic.upstream.unavailable` metric and no longer opens a Sentry issue for them.

### Patch Changes

- @trainheroic-unofficial/dto@4.2.0

## 4.1.1

### Patch Changes

- @trainheroic-unofficial/dto@4.1.1

## 4.1.0

### Patch Changes

- 4fb4bed: Update zod to 4.6.5, Hono to 4.13.13, and the Drizzle ORM 1.0 release candidate to its newest snapshot.
- dad246b: Run the test suites on vitest 5.0.3. The hosted Worker's tests move to `@cloudflare/vitest-plugin` 1.4.0, the first release with vitest 5 support, and wrangler moves to 4.149.0 to match the plugin. These are development dependencies, so published package contents are unchanged.
- Updated dependencies [4fb4bed]
- Updated dependencies [dad246b]
  - @trainheroic-unofficial/dto@4.1.0

## 4.0.0

### Major Changes

- c94a5f9: Require intended units for populated workout exercise slots. `buildSession` now requires an exercise index and checks current TrainHeroic units before creating or publishing a workout. The coach CLI and MCP builder use the same validation.

### Patch Changes

- Updated dependencies [c94a5f9]
  - @trainheroic-unofficial/dto@4.0.0

## 3.7.2

### Patch Changes

- @trainheroic-unofficial/dto@3.7.2

## 3.7.1

### Patch Changes

- 2dc17ec: Supply TrainHeroic's required `points_of_performance` field when creating custom exercises,
  validate exercise parameter-type codes, and preserve bounded, credential-scrubbed provider error
  diagnostics in telemetry and exercise write failures.
- 2a4a66f: Refresh runtime dependencies and workspace tooling across the published packages.
- Updated dependencies [2dc17ec]
- Updated dependencies [2a4a66f]
  - @trainheroic-unofficial/dto@3.7.1

## 3.7.0

### Minor Changes

- 8ea6507: Cap SDK request concurrency, add an injectable HTTP transport for hosted coordination, and split
  large workout-history and training-summary reads into smaller sequential requests. Reject request
  plans above 100 date windows or 100 total training-summary batches.

### Patch Changes

- @trainheroic-unofficial/dto@3.7.0

## 3.6.0

### Minor Changes

- 50744bc: Add bounded request summaries and redacted provider response diagnostics to final HTTP error
  callbacks so production failures can be diagnosed without capturing credentials or raw bodies.

### Patch Changes

- @trainheroic-unofficial/dto@3.6.0

## 3.5.2

### Patch Changes

- c218865: Fix `searchExerciseHistory` (and the `athlete_exercises` tool / `athlete exercises --q` command built on it) returning up to `limit` unrelated exercises for a query that matches nothing: rows are now filtered to titles carrying every query token before ranking, and a blank query returns no rows. Fix `coach athlete-lift-history --until` dropping a session whose completion date carries a time component, by sharing the `historyInRange` window helper between the SDK, the MCP tools, and the CLI.
- c36add1: Performance: set-logging writes (`athlete_log_set`, `log_athlete_set`, the prescribe tools, and the session-log tools) fan out their per-exercise and per-set PUTs with a small pool instead of one round trip at a time, with session failures reporting every confirmed partial write; `roster_activity` uses a true pool rather than batches that wait for their slowest member; main-lift discovery tallies performed exercises straight off the saved copies instead of building the full merged workout view for a year of sessions; the MCP result serializer serializes once for both text and structured content and stops walking an oversized list at the first element that no longer fits; the in-memory exercise library dedupes concurrent cold loads; shared collection operations use `es-toolkit`; invalid concurrency limits fail fast; the messaging warehouse syncs streams with a bounded pool; and the coach PR warehouse writes one multi-row insert per athlete.
- 38824dd: Athlete workout presenters: `presentLogTargets` now reports the coach's prescription from the template row instead of the saved copy's slots (which hold the logged values once sets are performed), and `presentAthleteWorkout` / the export honour targets held unperformed on the saved copy, so a `prescribeAthleteSet` override and a personal session's not-yet-logged sets appear as prescribed. `readSession` keeps `reps` and `load` slot-aligned (a reps-only or load-only set no longer shifts the other list) and zero-pads `date`. CLI integer arguments reject blanks and fractions, `--limit` must be positive, `athlete exercises --limit` applies to the full catalog, and the `roster-activity --metric` help text says the flag switches units. `parseWorkoutDate` rejects a blank part and an out-of-range month or day. The messaging warehouse stores a null comment image as NULL rather than the text "null"; `programming_stored` returns a superset block's sets in prescribed exercise order on every read; a `sync_state` upsert leaves a field the caller omits untouched; and the exercise library's `pruned` count is reported on the node:sqlite adapter too.
- Updated dependencies [38824dd]
  - @trainheroic-unofficial/dto@3.5.2

## 3.5.1

### Patch Changes

- d2692c8: Split exercise prescriptions above TrainHeroic's ten-set limit into consecutive blocks after explicit user confirmation, and reject mismatched per-set rep and weight arrays.
- Updated dependencies [d2692c8]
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

## 3.3.3

### Patch Changes

- @trainheroic-unofficial/dto@3.3.3

## 3.3.2

### Patch Changes

- @trainheroic-unofficial/dto@3.3.2

## 3.3.1

### Patch Changes

- @trainheroic-unofficial/dto@3.3.1

## 3.3.0

### Patch Changes

- Updated dependencies [48fe6bc]
  - @trainheroic-unofficial/dto@3.3.0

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

## 3.1.1

### Patch Changes

- 0d0a9e9: Resolve standalone container ids to their underlying TrainHeroic program ids instead of reporting an authentication error, and add typed SDK, MCP, and CLI support for creating standalone calendars and fixed programs.
- Updated dependencies [0d0a9e9]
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

## 3.0.1

### Patch Changes

- 100bc29: Reduce repeated exercise, roster, workout, and messaging requests. Message reads now accept an
  incremental comment cursor, and large workout builds bound their concurrent upstream writes.
  - @trainheroic-unofficial/dto@3.0.1

## 3.0.0

### Major Changes

- 5e3cf8e: Batch exercise-default lookups while building workouts so hosted sessions no longer issue one
  database query per exercise for unit advisories.

  BREAKING: `ExerciseIndex` implementations must replace `defaults(id)` with the required
  `defaultsMany(ids)` bulk lookup.

### Patch Changes

- @trainheroic-unofficial/dto@3.0.0

## 2.1.2

### Patch Changes

- c8914cf: Fix session copy requests by sending the explicit null timeline destination required by the
  TrainHeroic API, and document the complete date-copy payload.
  - @trainheroic-unofficial/dto@2.1.2

## 2.1.1

### Patch Changes

- 448d5de: Add a sanitized HTTP-error callback to the TrainHeroic client and login helper so hosts can report final upstream 4xx/5xx responses without exposing paths, credentials, bodies, query strings, or session tokens.
  - @trainheroic-unofficial/dto@2.1.1

## 2.1.0

### Minor Changes

- 28bb2fe: Allow team_update to reassign a team's calendar via groupProgram, and workout_build athleteId to write on a roster athlete's coach calendar (GET /v5/calendars/athletes/{id}).

### Patch Changes

- @trainheroic-unofficial/dto@2.1.0

## 2.0.2

### Patch Changes

- d76fe73: Support text-only Circuit / Conditioning blocks in workout_build, clarify personal_cal coach-write errors, and add a live-api-probe skill.
- Updated dependencies [d76fe73]
  - @trainheroic-unofficial/dto@2.0.2

## 2.0.1

### Patch Changes

- @trainheroic-unofficial/dto@2.0.1

## 2.0.0

### Major Changes

- 627318f: Migrate MCP servers to SDK v2 (`@modelcontextprotocol/server@2.0.0`).

  Hosted worker replaces deprecated `McpAgent` Durable Objects with stateless `createMcpHandler` factories. `confirmGate` uses multi-round-trip `input_required` (with `confirm:true` fallback). OAuth enables Client ID Metadata Documents, backed by the `global_fetch_strictly_public` compatibility flag; protected-resource metadata stays request-derived so all three mount paths and every origin advertise a correct RFC 9728 identifier. DCR `/register` remains for the deprecation window. Local stdio servers use `serveStdio`. See ADR 0001 and #73.

  `TrainHeroicClient` gains an `onSession` callback so a caller can hold the session token across short-lived clients; the hosted worker uses it to avoid re-authenticating on every stateless MCP request.

  **Breaking (CLI):** removes the `trainheroic request <METHOD> <path>` raw-request command. Every endpoint is reached through a typed command, matching the MCP surface, which never had a raw tool.

### Patch Changes

- @trainheroic-unofficial/dto@2.0.0

## 1.7.4

### Patch Changes

- @trainheroic-unofficial/dto@1.7.4

## 1.7.3

### Patch Changes

- 066de31: Keep partial exercise logs partial in supersets and circuits. `athlete_log_set` and
  `log_athlete_set` now leave the exercise and parent block incomplete until every prescribed slot
  has performed reps, preventing TrainHeroic from marking omitted slots or untouched sibling
  exercises as performed.

  Duplicate exercise entries are now rejected before any result writes, avoiding ambiguous
  order-dependent replacements within one call.

- Updated dependencies [066de31]
  - @trainheroic-unofficial/dto@1.7.3

## 1.7.2

### Patch Changes

- 7025fbe: Fix set-completion checkmark appearing when a set has a weight but no reps.
  `athlete_log_set` now marks a slot performed (`param_N_made`) only when reps
  (`param1`) are entered; a weight-only entry (`param2` with no `param1`) is
  written as a target and stays un-made, so the app shows no green checkmark and
  the exercise `completed` flag stays off. This keeps the per-row completion state
  in agreement with the block-level `setCompleted` (which already required reps).
  - @trainheroic-unofficial/dto@1.7.2

## 1.7.1

### Patch Changes

- @trainheroic-unofficial/dto@1.7.1

## 1.7.0

### Minor Changes

- b0240c3: Add athlete workout-history export. An athlete can download a full training history as CSV, JSON, or plain text, with reps and weight broken out per set.

  The SDK gains `presentAthleteWorkoutsExport` (a structured projection of a session), `serializeWorkoutHistory` (CSV/JSON/text serialization that neutralizes spreadsheet formula injection), and `fetchAthleteWorkoutsChunked` with `mergeWorkoutsById`, which window a long date range so the `programworkout/range` endpoint stops timing out on a multi-year span. The `dto` package adds the `WorkoutHistoryExport` shape. The CLI adds `athlete workouts --format json|csv|text`.

  The readable and structured athlete-workout presenters now derive from one merge, so the two views always agree on what a session contains.

### Patch Changes

- Updated dependencies [b0240c3]
  - @trainheroic-unofficial/dto@1.7.0

## 1.6.1

### Patch Changes

- @trainheroic-unofficial/dto@1.6.1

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

## 1.5.0

### Patch Changes

- dffd968: fix(log-set): place partial logs in the right slots and stop completing supersets early

  Two fixes to the set-logging write (`athlete_log_set`, the coach `log_athlete_set`, and `coach`/`athlete log-set`), both reported from real usage.

  A logged set now carries an optional 1-based `slot` so a caller can place a result at a specific prescribed position — e.g. logging three top singles into positions 4–6 of an `8,5,3,1,1,1` "find a 1RM" ramp instead of into the 8/5/3 ramp positions. Omitting `slot` fills positions sequentially as before. A partial log records only the positions it sends, keeps any positions logged in an earlier call, and leaves the rest unlogged — so completing the set no longer marks untouched prescribed sets as performed. (Coach `prescribe_athlete_set` keeps its full-replacement contract and is unaffected.)

  Verified end-to-end against the live API with the test athlete: slot-targeted singles land in positions 4–6, the un-logged warm-up positions stay unmarked through set completion, and logging one exercise of a superset leaves its siblings untouched.

  In a superset/circuit, the block is marked complete only once every exercise in it has logged results (written in the call, or already logged). Logging one exercise no longer flips its siblings to "done" with empty fields — the cause of the app's "NAN LB" session total. A log that carries no values for any exercise also no longer completes the set. The log response now reports `setCompleted` so a caller can tell whether the block was closed or left open for the remaining exercises.

- Updated dependencies [dffd968]
  - @trainheroic-unofficial/dto@1.5.0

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

- b776fe2: feat(js): allow overriding the API hosts via env vars

  The SDK client now reads optional `TH_COACH_BASE`, `TH_APIS_BASE`, and `TH_AUTH_URL` environment
  variables to override the hardcoded TrainHeroic hosts. With none set, behavior is unchanged (the
  real `api`/`apis.trainheroic.com` hosts). The override is read per request through
  `globalThis.process?.env`, so the runtime-agnostic entry stays free of `node:*` and unchanged on
  workerd.

  This is the seam the new in-code MCP eval harness (`packages/eval`) uses to point a spawned MCP
  server at a local fixture-backed fake backend, letting evals simulate large orgs (hundreds of
  athletes, dozens of teams) instead of the sparse real test accounts.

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

## 1.1.1

### Patch Changes

- bb0b826: docs: revise all package READMEs for a direct prose style (remove em dashes and rhetorical framing)
- Updated dependencies [bb0b826]
  - @trainheroic-unofficial/dto@1.1.1

## 1.1.0

### Patch Changes

- @trainheroic-unofficial/dto@1.1.0

## 1.0.0

### Patch Changes

- @trainheroic-unofficial/dto@1.0.0

## 0.6.5

### Patch Changes

- d0770f1: fix(cli,js): eval-driven usability fixes for the coach/athlete write surface. `log-set`'s "set not found on this date" error now lists the `savedWorkoutSetId`s and exercise ids actually present on that date (the dominant Haiku confusion — agents could not tell which raw id maps to `--set`), and a coach write that 401s now names the demo/seeded read-only cause. New `--log-ids` projection on `coach athlete-workouts` / `athlete workouts` (`presentLogTargets` in `js`) prints just the `savedWorkoutSetId` + `savedWorkoutSetExerciseId` log-set needs, instead of grepping the full `--raw` payload. `coach athlete-workouts` gains `--logged-only`/`--summary` (parity with `athlete workouts`); `analytics-query` with no `--metric` prints a metric catalog (scope + required params) via `analyticsMetricCatalog`, and HELP signposts that team training volume lives in `roster-activity --metric`. Empty `athlete-training`/`athlete-lift-history` results carry an explanatory note, and the help text frames the three athlete-data reads as distinct lenses. Drove mean Haiku confusion from 2.45 to ~1.7 (see `docs/cli-evals/2026-06-21.md`).
  </content>
  - @trainheroic-unofficial/dto@0.6.5

## 0.6.4

### Patch Changes

- @trainheroic-unofficial/dto@0.6.4

## 0.6.3

### Patch Changes

- @trainheroic-unofficial/dto@0.6.3

## 0.6.2

### Patch Changes

- @trainheroic-unofficial/dto@0.6.2

## 0.6.1

### Patch Changes

- @trainheroic-unofficial/dto@0.6.1

## 0.6.0

### Patch Changes

- @trainheroic-unofficial/dto@0.6.0

## 0.5.0

### Patch Changes

- @trainheroic-unofficial/dto@0.5.0

## 0.4.2

### Patch Changes

- @trainheroic-unofficial/dto@0.4.2

## 0.4.1

### Patch Changes

- Add `createPersonalWorkout` and `addExercisesToWorkout` SDK functions plus `athlete_session_create` and `athlete_session_add_exercises` MCP tools.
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
  - @trainheroic-unofficial/dto@0.4.0

## 0.3.0

### Patch Changes

- @trainheroic-unofficial/dto@0.3.0
