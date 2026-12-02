// Coach view of roster-athlete calendars: month summaries, date-range workouts, and the
// coach-writable calendar program id used by createWorkoutForDay (My Athletes → calendar).
// Kept out of athlete.ts so that file stays the athlete-self surface under 1k lines.

import type { ProgramWorkout } from "@trainheroic-unofficial/dto";
import { parseWorkoutDate } from "@trainheroic-unofficial/dto";
import type { TrainHeroicClient } from "./client";
import { trainHeroicApiErrorMessage } from "./http-error";
import { coerceInt, isRecord, str } from "./exercise-util";

/**
 * A coach's view of a roster athlete's scheduled + completed workouts in an inclusive
 * YYYY-MM-DD window (`/3.0/coach/athlete/programworkout/range/{athleteId}`). Returns the same
 * `ProgramWorkout[]` shape as `fetchAthleteWorkouts`, so the same presenters and
 * `findSavedWorkoutSet` apply — it just reads another athlete's data through the coach surface.
 *
 * TrainHeroic answers HTTP 404 with the plain-text body "Athlete not found" when `athleteId` is
 * not on the calling coach's roster. That is a caller input error, so the request keeps it out of
 * HTTP error telemetry and the thrown message tells the caller to use a roster athlete id. Every
 * other failure, including a 404 with a different body, is still reported.
 */
export async function fetchCoachAthleteWorkouts(
  client: TrainHeroicClient,
  athleteId: number,
  startDate: string,
  endDate: string,
): Promise<ProgramWorkout[]> {
  const res = await client.request<unknown>(
    "GET",
    `/3.0/coach/athlete/programworkout/range/${athleteId}?startDate=${startDate}&endDate=${endDate}`,
    { isExpectedFailure: isAthleteNotFoundResponse },
  );
  if (isAthleteNotFoundResponse(res.status, res.data)) {
    throw new Error(
      `Athlete ${athleteId} is not on this coach's roster (TrainHeroic answered HTTP 404 ` +
        '"Athlete not found"). Use an athlete id from the coach\'s roster list.',
    );
  }
  if (!res.ok || !Array.isArray(res.data)) {
    throw new Error(`coach athlete workouts failed (HTTP ${res.status}).`);
  }
  return res.data as ProgramWorkout[];
}

/** True for TrainHeroic's plain-text 404 for an athlete id outside the coach's roster. */
function isAthleteNotFoundResponse(status: number, responseBody: unknown): boolean {
  return (
    status === 404 && typeof responseBody === "string" && responseBody.includes("Athlete not found")
  );
}

/** A failed coach month-summary read; `status` is TrainHeroic's HTTP status. */
export class CoachMonthSummaryError extends Error {
  override readonly name = "CoachMonthSummaryError";
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * A coach's month view of a roster athlete's logged sessions
 * (`/2.0/coach/athlete/calendar/summary`). The trailing path segment is required by the API but
 * ignored (any value returns the whole month); it mirrors the coach web app, which sends 7. The
 * `userId` in each row is the roster athlete, not the calling coach.
 *
 * TrainHeroic answers this endpoint with HTTP 500 for some athlete-months while the date-range
 * read (`fetchCoachAthleteWorkouts`) still works for the same athlete, so an HTTP 500 says so.
 * The request lists 500 as an expected status so the client's HTTP error telemetry skips this
 * known upstream failure; the thrown `CoachMonthSummaryError` carries it to the caller.
 */
export async function fetchCoachAthleteCalendarSummary(
  client: TrainHeroicClient,
  athleteId: number,
  year: number,
  month: number,
): Promise<unknown[]> {
  const res = await client.request<unknown>(
    "GET",
    `/2.0/coach/athlete/calendar/summary/${athleteId}/${year}/${month}/7`,
    { expectedStatuses: [500] },
  );
  const label = `Coach athlete calendar summary for athlete ${athleteId} in ${year}-${String(month).padStart(2, "0")}`;
  if (res.ok) {
    if (Array.isArray(res.data)) return res.data;
    throw new Error(`${label} returned an unexpected response shape.`);
  }
  const message = trainHeroicApiErrorMessage(label, res.status, res.data);
  if (res.status === 500) {
    throw new CoachMonthSummaryError(
      `${message.endsWith(".") ? message : `${message}.`} TrainHeroic's month summary fails for ` +
        "some athletes whose date-range workout read still answers; read the same dates " +
        "through the date-range read.",
      res.status,
    );
  }
  throw new CoachMonthSummaryError(message, res.status);
}

/** A roster athlete's coach-writable calendar (from `GET /v5/calendars/athletes/{id}`). */
export type CoachAthleteCalendar = {
  programId: number;
  title: string;
  /** Program type: 5 = individual athlete calendar, 4 = coach own calendar (observed). */
  type: number | null;
  groupId: number | null;
};

/**
 * Resolve a roster athlete's coach-writable calendar program id
 * (`GET /v5/calendars/athletes/{athleteId}?year=&month=`).
 *
 * Year and month are required by the API (HTTP 400 without them); the returned `programId` is
 * stable for the athlete, so any month works. This is the calendar the coach web app writes
 * with `createWorkoutForDay` when you open an athlete from My Athletes → calendar — distinct
 * from athlete-created `personal_cal` ad-hoc sessions.
 */
export async function fetchCoachAthleteCalendar(
  client: TrainHeroicClient,
  athleteId: number,
  year: number,
  month: number,
): Promise<CoachAthleteCalendar> {
  const path = `/v5/calendars/athletes/${athleteId}?year=${year}&month=${month}`;
  const res = await client.request<unknown>("GET", path);
  if (!res.ok) {
    const detail = typeof res.data === "string" ? res.data : JSON.stringify(res.data);
    throw new Error(`GET ${path} failed (HTTP ${res.status}): ${detail}`);
  }
  if (!isRecord(res.data)) throw new Error("Unexpected athlete calendar response.");
  const programId = coerceInt(res.data.id);
  if (programId === null || programId <= 0) {
    throw new Error(`Athlete calendar for ${athleteId} did not include a program id.`);
  }
  return {
    programId,
    title: str(res.data.title) ?? "",
    type: coerceInt(res.data.type),
    groupId: coerceInt(res.data.group_id),
  };
}

/**
 * Resolve the calendar program id for `workout_build` / `coach workout build`: either an
 * explicit team/group `programId`, or a roster `athleteId` (+ date) via
 * `fetchCoachAthleteCalendar`. Exactly one of programId / athleteId is required.
 */
export async function resolveBuildProgramId(
  client: TrainHeroicClient,
  args: { programId?: number; athleteId?: number; date?: string },
): Promise<number> {
  if (args.programId !== undefined && args.athleteId !== undefined) {
    throw new Error("Pass programId or athleteId, not both.");
  }
  if (args.programId !== undefined) return args.programId;
  if (args.athleteId === undefined) {
    throw new Error("Provide programId (team calendar) or athleteId (athlete calendar).");
  }
  if (args.date === undefined) {
    throw new Error("athleteId requires date (YYYY-M-D) to resolve the athlete calendar.");
  }
  const [y, m] = parseWorkoutDate(args.date);
  return (await fetchCoachAthleteCalendar(client, args.athleteId, y, m)).programId;
}
