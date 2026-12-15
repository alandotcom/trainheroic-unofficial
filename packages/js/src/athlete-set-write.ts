// The athlete set-logging write path, split out of athlete.ts (which keeps the reads and
// presenters). Records entered set results against a saved workout set (log / prescribe), swaps a
// prescribed exercise, creates personal sessions, and logs a whole session by exercise. Session
// notes live in athlete-workout-note.ts; per-exercise notes live in athlete-exercise-note.ts. It
// reaches the same TrainHeroic hosts as the reads; the day's range is fetched via athlete.ts's
// read helpers to resolve the ids each write needs.
// Runtime-agnostic: no `node:*`, so this runs on workerd.

import {
  coerceInt,
  createLimiter,
  exerciseTitle,
  isPersonalSession,
  isRecord,
  mapPool,
  savedWorkoutOf,
  str,
} from "./exercise-util";
import {
  buildExerciseSetPayload,
  exerciseIsFullyLogged,
  type SetWriteMode,
} from "./exercise-set-payload";
import { fetchAthleteWorkouts, programWorkoutOnDate } from "./athlete";
import { fetchCoachAthleteWorkouts } from "./coach-athlete-calendar";
import { trainHeroicApiErrorMessage } from "./http-error";
import type { Limiter } from "./exercise-util";
import type { TrainHeroicClient } from "./client";
import type { ProgramWorkout } from "@trainheroic-unofficial/dto";

// Bound the fan-out of independent set writes: enough to collapse a circuit into one wait,
// small enough to stay polite to the upstream host.
const WRITE_CONCURRENCY = 4;

/**
 * One set of entered values for a single exercise within a saved workout set.
 * `param1` and `param2` correspond to the exercise's first and second parameter types
 * (e.g. reps and weight). Optional `slot` is the 1-based prescribed position this set fills;
 * omit it and the sets fill positions sequentially from the first. At most 10 sets are supported.
 */
export type SetResult = {
  savedWorkoutSetExerciseId: number;
  sets: Array<{ param1?: number | string; param2?: number | string; slot?: number }>;
};

/**
 * Which write a set-write is: `"log"` records a performed result (and marks the set done),
 * `"prescribe"` sets prescribed targets without marking it done. Threaded through
 * {@link buildExerciseSetPayload} and the set-write helper so the two contracts share one path.
 */
export { buildExerciseSetPayload } from "./exercise-set-payload";
export type { ExerciseSetInput, ExerciseSetPayload, SetWriteMode } from "./exercise-set-payload";

/**
 * Coerce the loosely-typed `results` from a validated log/prescribe args object into the SDK's
 * {@link SetResult}[]. The dto schemas validate ids as a number or a numeric string and leave
 * empty param slots optional; this narrows the id to a number and copies only the present per-set
 * values (so the per-set type stays free of `undefined` under exactOptionalPropertyTypes). Shared
 * by the MCP tools and the CLI so the mapping lives in one place rather than once per surface.
 */
export function toSetResults(
  results: ReadonlyArray<{
    savedWorkoutSetExerciseId: number | string;
    sets: ReadonlyArray<{
      param1?: number | string | undefined;
      param2?: number | string | undefined;
      slot?: number | undefined;
    }>;
  }>,
): SetResult[] {
  return results.map((r) => {
    const id = coerceInt(r.savedWorkoutSetExerciseId);
    if (id === null) {
      throw new Error(`Invalid savedWorkoutSetExerciseId: ${String(r.savedWorkoutSetExerciseId)}`);
    }
    return {
      savedWorkoutSetExerciseId: id,
      sets: r.sets.map((s) => {
        const set: { param1?: number | string; param2?: number | string; slot?: number } = {};
        if (s.param1 !== undefined) set.param1 = s.param1;
        if (s.param2 !== undefined) set.param2 = s.param2;
        if (s.slot !== undefined) set.slot = s.slot;
        return set;
      }),
    };
  });
}

/**
 * Whether every exercise in a saved workout set is fully logged — either completed by its projected
 * payload in this call (`projectedCompletion`) or already carrying made flags for every active slot.
 * This gates the set-completion PUT so a partial exercise cannot close a superset/circuit and cause
 * TrainHeroic to backfill its omitted slots or untouched siblings.
 */
function isSetFullyLogged(
  exercises: readonly Record<string, unknown>[],
  projectedCompletion: ReadonlyMap<number, boolean>,
): boolean {
  return exercises.every((ex) => {
    const id = coerceInt(ex.id);
    if (id !== null && projectedCompletion.has(id)) {
      return projectedCompletion.get(id) === true;
    }
    return exerciseIsFullyLogged(ex);
  });
}

function assertUniqueExerciseResults(results: readonly SetResult[]): void {
  const seen = new Set<number>();
  for (const result of results) {
    if (seen.has(result.savedWorkoutSetExerciseId)) {
      throw new Error(
        `savedWorkoutSetExerciseId ${result.savedWorkoutSetExerciseId} appears more than once; ` +
          `combine its sets into one result.`,
      );
    }
    seen.add(result.savedWorkoutSetExerciseId);
  }
}

/**
 * Locate the target saved workout set across all program workouts on the given day.
 * Returns the `savedWorkoutId`, the matching set's `workoutSetExercises` array so callers
 * can look up `workout_set_exercise_id` by `savedWorkoutSetExerciseId`, and the raw set
 * record so callers can build the set-completion PUT body via `buildSetCompletePayload`.
 */
