# @trainheroic-unofficial/eval

## 4.3.6

### Patch Changes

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

- Updated dependencies [950f881]
- Updated dependencies [def471c]
  - @trainheroic-unofficial/js@4.3.3
  - @trainheroic-unofficial/dto@4.3.3

## 4.3.2

### Patch Changes

- Updated dependencies [dcb63fe]
- Updated dependencies [a6e7ff4]
- Updated dependencies [716af9b]
  - @trainheroic-unofficial/js@4.3.2
  - @trainheroic-unofficial/dto@4.3.2

## 4.3.1

### Patch Changes

- Updated dependencies [afb1619]
- Updated dependencies [ff722f5]
- Updated dependencies [e0bd3f5]
  - @trainheroic-unofficial/js@4.3.1
  - @trainheroic-unofficial/dto@4.3.1

## 4.3.0

### Patch Changes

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

- Updated dependencies [4fb4bed]
- Updated dependencies [dad246b]
  - @trainheroic-unofficial/dto@4.1.0
  - @trainheroic-unofficial/js@4.1.0

## 4.0.0

### Patch Changes

- Updated dependencies [c94a5f9]
  - @trainheroic-unofficial/dto@4.0.0
  - @trainheroic-unofficial/js@4.0.0

## 3.7.2

### Patch Changes

- @trainheroic-unofficial/dto@3.7.2
  - @trainheroic-unofficial/js@3.7.2

## 3.7.1

### Patch Changes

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

- Updated dependencies [c218865]
- Updated dependencies [c36add1]
- Updated dependencies [38824dd]
  - @trainheroic-unofficial/js@3.5.2
  - @trainheroic-unofficial/dto@3.5.2

## 3.5.1

### Patch Changes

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

- @trainheroic-unofficial/dto@3.3.3
  - @trainheroic-unofficial/js@3.3.3

## 3.3.2

### Patch Changes

- @trainheroic-unofficial/dto@3.3.2
  - @trainheroic-unofficial/js@3.3.2

## 3.3.1

### Patch Changes

- @trainheroic-unofficial/dto@3.3.1
  - @trainheroic-unofficial/js@3.3.1

## 3.3.0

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

- Updated dependencies [6c2400e]
- Updated dependencies [c6b63fe]
  - @trainheroic-unofficial/dto@3.2.0
  - @trainheroic-unofficial/js@3.2.0

## 3.1.1

### Patch Changes

- Updated dependencies [0d0a9e9]
  - @trainheroic-unofficial/js@3.1.1
  - @trainheroic-unofficial/dto@3.1.1

## 3.1.0

### Patch Changes

- Updated dependencies [77fd0ec]
  - @trainheroic-unofficial/dto@3.1.0
  - @trainheroic-unofficial/js@3.1.0

## 3.0.1

### Patch Changes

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

### Patch Changes

- Updated dependencies [28bb2fe]
  - @trainheroic-unofficial/js@2.1.0
  - @trainheroic-unofficial/dto@2.1.0

## 2.0.2

### Patch Changes

- Updated dependencies [d76fe73]
  - @trainheroic-unofficial/dto@2.0.2
  - @trainheroic-unofficial/js@2.0.2

## 2.0.1

### Patch Changes

- bb488b9: Bump hono to 4.13.0 (cloudflare, eval) and @hono/node-server to 2.1.0 (eval).
  - @trainheroic-unofficial/dto@2.0.1
  - @trainheroic-unofficial/js@2.0.1

## 2.0.0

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

- @trainheroic-unofficial/dto@1.7.1
- @trainheroic-unofficial/js@1.7.1

## 1.7.0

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

- Updated dependencies [dffd968]
  - @trainheroic-unofficial/dto@1.5.0
  - @trainheroic-unofficial/js@1.5.0

## 1.4.0

### Patch Changes

- Updated dependencies [b776fe2]
- Updated dependencies [b776fe2]
- Updated dependencies [b776fe2]
  - @trainheroic-unofficial/js@1.4.0
  - @trainheroic-unofficial/dto@1.4.0