export function findSavedWorkoutSet(
  workouts: readonly ProgramWorkout[],
  savedWorkoutSetId: number,
): {
  savedWorkoutId: number;
  exercises: Record<string, unknown>[];
  rawSet: Record<string, unknown>;
} {
  // Collected as we scan, so a miss can show the caller the ids that ARE on this date — the
  // single biggest log-set confusion is picking the wrong id field for --set.
  const available: string[] = [];
  for (const pw of workouts) {
    const sw = savedWorkoutOf(pw);
    if (!sw) continue;
    const sets = Array.isArray(sw.workoutSets) ? sw.workoutSets : [];
    for (const s of sets) {
      if (!isRecord(s)) continue;
      const exercises = Array.isArray(s.workoutSetExercises)
        ? (s.workoutSetExercises as unknown[]).filter(isRecord)
        : [];
      if (coerceInt(s.id) === savedWorkoutSetId) {
        const savedWorkoutId = coerceInt(sw.id);
        if (!savedWorkoutId) continue;
        return { savedWorkoutId, exercises, rawSet: s };
      }
      const setId = coerceInt(s.id);
      if (setId !== null) {
        const exLabels = exercises
          .map((ex) => {
            const exId = coerceInt(ex.id);
            return exId === null ? null : `${exId} (${exerciseTitle(ex, "exercise")})`;
          })
          .filter((x): x is string => x !== null);
        available.push(`set ${setId} → exercise ids: ${exLabels.join(", ") || "none"}`);
      }
    }
  }
  const hint =
    available.length > 0
      ? ` Saved workout sets present on this date: ${available.join("; ")}. ` +
        `Pass a "set N" id to --set (the savedWorkoutSetId), and the matching "exercise id" as ` +
        `savedWorkoutSetExerciseId in the results.`
      : ` No saved workout is scheduled on this date — log against a date that has a workout (find ` +
        `it via athlete-workouts / coach athlete-workouts).`;
  throw new Error(`Saved workout set ${savedWorkoutSetId} not found on this date.${hint}`);
}

/**
 * Build the body for `PUT /1.0/athlete/savedworkoutset/{id}` that marks the set completed.
 *
 * The API requires the **app's camelCase in-memory model**, not the snake_case shape the
 * GET endpoints return. Key field mappings from the raw set record:
 *   saved_workout_id   → sessionId
 *   workout_set_id     → workoutSetId
 *   is_super_set (0/1) → isSuperSet (boolean)
 *   plain_text (0/1)   → isPlainText (boolean)
 *   unit ("lb"/"kg")   → isMetric (boolean)
 *   workoutSetExercises[].id → exercises (array of IDs)
 *
 * `exerciseIds` must be the savedWorkoutSetExercise IDs (not workout_set_exercise_ids).
 *
 * Exported for unit testing — callers should use `logAthleteSet` instead.
 */
export function buildSetCompletePayload(
  rawSet: Record<string, unknown>,
  exerciseIds: readonly number[],
  complete: boolean,
): Record<string, unknown> {
  const id = coerceInt(rawSet.id);
  const sessionId = coerceInt(rawSet.saved_workout_id);
  const workoutSetId = coerceInt(rawSet.workout_set_id);
  if (!id || !sessionId || !workoutSetId) {
    throw new Error("Raw set is missing required id / saved_workout_id / workout_set_id.");
  }
  const unit = typeof rawSet.unit === "string" ? rawSet.unit : "";
  return {
    id,
    sessionId,
    workoutSetId,
    completed: complete ? "1" : "0",
    rx: coerceInt(rawSet.rx) ?? 0,
    version: coerceInt(rawSet.version) ?? 0,
    isMetric: unit.toLowerCase() === "kg",
    isSuperSet: rawSet.is_super_set === 1 || rawSet.is_super_set === true,
    isPlainText: rawSet.plain_text === 1 || rawSet.plain_text === true,
    title: typeof rawSet.title === "string" ? rawSet.title : "",
    instruction: typeof rawSet.instruction === "string" ? rawSet.instruction : "",
    notes: rawSet.notes ?? null,
    exercises: [...exerciseIds],
  };
}

/**
 * Record entered set results for one saved workout set.
 *
 * **Two-step write (both required for data to persist):**
 * 1. For each exercise in `results`:
 *    `PUT /1.0/athlete/savedworkoutsetexercise/{savedWorkoutSetExerciseId}` with the
 *    per-slot `param_N_data_M` values. This is the only path that actually stores reps
 *    and weight — the `savedworkoutset` PUT accepts the same fields but silently discards
 *    them.
 * 2. `PUT /1.0/athlete/savedworkoutset/{savedWorkoutSetId}` with `completed:"1"` to
 *    mark the block done and make the entry visible as a logged set in history.
 *
 * The date is used to locate the saved workout (via the range endpoint) so we can resolve
 * `saved_workout_id` and `workout_set_exercise_id` for each exercise. Both are required
 * by the respective PUT bodies.
 */
export async function logAthleteSet(
  client: TrainHeroicClient,
  args: { date: string; savedWorkoutSetId: number; results: readonly SetResult[] },
): Promise<{ savedWorkoutSetId: number; exercisesLogged: number; setCompleted: boolean }> {
  // Step 0: fetch the range to locate the set and its exercises.
  const workouts = await fetchAthleteWorkouts(client, args.date, args.date);
  const r = await writeSetResults(
    client,
    { role: "athlete" },
    workouts,
    args.savedWorkoutSetId,
    args.results,
    "log",
  );
  return {
    savedWorkoutSetId: r.savedWorkoutSetId,
    exercisesLogged: r.exercisesWritten,
    setCompleted: r.setCompleted,
  };
}

/**
 * Set the logged-in athlete's prescribed reps/weight for one saved workout set WITHOUT marking it
 * performed. This is the athlete-side equivalent of editing target values in the app: it writes
 * `param_N_data_M` with every made/completed flag cleared and skips the set-completion PUT.
 *
 * The write replaces the selected exercise's whole prescription, so callers must pass every set
 * they want to keep. An omitted param is cleared rather than preserved.
 */
export async function prescribeAthleteSet(
  client: TrainHeroicClient,
  args: { date: string; savedWorkoutSetId: number; results: readonly SetResult[] },
): Promise<{ savedWorkoutSetId: number; exercisesPrescribed: number }> {
  const workouts = await fetchAthleteWorkouts(client, args.date, args.date);
  const r = await writeSetResults(
    client,
    { role: "athlete" },
    workouts,
    args.savedWorkoutSetId,
    args.results,
    "prescribe",
  );
  return { savedWorkoutSetId: r.savedWorkoutSetId, exercisesPrescribed: r.exercisesWritten };
}

/**
 * Coach "Log for Athlete": record set results for a roster athlete on their behalf, via the
 * coach surface — `PUT /1.0/coach/savedworkoutsetexercise/{id}/{athleteId}` (the data write)
 * then `PUT /1.0/coach/savedworkoutset/{id}/{athleteId}` (mark complete). Same two-step
 * contract as {@link logAthleteSet}; the bodies are identical except each is stamped with
 * `athleteId`. The day is located through the coach range endpoint for that athlete.
 *
 * NOTE: TrainHeroic's seeded *demo* athletes are read-only for results and return 401 on the
 * data-write step; real (invited) athletes accept it.
 */
export async function logForAthlete(
  client: TrainHeroicClient,
  args: {
    athleteId: number;
    date: string;
    savedWorkoutSetId: number;
    results: readonly SetResult[];
  },
): Promise<{ savedWorkoutSetId: number; exercisesLogged: number; setCompleted: boolean }> {
  const workouts = await fetchCoachAthleteWorkouts(client, args.athleteId, args.date, args.date);
  const r = await writeSetResults(
    client,
    { role: "coach", athleteId: args.athleteId },
    workouts,
    args.savedWorkoutSetId,
    args.results,
    "log",
  );
  return {
    savedWorkoutSetId: r.savedWorkoutSetId,
    exercisesLogged: r.exercisesWritten,
    setCompleted: r.setCompleted,
  };
}

/**
 * Coach prescription override: set the prescribed reps/weight for one of a roster athlete's saved
 * workout sets WITHOUT marking it performed — the API equivalent of the app's editing an athlete's
 * prescribed values. Writes each exercise's per-set targets via
 * `PUT /1.0/coach/savedworkoutsetexercise/{id}/{athleteId}` with `param_N_made = 0` /
 * `completed = 0`, and (unlike {@link logForAthlete}) skips the set-completion step, so the set
 * stays open for the athlete to log against.
 *
 * Overrides only this athlete's copy of the set; the team/program prescription is untouched, so
 * other athletes on the same program keep the original targets. The write REPLACES the slot's
 * prescribed values, so pass the full per-set prescription you want — `param1` is reps, `param2`
 * is weight, and an omitted param is written empty (clearing it), not left as-is.
 *
 * NOTE: TrainHeroic's seeded *demo* athletes are read-only and return 401/403; real (invited)
 * athletes accept it.
 */
export async function prescribeForAthlete(
  client: TrainHeroicClient,
  args: {
    athleteId: number;
    date: string;
    savedWorkoutSetId: number;
    results: readonly SetResult[];
  },
): Promise<{ savedWorkoutSetId: number; exercisesPrescribed: number }> {
  const workouts = await fetchCoachAthleteWorkouts(client, args.athleteId, args.date, args.date);
  const r = await writeSetResults(
    client,
    { role: "coach", athleteId: args.athleteId },
    workouts,
    args.savedWorkoutSetId,
    args.results,
    "prescribe",
  );
  return { savedWorkoutSetId: r.savedWorkoutSetId, exercisesPrescribed: r.exercisesWritten };
}

/** Outcome of a per-athlete exercise swap: the slot that changed and what it changed to/from. */
export type SwapExerciseResult = {
  savedWorkoutSetExerciseId: number;
  /** The athlete who owns the slot (`user_id` off the updated row), when the API returns it. */
  athleteId: number | null;
  /** The exercise now scheduled in the slot. */
  newExerciseId: number;
  newExerciseTitle: string | null;
  /** The team/program's original prescription, left untouched (`workout_set_exercise.exercise_id`). */
  originalTeamExerciseId: number | null;
};

/**
 * Swap the exercise prescribed in one of an athlete's saved-workout slots for a different
 * exercise — the API equivalent of the app's per-athlete "swap exercise":
 * `PUT /v5/savedWorkoutSetExercises/{savedWorkoutSetExerciseId}?exerciseId={exerciseId}` with an
 * empty body. The new exercise rides in the query string, not the body.
 *
 * This overrides only this athlete's copy of the slot; the underlying team/program prescription
 * (`workout_set_exercise.exercise_id`) is untouched, so other athletes on the same program keep
 * the original exercise. A coach's session token may write another user's row because the row
 * already carries its owner's `user_id`.
 *
 * `savedWorkoutSetExerciseId` is the same id {@link logForAthlete}/{@link logAthleteSet} use,
 * read off the athlete's saved workouts (the raw view). `exerciseId` is any exercise id the org
 * can use (resolve one via the exercise index).
 *
 * NOTE: as with logging, TrainHeroic's seeded *demo* athletes are read-only and return 401/403;
 * real (invited) athletes accept the swap.
 */
export async function swapAthleteExercise(
  client: TrainHeroicClient,
  args: { savedWorkoutSetExerciseId: number; exerciseId: number },
): Promise<SwapExerciseResult> {
  const res = await client.request<unknown>(
    "PUT",
    `/v5/savedWorkoutSetExercises/${args.savedWorkoutSetExerciseId}?exerciseId=${args.exerciseId}`,
  );
  if (!res.ok) {
    const readOnly =
      res.status === 401 || res.status === 403
        ? ` Athlete may be read-only for changes — TrainHeroic's seeded demo/sample athletes ` +
          `return ${res.status} here; swaps only persist for real (invited) athletes.`
        : "";
    throw new Error(
      `Swap failed (HTTP ${res.status}) for savedWorkoutSetExercise ${args.savedWorkoutSetExerciseId}.${readOnly}`,
    );
  }
  const row = isRecord(res.data) ? res.data : {};
  const template = isRecord(row.workout_set_exercise) ? row.workout_set_exercise : {};
  const exercise = isRecord(row.exercise) ? row.exercise : {};
  return {
    savedWorkoutSetExerciseId: args.savedWorkoutSetExerciseId,
    athleteId: coerceInt(row.user_id),
    // A 2xx always echoes the swapped row; fall back to the requested id only for resilience to
    // a malformed success, not because the field is genuinely optional.
    newExerciseId: coerceInt(row.exercise_id) ?? args.exerciseId,
    newExerciseTitle: str(exercise.title),
    originalTeamExerciseId: coerceInt(template.exercise_id),
  };
}

/** Which API surface a set-log write targets: the athlete's own, or a coach acting on a roster athlete. */
type LogTarget = { role: "athlete" } | { role: "coach"; athleteId: number };

type PreparedSetWrite = {
  savedWorkoutSetId: number;
  exercises: Record<string, unknown>[];
  rawSet: Record<string, unknown>;
  suffix: string;
  extra: Record<string, number>;
  writes: Array<{ id: number; body: Record<string, unknown> }>;
};

function prepareSetWrite(
  target: LogTarget,
  workouts: readonly ProgramWorkout[],
  savedWorkoutSetId: number,
  results: readonly SetResult[],
  mode: SetWriteMode,
): PreparedSetWrite {
  const { exercises, rawSet } = findSavedWorkoutSet(workouts, savedWorkoutSetId);
  assertUniqueExerciseResults(results);
  const suffix = target.role === "coach" ? `/${target.athleteId}` : "";
  const extra = target.role === "coach" ? { athleteId: target.athleteId } : {};
  const writes = results.map((result) => {
    const ex = exercises.find(
      (candidate) => coerceInt(candidate.id) === result.savedWorkoutSetExerciseId,
    );
    if (!ex) {
      const valid = exercises
        .map((candidate) => {
          const id = coerceInt(candidate.id);
          return id === null ? null : `${id} (${exerciseTitle(candidate, "exercise")})`;
        })
        .filter((label): label is string => label !== null);
      throw new Error(
        `savedWorkoutSetExerciseId ${result.savedWorkoutSetExerciseId} not found in saved workout set ` +
          `${savedWorkoutSetId}. Exercises in this set: ${valid.join(", ") || "none"}.`,
      );
    }
    const workoutSetExerciseId = coerceInt(ex.workout_set_exercise_id);
    if (!workoutSetExerciseId) {
      throw new Error(
        `savedWorkoutSetExercise ${result.savedWorkoutSetExerciseId} is missing its ` +
          `workout_set_exercise_id (the prescription-template pointer the write needs). This is the ` +
          `savedWorkoutSetExerciseId, not an exercise_id — re-read the ids from athlete_saved_workouts.`,
      );
    }
    return {
      id: result.savedWorkoutSetExerciseId,
      body: {
        ...buildExerciseSetPayload(
          result.savedWorkoutSetExerciseId,
          savedWorkoutSetId,
          workoutSetExerciseId,
          result.sets,
          mode,
          ex,
        ),
        ...extra,
      },
    };
  });
  return { savedWorkoutSetId, exercises, rawSet, suffix, extra, writes };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Shared set-write behind {@link logAthleteSet}, {@link prescribeAthleteSet},
 * {@link logForAthlete}, and {@link prescribeForAthlete}. `target` selects the surface: `athlete`
 * writes `/1.0/athlete/...`; `coach` writes `/1.0/coach/...{athleteId}` and stamps `athleteId` into
 * each body.
 *
 * Step 1 PUTs each exercise's per-set values to its own endpoint (the only path that actually
 * stores reps and weight). `mode` decides what those values mean: `"log"` records them as a
 * performed result and runs Step 2, which marks the set completed (that body needs the app's
 * camelCase in-memory shape and the full list of savedWorkoutSetExercise IDs in the set, not only
 * the written ones); `"prescribe"` writes them as a prescription and skips Step 2, leaving the set
 * open.
 */
async function executeSetWrite(
  client: TrainHeroicClient,
  target: LogTarget,
  prepared: PreparedSetWrite,
  mode: SetWriteMode,
  limit: Limiter,
  sessionProgress?: Map<number, number[]>,
): Promise<{ savedWorkoutSetId: number; exercisesWritten: number; setCompleted: boolean }> {
  const { savedWorkoutSetId, exercises, rawSet, suffix, extra, writes } = prepared;
  const put = (
    path: string,
    body: Record<string, unknown>,
    failureMessage: (status: number) => string,
    finalizer = false,
  ): Promise<void> => {
    const request = async (): Promise<void> => {
      try {
        const res = await client.request("PUT", path, { body });
        if (!res.ok) throw new Error(failureMessage(res.status));
      } catch (error) {
        limit.cancel(error);
        throw error;
      }
    };
    return finalizer ? limit.runFinalizer(request) : limit.run(request);
  };

  // Then PUT each exercise's data to its own endpoint. The ids are unique (asserted above) and
  // each PUT touches its own row, so the writes fan out with a small pool instead of one round
  // trip per exercise in sequence: a five-exercise circuit is one wait, not five.
  // The first failure cancels the shared limiter, so writes queued behind it (from this set or,
  // in a session write, from sibling sets) are skipped; writes already on the wire complete. The
  // status check and the cancel run inside the limited task, before its slot is released, so no
  // queued write can start in the gap between the response landing and the failure being seen.
  const confirmed: number[] = [];
  try {
    await mapPool(writes, WRITE_CONCURRENCY, async ({ id, body }) => {
      await put(`/1.0/${target.role}/savedworkoutsetexercise/${id}${suffix}`, body, (status) => {
        const readOnly =
          target.role === "coach" && (status === 401 || status === 403)
            ? ` Athlete ${target.athleteId} appears to be read-only for changes — TrainHeroic's ` +
              `seeded demo/sample athletes return ${status} here; writes only persist for ` +
              `real (invited) athletes.`
            : "";
        return `Failed to write exercise ${id} (HTTP ${status}).${readOnly}`;
      });
      confirmed.push(id);
      if (sessionProgress) {
        const sessionConfirmed = sessionProgress.get(savedWorkoutSetId) ?? [];
        sessionConfirmed.push(id);
        sessionProgress.set(savedWorkoutSetId, sessionConfirmed);
      }
    });
  } catch (error) {
    // A session reports shared progress after every started set settles, so a cancelled sibling
    // cannot win the error race and hide successful writes from this set.
    if (sessionProgress || confirmed.length === 0) throw error;
    confirmed.sort((a, b) => a - b);
    throw new Error(
      `${errorMessage(error)} Confirmed exercise writes before the failure: ${confirmed.join(", ")}. ` +
        "The set was not marked complete; retry the same request to reconcile it.",
      { cause: error },
    );
  }
  const exercisesWritten = writes.length;
  const projectedCompletion = new Map(writes.map((w) => [w.id, w.body.completed === 1]));

  // Step 2: mark the set completed — only when logging a performed result, and only when every
  // exercise in the set now has logged data (see isSetFullyLogged). A prescription leaves the set
  // open, so it is skipped.
  let setCompleted = false;
  if (mode === "log") {
    if (isSetFullyLogged(exercises, projectedCompletion)) {
      const allExerciseIds = exercises
        .map((e) => coerceInt(e.id))
        .filter((n): n is number => n !== null);
      const setBody = { ...buildSetCompletePayload(rawSet, allExerciseIds, true), ...extra };
      try {
        await put(
          `/1.0/${target.role}/savedworkoutset/${savedWorkoutSetId}${suffix}`,
          setBody,
          (status) => `Failed to mark workout set ${savedWorkoutSetId} completed (HTTP ${status}).`,
          true,
        );
      } catch (error) {
        throw new Error(
          `${errorMessage(error)} Exercise values were written successfully; retry the same ` +
            "request to complete the set.",
          { cause: error },
        );
      }
      setCompleted = true;
    }
  }

  return { savedWorkoutSetId, exercisesWritten, setCompleted };
}

async function writeSetResults(
  client: TrainHeroicClient,
  target: LogTarget,
  workouts: readonly ProgramWorkout[],
  savedWorkoutSetId: number,
  results: readonly SetResult[],
  mode: SetWriteMode,
  // A session write passes one limiter shared by every set so the whole session, not each set,
  // stays under WRITE_CONCURRENCY in-flight requests.
  limit: Limiter = createLimiter(WRITE_CONCURRENCY),
): Promise<{ savedWorkoutSetId: number; exercisesWritten: number; setCompleted: boolean }> {
  const prepared = prepareSetWrite(target, workouts, savedWorkoutSetId, results, mode);
  return executeSetWrite(client, target, prepared, mode, limit);
}

export type PersonalWorkoutCreated = {
  programWorkoutId: number;
  workoutId: number;
  savedWorkoutId: number;
  groupId: number;
  date: string;
};

/**
 * POST /v5/programWorkouts/personal — create a personal workout session for a given date.
 * Returns the key ids: workoutId (needed for addExercisesToWorkout), programWorkoutId,
 * savedWorkoutId, and groupId.
 */
export async function createPersonalWorkout(
  client: TrainHeroicClient,
  date: string,
): Promise<PersonalWorkoutCreated> {
  const res = await client.request<unknown>("POST", "/v5/programWorkouts/personal", {
    body: { date },
  });
  if (!res.ok) throw new Error(`Create personal workout failed (HTTP ${res.status}).`);
  if (!isRecord(res.data))
    throw new Error("Unexpected response from /v5/programWorkouts/personal.");
  const pw = isRecord(res.data.programWorkout) ? res.data.programWorkout : null;
  const sw = isRecord(res.data.savedWorkout) ? res.data.savedWorkout : null;
  if (!pw || !sw) throw new Error("Missing programWorkout or savedWorkout in response.");
  const programWorkoutId = coerceInt(pw.id);
  const workoutId = coerceInt(pw.workoutId);
  const savedWorkoutId = coerceInt(sw.id);
  const groupId = coerceInt(sw.group_id);
  if (!programWorkoutId || !workoutId || !savedWorkoutId || !groupId) {
    throw new Error("Could not parse required ids from personal workout response.");
  }
  return {
    programWorkoutId,
    workoutId,
    savedWorkoutId,
    groupId,
    date: typeof pw.date === "string" ? pw.date : date,
  };
}

/** One exercise item for addExercisesToWorkout. */
export type AddedExercise = { exerciseId: number; order: number };

/**
 * PUT /v5/personalCalendar/workouts/{workoutId}/addExercises — add exercises to a personal
 * workout. Returns saved workout set objects: each top-level `id` is a savedWorkoutSetId
 * and `savedWorkoutSetExercises[].id` is a savedWorkoutSetExerciseId, both needed by
 * logAthleteSet.
 *
 * TrainHeroic answers HTTP 404 with a plain-text body for two caller input errors: "Workout not
 * found" when `workoutId` is not one of the athlete's personal workouts (often a programWorkoutId
 * or savedWorkoutId passed in its place), and "Exercise/Circuit not found" when an exerciseId does
 * not exist. Those two responses stay out of HTTP error telemetry, and the thrown message names
 * the id to fix. Every other failure is still reported.
 */
export async function addExercisesToWorkout(
  client: TrainHeroicClient,
  workoutId: number,
  exercises: AddedExercise[],
): Promise<unknown> {
  const res = await client.request<unknown>(
    "PUT",
    `/v5/personalCalendar/workouts/${workoutId}/addExercises`,
    {
      body: { exercises, circuits: [] },
      isExpectedFailure: (status, data) => addExercisesInputError(status, data) !== false,
    },
  );
  if (res.ok) return res.data;
  const inputError = addExercisesInputError(res.status, res.data);
  if (inputError === "workout") {
    throw new Error(
      `Personal workout ${workoutId} was not found (TrainHeroic answered HTTP 404 "Workout not ` +
        'found"). Pass the workoutId returned when the personal session was created; the ' +
        "session's programWorkoutId and savedWorkoutId are different ids.",
    );
  }
  if (inputError === "exercise") {
    const ids = exercises.map((e) => e.exerciseId).join(", ");
    throw new Error(
      `TrainHeroic could not find at least one of the exercise ids ${ids} (HTTP 404 ` +
        '"Exercise/Circuit not found"). Look the exercises up in the exercise library again and ' +
        "pass the ids it returns.",
    );
  }
  throw new Error(trainHeroicApiErrorMessage("Add exercises to workout", res.status, res.data));
}

/** Which caller input TrainHeroic rejected in an add-exercises 404, or false for any other response. */
function addExercisesInputError(
  status: number,
  responseBody: unknown,
): "workout" | "exercise" | false {
  if (status !== 404 || typeof responseBody !== "string") return false;
  if (responseBody.includes("Workout not found")) return "workout";
  if (responseBody.includes("Exercise/Circuit not found")) return "exercise";
  return false;
}

/**
 * DELETE /v5/programWorkouts/{programWorkoutId} — remove a personal (athlete-created) workout
 * session from the athlete's own calendar. Re-reads the day and removes ONLY a personal session
 * (`personal_cal`): it throws if no workout with that id is on the date, or if the target is a
 * coach-scheduled workout (which is not the athlete's to delete). This guard lives here, at the
 * delete itself, so no caller can issue the DELETE against a coach workout by skipping a check.
 * Throws on a non-ok response.
 */
export async function removePersonalWorkout(
  client: TrainHeroicClient,
  args: { programWorkoutId: number; date: string },
): Promise<void> {
  const target = await programWorkoutOnDate(client, args.date, args.programWorkoutId);
  if (!isPersonalSession(target)) {
    throw new Error(
      `Workout ${args.programWorkoutId} on ${args.date} is a coach-scheduled workout, not a ` +
        "personal session, so it can't be removed. To change logged results on a scheduled workout, use athlete_log_set.",
    );
  }
  const res = await client.request<unknown>(
    "DELETE",
    `/v5/programWorkouts/${args.programWorkoutId}`,
  );
  if (!res.ok) throw new Error(`Remove personal workout failed (HTTP ${res.status}).`);
}

// --- Ad-hoc / by-exercise session logging ---

/** One exercise's entered sets, keyed by the exercise id rather than a saved-set id. */
export type SessionExercise = {
  exerciseId: number;
  order?: number;
  sets: ReadonlyArray<{ param1?: number | string; param2?: number | string }>;
};

/** A coach-scheduled prescription on the same day that matches an exercise the athlete just logged
 * ad-hoc. Surfaced as a hint that {@link logAthleteSet} could log into the scheduled workout. */
export type ScheduledAlternative = {
  exerciseId: number;
  title: string;
  program: string | null;
  workoutTitle: string;
  savedWorkoutSetId: number;
  savedWorkoutSetExerciseId: number;
};

/** Result of logging a session by exercise: which sets were written, and (athlete) whether a
 * new personal session had to be created for the date. */
export type LogSessionResult = {
  date: string;
  created: boolean;
  sets: Array<{ savedWorkoutSetId: number; exercisesLogged: number }>;
  /**
   * Coach-scheduled prescriptions that day matching a logged exercise (athlete path only). Present
   * only when non-empty — a hint that the same lift was already on the athlete's scheduled workout,
   * so {@link logAthleteSet} (athlete_log_set) could have logged into it instead of a personal
   * session. The ad-hoc log still happened; this does not redirect it.
   */
  scheduledAlternatives?: ScheduledAlternative[];
};

/** A saved-set target for one requested exercise, resolved from the API. */
type ResolvedExercise = {
  exerciseId: number;
  savedWorkoutSetId: number;
  savedWorkoutSetExerciseId: number;
  sets: ReadonlyArray<{ param1?: number | string; param2?: number | string }>;
};

/**
 * Find a personal-calendar session already on the given day. The range marks these with
 * `personal_cal === true`; the addable id is the program workout's `workout_id`. Returns the
 * first one's workoutId, or null when the day has no personal session.
 */
function findPersonalSessionWorkoutId(workouts: readonly ProgramWorkout[]): number | null {
  for (const pw of workouts) {
    if (!isPersonalSession(pw)) continue;
    const workoutId = coerceInt((pw as Record<string, unknown>).workout_id);
    if (workoutId !== null) return workoutId;
  }
  return null;
}

/**
 * Map the `addExercisesToWorkout` response (an array of saved sets) to per-exercise saved ids.
 * Each set's `id` is a savedWorkoutSetId; each `savedWorkoutSetExercises[].id` is a
 * savedWorkoutSetExerciseId and `.exerciseId` is the catalog exercise id that was added.
 */
function indexAddedExercises(
  added: unknown,
): Array<{ exerciseId: number; savedWorkoutSetId: number; savedWorkoutSetExerciseId: number }> {
  const out: Array<{
    exerciseId: number;
    savedWorkoutSetId: number;
    savedWorkoutSetExerciseId: number;
  }> = [];
  const sets = Array.isArray(added) ? added : [];
  for (const s of sets) {
    if (!isRecord(s)) continue;
    const savedWorkoutSetId = coerceInt(s.id);
    if (savedWorkoutSetId === null) continue;
    const exercises = Array.isArray(s.savedWorkoutSetExercises) ? s.savedWorkoutSetExercises : [];
    for (const ex of exercises) {
      if (!isRecord(ex)) continue;
      const savedWorkoutSetExerciseId = coerceInt(ex.id);
      const exerciseId = coerceInt(ex.exerciseId ?? ex.exercise_id);
      if (savedWorkoutSetExerciseId === null || exerciseId === null) continue;
      out.push({ exerciseId, savedWorkoutSetId, savedWorkoutSetExerciseId });
    }
  }
  return out;
}

/**
 * Flatten a day's saved sets into `{ pw, savedWorkoutSetId, ex }` rows (both saved-set keys),
 * carrying the parent program-workout so a caller can read its identity (`personal_cal`, program
 * title) without re-walking. The one saved-copy traversal the by-exercise paths share.
 */
function eachPrescribedExercise(
  workouts: readonly ProgramWorkout[],
): Array<{ pw: Record<string, unknown>; savedWorkoutSetId: number; ex: Record<string, unknown> }> {
  const rows: Array<{
    pw: Record<string, unknown>;
    savedWorkoutSetId: number;
    ex: Record<string, unknown>;
  }> = [];
  for (const pw of workouts) {
    const rec = pw as Record<string, unknown>;
    const sw = savedWorkoutOf(rec);
    if (!sw) continue;
    const sets = [
      ...(Array.isArray(sw.workoutSets) ? sw.workoutSets : []),
      ...(Array.isArray(sw.addedWorkoutSets) ? sw.addedWorkoutSets : []),
    ];
    for (const s of sets) {
      if (!isRecord(s)) continue;
      const savedWorkoutSetId = coerceInt(s.id);
      if (savedWorkoutSetId === null) continue;
      const exercises = Array.isArray(s.workoutSetExercises) ? s.workoutSetExercises : [];
      for (const ex of exercises) if (isRecord(ex)) rows.push({ pw: rec, savedWorkoutSetId, ex });
    }
  }
  return rows;
}

/**
 * Locate a single prescribed exercise on the given day's workouts, returning the saved set it
 * belongs to and its saved-set-exercise id. Used by the coach path, which can only log against
 * what is already on the athlete's calendar. Returns null when the exercise is not prescribed
 * that day.
 */
function findPrescribedExercise(
  workouts: readonly ProgramWorkout[],
  exerciseId: number,
  used: ReadonlySet<number>,
): { savedWorkoutSetId: number; savedWorkoutSetExerciseId: number } | null {
  for (const { savedWorkoutSetId, ex } of eachPrescribedExercise(workouts)) {
    const sweId = coerceInt(ex.id);
    if (sweId === null || used.has(sweId)) continue;
    if (coerceInt(ex.exercise_id) === exerciseId) {
      return { savedWorkoutSetId, savedWorkoutSetExerciseId: sweId };
    }
  }
  return null;
}

/**
 * Find prescribed exercises on coach-scheduled (non-personal) workouts that day matching any of the
 * given exercise ids. Used to warn after an ad-hoc log that the same lift was already on the
 * athlete's scheduled workout — a caller can then point at {@link logAthleteSet}. Personal sessions
 * (`personal_cal === true`) are skipped: the ad-hoc log itself lands there, so they are not an
 * alternative. One row per matching saved-set exercise, dropping any with an unresolvable id.
 */
function findScheduledMatches(
  workouts: readonly ProgramWorkout[],
  exerciseIds: ReadonlySet<number>,
): ScheduledAlternative[] {
  const out: ScheduledAlternative[] = [];
  for (const { pw, savedWorkoutSetId, ex } of eachPrescribedExercise(workouts)) {
    if (isPersonalSession(pw)) continue;
    const exerciseId = coerceInt(ex.exercise_id);
    const savedWorkoutSetExerciseId = coerceInt(ex.id);
    if (exerciseId === null || savedWorkoutSetExerciseId === null) continue;
    if (!exerciseIds.has(exerciseId)) continue;
    out.push({
      exerciseId,
      title: exerciseTitle(ex),
      program: str(pw.program_title),
      workoutTitle: str(pw.workout_title) ?? "",
      savedWorkoutSetId,
      savedWorkoutSetExerciseId,
    });
  }
  return out;
}

/** List the prescribed exercises on a day as `id (title)` labels, for not-found errors. */
function prescribedExerciseLabels(workouts: readonly ProgramWorkout[]): string[] {
  const labels: string[] = [];
  for (const { ex } of eachPrescribedExercise(workouts)) {
    const id = coerceInt(ex.exercise_id);
    if (id === null) continue;
    labels.push(`${id} (${exerciseTitle(ex, "exercise")})`);
  }
  return labels;
}

/** Group resolved exercises by saved set and write each set via the given log target. */
async function logResolvedExercises(
  client: TrainHeroicClient,
  target: LogTarget,
  workouts: readonly ProgramWorkout[],
  resolved: readonly ResolvedExercise[],
  retryGuidance?: string,
): Promise<Array<{ savedWorkoutSetId: number; exercisesLogged: number }>> {
  const bySet = new Map<number, SetResult[]>();
  for (const r of resolved) {
    const list = bySet.get(r.savedWorkoutSetId) ?? [];
    list.push({ savedWorkoutSetExerciseId: r.savedWorkoutSetExerciseId, sets: [...r.sets] });
    bySet.set(r.savedWorkoutSetId, list);
  }
  // Validate and build every set before starting any request. Without this session-wide pass, a
  // malformed sibling set could be discovered only after another set had already been written.
  const prepared = [...bySet].map(([savedWorkoutSetId, results]) =>
    prepareSetWrite(target, workouts, savedWorkoutSetId, results, "log"),
  );
  // Each saved set is written (and completed) independently, so the sets fan out with a small
  // pool; mapPool keeps the result in bySet insertion order. A session of eight exercises, each
  // in its own set, is a couple of waits instead of sixteen sequential round trips. One limiter
  // spans every set, so the per-set exercise fan-out cannot multiply the ceiling.
  const limit = createLimiter(WRITE_CONCURRENCY);
  const confirmedBySet = new Map<number, number[]>();
  const succeeded: number[] = [];
  try {
    return await mapPool(prepared, WRITE_CONCURRENCY, async (set) => {
      const written = await executeSetWrite(client, target, set, "log", limit, confirmedBySet);
      succeeded.push(written.savedWorkoutSetId);
      // Keep the per-set shape to the two fields LogSessionResult documents; block completion is a
      // by-set concern that the by-exercise session log does not surface.
      return {
        savedWorkoutSetId: written.savedWorkoutSetId,
        exercisesLogged: written.exercisesWritten,
      };
    });
  } catch (error) {
    const completed = new Set(succeeded);
    const incomplete = [...confirmedBySet]
      .filter(([savedWorkoutSetId]) => !completed.has(savedWorkoutSetId))
      .sort(([a], [b]) => a - b)
      .map(
        ([savedWorkoutSetId, ids]) =>
          `set ${savedWorkoutSetId}: ${ids.toSorted((a, b) => a - b).join(", ")}`,
      );
    if (incomplete.length === 0 && succeeded.length === 0) throw error;
    succeeded.sort((a, b) => a - b);
    const partial =
      incomplete.length === 0
        ? ""
        : ` Confirmed exercise writes in incomplete sets before the failure: ${incomplete.join(
            "; ",
          )}.${retryGuidance ? ` ${retryGuidance}` : ""}`;
    const complete =
      succeeded.length === 0
        ? ""
        : ` Set writes confirmed before the failure: ${succeeded.join(", ")}.`;
    throw new Error(`${errorMessage(error)}${partial}${complete}`, { cause: error });
  }
}

/**
 * Log a whole session for the logged-in athlete by exercise, with no pre-existing prescription
 * required. Reuses a personal session already on the date when one exists (the API marks these
 * `personal_cal`), otherwise creates one; then adds the exercises and logs their entered sets.
 * This is the "log whatever I just did" path — extra accessory work, a makeup lift, an off-plan
 * gym session.
 */
export async function logAdHocSession(
  client: TrainHeroicClient,
  args: { date: string; exercises: readonly SessionExercise[] },
): Promise<LogSessionResult> {
  if (args.exercises.length === 0) throw new Error("Provide at least one exercise to log.");
  const day = await fetchAthleteWorkouts(client, args.date, args.date);
  const existing = findPersonalSessionWorkoutId(day);
  const created = existing === null;
  const workoutId = existing ?? (await createPersonalWorkout(client, args.date)).workoutId;

  const withOrder = args.exercises.map((e, i) => ({ ...e, order: e.order ?? i + 1 }));
  const added = await addExercisesToWorkout(
    client,
    workoutId,
    withOrder.map((e) => ({ exerciseId: e.exerciseId, order: e.order })),
  );
  const index = indexAddedExercises(added);

  const consumed = new Set<number>();
  const resolved: ResolvedExercise[] = withOrder.map((e) => {
    const hit = index.find(
      (m) => m.exerciseId === e.exerciseId && !consumed.has(m.savedWorkoutSetExerciseId),
    );
    if (!hit) {
      throw new Error(
        `Could not place exercise ${e.exerciseId} into the session after adding it. ` +
          "The add-exercises response did not return a saved set for it.",
      );
    }
    consumed.add(hit.savedWorkoutSetExerciseId);
    return {
      exerciseId: e.exerciseId,
      savedWorkoutSetId: hit.savedWorkoutSetId,
      savedWorkoutSetExerciseId: hit.savedWorkoutSetExerciseId,
      sets: e.sets,
    };
  });

  const updatedDay = await fetchAthleteWorkouts(client, args.date, args.date);
  const sets = await logResolvedExercises(client, { role: "athlete" }, updatedDay, resolved);
  const result: LogSessionResult = { date: args.date, created, sets };
  // Warn (don't redirect) when a logged exercise was already on a coach-scheduled workout that day:
  // the ad-hoc log stands, but the caller can point at athlete_log_set to log into the schedule.
  const scheduledAlternatives = findScheduledMatches(
    day,
    new Set(args.exercises.map((e) => e.exerciseId)),
  );
  if (scheduledAlternatives.length > 0) result.scheduledAlternatives = scheduledAlternatives;
  return result;
}

/**
 * Coach "log a session for a roster athlete" by exercise. The API offers no way to put an
 * off-plan session on another user's calendar (the personal-calendar endpoints are self-scoped),
 * so this logs against the session the athlete already has on that date: each requested exercise
 * is resolved to a prescribed saved set and its results are written via the coach "Log for
 * Athlete" surface. Throws a readable error naming the prescribed exercises when one is missing.
 */
export async function logSessionForAthlete(
  client: TrainHeroicClient,
  args: { athleteId: number; date: string; exercises: readonly SessionExercise[] },
): Promise<LogSessionResult> {
  if (args.exercises.length === 0) throw new Error("Provide at least one exercise to log.");
  const day = await fetchCoachAthleteWorkouts(client, args.athleteId, args.date, args.date);

  const used = new Set<number>();
  const resolved: ResolvedExercise[] = args.exercises.map((e) => {
    const hit = findPrescribedExercise(day, e.exerciseId, used);
    if (!hit) {
      const labels = prescribedExerciseLabels(day);
      const present =
        labels.length > 0
          ? `Prescribed on ${args.date}: ${labels.join(", ")}.`
          : `Nothing is prescribed for athlete ${args.athleteId} on ${args.date}.`;
      throw new Error(
        `Exercise ${e.exerciseId} is not on athlete ${args.athleteId}'s calendar for ${args.date}, ` +
          `so there is no set to log it against. ${present} A coach can only log against an existing ` +
          "session; build/publish a session for the athlete first if it is missing.",
      );
    }
    used.add(hit.savedWorkoutSetExerciseId);
    return { exerciseId: e.exerciseId, ...hit, sets: e.sets };
  });

  const sets = await logResolvedExercises(
    client,
    { role: "coach", athleteId: args.athleteId },
    day,
    resolved,
    "Retry the same request to reconcile them.",
  );
  return { date: args.date, created: false, sets };
}
