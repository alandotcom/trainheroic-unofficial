// Coach write/query operations that carry real request-shaping logic, owned here so the MCP
// tools (core) and the CLI share one implementation rather than duplicating it. Thin
// single-request CRUD with no response-shaping logic (team create/delete, team-code,
// archive/restore, session unpublish/save-as-template) is left to the callers' own
// `request`/`apiCall`. Program creation lives here because its two returned ids have different
// meanings. Program deletion lives here because `DELETE /v5/programs/{id}` 401s on a
// list_programs container id and must use the underlying program id. Team update lives here
// because re-pointing `group_program` requires a title (API 400 without one), so we may need a
// GET-then-PUT. Auto-publish lives here because the live API 500s on a partial body and needs
// a GET of the full program first. Session-template create lives here because the response
// must contain an id; session-template delete is thin CRUD at the callers.

import {
  parseWorkoutDate,
  programCreateResponseSchema,
  type SessionSaveAsTemplate,
  type SessionTemplateCreate,
  type TeamPublishPatch,
  type TeamVolumeAthlete,
  type TeamVolumeReport,
} from "@trainheroic-unofficial/dto";
import type { TrainHeroicClient } from "./client";
import { splitDateRange } from "./date-window";
import {
  PARAM_PCT_MAX,
  PARAM_REPS,
  PARAM_WEIGHT,
  chunk,
  coerceInt,
  isRecord,
} from "./exercise-util";
import type { ExerciseDefaults } from "./exercise-util";
import { trainHeroicApiErrorMessage } from "./http-error";
import { checkResponse } from "./response-check";
import { definedProps } from "./util";
import { calendarWriteError } from "./workout-session";

export const DEFAULT_INVITE_MESSAGE = "Follow these steps and you'll be set up and ready to go!";

export const PROGRAM_KINDS = ["calendar", "fixed"] as const;
export type ProgramKind = (typeof PROGRAM_KINDS)[number];

export type CreatedProgram = {
  /** Container/group id returned by list_programs and used by calendar edit/sync endpoints. */
  containerId: number;
  /** Actual program id used by get_program, workout creation, and other program-scoped writes. */
  programId: number;
  /** Title TrainHeroic actually assigned. The current API may ignore the requested name. */
  title: string;
  kind: ProgramKind;
  requestedName: string;
  nameApplied: boolean;
};

/**
 * Create a standalone ongoing calendar or fixed-length program.
 *
 * TrainHeroic returns both a container id and the underlying program id. They are deliberately
 * named separately here because `/3.0/coach/program/{containerId}` returns 401, while the
 * `programId` works. This write is not idempotent: callers must not blindly retry an uncertain
 * result. The live API currently accepts `name` but may generate its own title; `nameApplied`
 * reports what happened.
 */
export async function createProgram(
  client: TrainHeroicClient,
  args: { kind: ProgramKind; name: string },
): Promise<CreatedProgram> {
  if (!(PROGRAM_KINDS as readonly string[]).includes(args.kind)) {
    throw new Error(`Unknown program kind: ${String(args.kind)}.`);
  }
  if (typeof args.name !== "string" || args.name.trim() === "") {
    throw new Error("Program name must not be blank.");
  }
  const requestedName = args.name.trim();

  const res = await client.request<unknown>("POST", "/1.0/coach/programs/create", {
    body: { finite: args.kind === "fixed", name: requestedName },
  });
  if (!res.ok) {
    const detail = typeof res.data === "string" ? res.data : JSON.stringify(res.data);
    throw new Error(`Program create failed (HTTP ${res.status}): ${detail}`);
  }

  checkResponse(programCreateResponseSchema, res.data, "program create");
  const rec = isRecord(res.data) ? res.data : {};
  const nested = isRecord(rec.program) ? rec.program : {};
  const containerId = coerceInt(rec.id);
  const programId =
    coerceInt(rec.programId) ?? coerceInt(rec.group_program) ?? coerceInt(nested.id);
  if (containerId === null || programId === null) {
    throw new Error("Program create response is missing the container id or program id.");
  }
  if (typeof rec.title !== "string" || rec.title.trim() === "") {
    throw new Error("Program create response is missing the assigned title.");
  }
  const title = rec.title;
  return {
    containerId,
    programId,
    title,
    kind: args.kind,
    requestedName,
    nameApplied: title === requestedName,
  };
}

export type DeletedProgram = {
  /** Actual program id sent to `DELETE /v5/programs/{id}`. */
  programId: number;
  /** Container id when the caller passed a list_programs row id (otherwise null). */
  containerId: number | null;
};

/**
 * Delete a standalone program (`DELETE /v5/programs/{programId}`).
 *
 * The live API 401s when the path id is a list_programs container id. Pass either id: this
 * resolves a container to its `group_program` first. Team calendars are not in that list; their
 * program id is deleted as given. This is not idempotent against an unknown failure.
 */
export async function deleteProgram(
  client: TrainHeroicClient,
  programId: number,
): Promise<DeletedProgram> {
  if (!Number.isInteger(programId) || programId <= 0) {
    throw new Error("Program id must be a positive integer.");
  }

  const programs = await client.request<unknown>("GET", "/1.0/coach/programs");
  if (!programs.ok || !Array.isArray(programs.data)) {
    const detail =
      typeof programs.data === "string" ? programs.data : JSON.stringify(programs.data);
    throw new Error(`GET /1.0/coach/programs failed (HTTP ${programs.status}): ${detail}`);
  }

  let targetId = programId;
  let containerId: number | null = null;
  for (const item of programs.data) {
    if (!isRecord(item)) continue;
    const groupProgram = coerceInt(item.group_program);
    if (coerceInt(item.id) === programId && groupProgram !== null) {
      containerId = programId;
      targetId = groupProgram;
      break;
    }
  }

  const res = await client.request("DELETE", `/v5/programs/${targetId}`, {
    expectedStatuses: [401, 403, 404],
  });
  if (!res.ok) {
    const detail = typeof res.data === "string" ? res.data : JSON.stringify(res.data);
    throw new Error(`Program delete failed (HTTP ${res.status}): ${detail}`);
  }
  return { programId: targetId, containerId };
}

/** Normalize one-or-many emails into a deduped, trimmed list. */
function emailList(emails: readonly string[]): string[] {
  return [...new Set(emails.map((e) => e.trim()).filter((e) => e.length > 0))];
}

/** A roster member as id + display name. */
export type CoachRosterAthlete = { id: number; name: string | null };

/** The display name on a /v5/athletes row: `fullName` (e.g. "Cohen, A"), else first+last. */
function rosterName(rec: Record<string, unknown>): string | null {
  const full = typeof rec.fullName === "string" ? rec.fullName.trim() : "";
  if (full !== "") return full;
  const first = typeof rec.firstName === "string" ? rec.firstName : "";
  const last = typeof rec.lastName === "string" ? rec.lastName : "";
  const combined = `${first} ${last}`.trim();
  return combined !== "" ? combined : null;
}

/**
 * The coach's roster as id + display name, from /v5/athletes. One home for the id coercion and the
 * name-field choice (the API uses `fullName` / `firstName`+`lastName`), so the CLI, the MCP tools,
 * and the warehouse store map the roster identically. Includes the account owner and
 * demo/placeholder athletes (the raw roster does); pass `ids` to keep only a subset.
 */
export async function fetchCoachRoster(
  client: TrainHeroicClient,
  ids?: readonly number[],
): Promise<CoachRosterAthlete[]> {
  const res = await client.request<unknown>("GET", "/v5/athletes");
  if (!res.ok || !Array.isArray(res.data)) {
    throw new Error(`List athletes failed (HTTP ${res.status}).`);
  }
  const keep = ids && ids.length > 0 ? new Set(ids) : null;
  const out: CoachRosterAthlete[] = [];
  for (const row of res.data) {
    if (typeof row !== "object" || row === null) continue;
    const rec = row as Record<string, unknown>;
    const id = coerceInt(rec.id);
    if (id === null || id <= 0) continue;
    if (keep && !keep.has(id)) continue;
    out.push({ id, name: rosterName(rec) });
  }
  return out;
}

/**
 * Invite athletes to a team — TrainHeroic's two-step "create athlete" flow: validate the
 * addresses (`POST /v5/emails/validate`), then invite the validated ones
 * (`POST /v5/athletes/inviteToTeam`). Throws with the API detail on failure.
 */
export async function inviteAthletes(
  client: TrainHeroicClient,
  args: { teamId: number; emails: readonly string[]; message?: string },
): Promise<{ teamId: number; invited: string[]; result: unknown }> {
  const list = emailList(args.emails);
  if (list.length === 0) throw new Error("Provide at least one email address to invite.");

  const validation = await client.request("POST", "/v5/emails/validate", {
    body: { emails: list.join(",") },
  });
  if (!validation.ok) {
    const detail =
      typeof validation.data === "string" ? validation.data : JSON.stringify(validation.data);
    throw new Error(`Email validation failed (HTTP ${validation.status}): ${detail}`);
  }
  const valid = Array.isArray(validation.data) ? (validation.data as string[]) : list;
  if (valid.length === 0) {
    throw new Error(
      `No valid addresses among: ${list.join(", ")}. They may be malformed or already on the team.`,
    );
  }

  const invite = await client.request("POST", "/v5/athletes/inviteToTeam", {
    body: {
      teamType: 0,
      teamId: args.teamId,
      orgId: null,
      emails: valid,
      message: args.message ?? DEFAULT_INVITE_MESSAGE,
    },
  });
  if (!invite.ok) {
    const detail = typeof invite.data === "string" ? invite.data : JSON.stringify(invite.data);
    throw new Error(`Invite failed (HTTP ${invite.status}): ${detail}`);
  }
  return { teamId: args.teamId, invited: valid, result: invite.data };
}

/**
 * Update a team's title and/or reassign its calendar (`PUT /v5/teams/{teamId}`).
 *
 * The live API accepts `group_program` to point the team at an existing parent program /
 * calendar (e.g. another team's `group_program` from `list_teams`), but rejects a body that
 * has only `group_program` (HTTP 400 "Invalid parameters"). When `title` is omitted we read
 * the current title first so callers can re-link without renaming.
 */
export async function updateTeam(
  client: TrainHeroicClient,
  args: { teamId: number; title?: string; groupProgram?: number },
): Promise<unknown> {
  if (args.title === undefined && args.groupProgram === undefined) {
    throw new Error("Provide title and/or groupProgram.");
  }
  let title = args.title;
  if (title === undefined) {
    const existing = await fetchTeam(client, args.teamId);
    const rec = isRecord(existing) ? (existing as { title?: unknown }) : null;
    title = typeof rec?.title === "string" ? rec.title : "";
    if (title.trim() === "") {
      throw new Error(
        `Could not read current title for team ${args.teamId}; pass title explicitly.`,
      );
    }
  }
  const body: { title: string; group_program?: number } = { title };
  if (args.groupProgram !== undefined) body.group_program = args.groupProgram;
  const res = await client.request("PUT", `/v5/teams/${args.teamId}`, { body });
  if (!res.ok) {
    const detail = typeof res.data === "string" ? res.data : JSON.stringify(res.data);
    throw new Error(`PUT /v5/teams/${args.teamId} failed (HTTP ${res.status}): ${detail}`);
  }
  return res.data;
}

/**
 * The full team object (`GET /v5/teams/{teamId}`).
 *
 * TrainHeroic answers a team id the coach cannot read with a plain-text body: HTTP 404 "Team not
 * found" for an id no team has, and HTTP 401 "Unauthorized" for another coach's team (confirmed by
 * a live probe). Both are caller input errors, so they stay out of HTTP error telemetry and the
 * thrown message says to use one of the coach's own team ids. Every other failure is reported.
 */
export async function fetchTeam(client: TrainHeroicClient, teamId: number): Promise<unknown> {
  const res = await client.request<unknown>("GET", `/v5/teams/${teamId}`, {
    isExpectedFailure: isUnknownTeamResponse,
  });
  if (isUnknownTeamResponse(res.status, res.data)) {
    throw new Error(
      `Team ${teamId} is not one of this coach's teams (TrainHeroic answered HTTP ${res.status} ` +
        `${JSON.stringify(res.data)}). Use a team id from the coach's team list.`,
    );
  }
  if (!res.ok) throw new Error(trainHeroicApiErrorMessage(`Team ${teamId}`, res.status, res.data));
  return res.data;
}

/** True for TrainHeroic's plain-text answer to a team id the coach cannot read. */
function isUnknownTeamResponse(status: number, responseBody: unknown): boolean {
  if (typeof responseBody !== "string") return false;
  if (status === 404) return responseBody.includes("Team not found");
  if (status === 401) return responseBody.startsWith("Unauthorized");
  return false;
}

export type TeamPublishTarget = { programId: number } | { teamId: number };

/** Collapse the MCP/CLI XOR flags into a single publish target. */
export function teamPublishTarget(ids: { programId?: number; teamId?: number }): TeamPublishTarget {
  if (ids.programId !== undefined && ids.teamId !== undefined) {
    throw new Error("Pass programId or teamId, not both.");
  }
  if (ids.programId !== undefined) return { programId: ids.programId };
  if (ids.teamId !== undefined) return { teamId: ids.teamId };
  throw new Error("Pass programId or teamId.");
}

async function programIdForTeam(client: TrainHeroicClient, teamId: number): Promise<number> {
  if (teamId <= 0) throw new Error("teamId must be positive.");
  const team = await fetchTeam(client, teamId);
  if (!isRecord(team)) throw new Error(`GET /v5/teams/${teamId} returned an unexpected response.`);
  const resolved = coerceInt(team.group_program) ?? coerceInt(team.programId);
  if (resolved === null || resolved <= 0) {
    throw new Error(`Team ${teamId} has no group_program.`);
  }
  return resolved;
}

async function resolvePublishProgramId(
  client: TrainHeroicClient,
  target: TeamPublishTarget,
): Promise<number> {
  if ("programId" in target) return target.programId;
  return programIdForTeam(client, target.teamId);
}

/**
 * Update a team's auto-publish settings (`POST /1.0/coach/team/updatePublishSettings`).
 * The live API 500s on a partial body; it wants the full program object from
 * `GET /3.0/coach/program/{programId}` with `pub_*` fields merged on top.
 */
export async function updateTeamPublishSettings(
  client: TrainHeroicClient,
  args: TeamPublishTarget & { patch: TeamPublishPatch },
): Promise<unknown> {
  if (Object.keys(args.patch).length === 0) {
    throw new Error("Provide at least one pub_* field to change.");
  }
  const programId = await resolvePublishProgramId(client, args);
  if (programId <= 0) throw new Error("programId must be positive.");
  const current = await client.request("GET", `/3.0/coach/program/${programId}`);
  if (!current.ok || !isRecord(current.data)) {
    const detail = typeof current.data === "string" ? current.data : JSON.stringify(current.data);
    throw new Error(
      `GET /3.0/coach/program/${programId} failed (HTTP ${current.status}): ${detail}`,
    );
  }
  const res = await client.request("POST", "/1.0/coach/team/updatePublishSettings", {
    body: { ...current.data, ...args.patch },
  });
  if (!res.ok) {
    const detail = typeof res.data === "string" ? res.data : JSON.stringify(res.data);
    throw new Error(`updatePublishSettings failed (HTTP ${res.status}): ${detail}`);
  }
  return res.data;
}

/**
 * Copy/repeat a session to a target date on a program (`POST /2.0/coach/calendar/copyProgramWorkout`).
 * The API wants the target date as a structured object (with weekday and an isToday flag),
 * which is computed here from `toDate` (YYYY-M-D). Creates a new (unpublished) session.
 */
export async function copySession(
  client: TrainHeroicClient,
  args: { toProgramId: number; pwId: number; toDate: string },
): Promise<unknown> {
  const [year, month, day] = parseWorkoutDate(args.toDate);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const path = "/2.0/coach/calendar/copyProgramWorkout";
  const res = await client.request("POST", path, {
    body: {
      toProgramId: args.toProgramId,
      pwId: args.pwId,
      toDate: { date: iso, day, month, year, dayOfWeek, isToday: false },
      // The legacy endpoint requires both mutually exclusive destination fields. The coach UI
      // sends an explicit null for date-based copies; omitting it makes TrainHeroic return 500.
      toTimelineDate: null,
    },
    // A 401 that survives the client's re-login is TrainHeroic refusing the copy target (a
    // calendar this coach cannot write to). calendarWriteError explains that to the caller, so
    // the 401 stays out of HTTP error telemetry. Other failures are still reported.
    expectedStatuses: [401],
  });
  if (!res.ok) {
    const detail = typeof res.data === "string" ? res.data : JSON.stringify(res.data);
    throw calendarWriteError("POST", path, res.status, detail);
  }
  return res.data;
}

// --- Analytics ----------------------------------------------------------------------------

// Every analytics category (GET /v5/analytics) is read back through a per-instance POST under
// /v5/analytics/*. They are read-only data pulls despite the POST verb. One `metric` key maps
// to the endpoint, its scope (team vs athlete), and the inputs it accepts. Verified live.

export const ANALYTICS_METRIC_KEYS = [
  "readiness-team",
  "readiness-athlete",
  "lift-1rm-history",
  "training-summary-athlete",
  "compliance-team",
  "lift-progress-team",
  "working-max-history",
] as const;

export type AnalyticsMetric = (typeof ANALYTICS_METRIC_KEYS)[number];
type AnalyticsInput = "date" | "dateStart" | "dateEnd" | "exerciseId" | "useMetric";
type MetricSpec = {
  path: string;
  scope: "team" | "user";
  inputs: readonly AnalyticsInput[];
  requires: readonly AnalyticsInput[];
};

const ANALYTICS_METRICS: Record<AnalyticsMetric, MetricSpec> = {
  "readiness-team": {
    path: "/v5/analytics/readiness/teams",
    scope: "team",
    inputs: ["date"],
    requires: ["date"],
  },
  "readiness-athlete": {
    path: "/v5/analytics/readiness/users",
    scope: "user",
    inputs: ["dateStart", "dateEnd"],
    requires: ["dateStart", "dateEnd"],
  },
  "lift-1rm-history": {
    path: "/v5/analytics/lift-one-rep-max-history/users",
    scope: "user",
    inputs: ["dateStart", "dateEnd", "exerciseId", "useMetric"],
    requires: ["dateStart", "dateEnd", "exerciseId"],
  },
  "training-summary-athlete": {
    path: "/v5/analytics/training-summary/users",
    scope: "user",
    inputs: ["dateStart", "dateEnd"],
    requires: ["dateStart", "dateEnd"],
  },
  "compliance-team": {
    path: "/v5/analytics/compliance",
    scope: "team",
    inputs: ["dateStart", "dateEnd"],
    requires: ["dateStart", "dateEnd"],
  },
  "lift-progress-team": {
    path: "/v5/analytics/lift-progress/teams",
    scope: "team",
    inputs: ["exerciseId", "dateStart", "dateEnd"],
    requires: ["exerciseId", "dateStart", "dateEnd"],
  },
  "working-max-history": {
    path: "/v5/analytics/working-max-history/users",
    scope: "user",
    inputs: ["exerciseId", "dateStart", "dateEnd", "useMetric"],
    requires: ["exerciseId"],
  },
};

/** True when the metric charts one exercise and so takes `exerciseId`. */
export function analyticsMetricUsesExercise(metric: AnalyticsMetric): boolean {
  return ANALYTICS_METRICS[metric].inputs.includes("exerciseId");
}

// Param-type code TrainHeroic puts in slot 2 of kettlebell lifts such as Russian KB Swing and
// Turkish Get Up. The exercise analytics accept it as a load, alongside lb and %max.
const PARAM_KETTLEBELL_LOAD = 19;
const LOAD_PARAM_TYPES: ReadonlySet<number> = new Set([
  PARAM_WEIGHT,
  PARAM_PCT_MAX,
  PARAM_KETTLEBELL_LOAD,
]);

/**
 * Whether TrainHeroic's exercise analytics (lift-1rm-history, working-max-history,
 * lift-progress-team) accept an exercise, judged from its default param types. Those reports
 * chart a load lifted for reps, and they answer HTTP 400 "Invalid exercise id" for everything
 * else. An exercise qualifies when slot 1 is weight (the stock "Body Weight" exercise, or DB
 * Farmer's Carry recorded as lb × sec), or when slot 1 is reps or unset and slot 2 is a load
 * (lb, %max, or the kettlebell load code). A load paired with distance or time in slot 1, such as
 * KB Farmer's Walk (ft × lb) or Step Up (Goblet) (sec × lb), is rejected.
 *
 * A live probe on 2026-11-19 covered every param-type pair in a 2,387-exercise library against
 * lift-1rm-history, plus representative pairs against the other two metrics.
 */
export function supportsLiftAnalytics(defaults: ExerciseDefaults): boolean {
  const { param1, param2 } = defaults;
  if (param1 === PARAM_WEIGHT) return true;
  const repsOrUnset = param1 === PARAM_REPS || param1 === null;
  return repsOrUnset && param2 !== null && LOAD_PARAM_TYPES.has(param2);
}

/**
 * A serializable description of every analytics metric: its scope (does it need a `teamId` or
 * `userIds`) and which date/exercise inputs it requires vs. optionally accepts. The CLI/MCP
 * surface this so an agent picks a valid `metric` + params up front, instead of discovering the
 * shape by trial and error. These curated keys are deliberately NOT the raw category names from
 * `GET /v5/analytics`; this catalog is the source of truth for `analytics-query`.
 */
export function analyticsMetricCatalog(): Array<{
  metric: AnalyticsMetric;
  scope: "team" | "user";
  scopeParam: "teamId" | "userIds";
  requires: string[];
  optional: string[];
}> {
  return ANALYTICS_METRIC_KEYS.map((metric) => {
    const spec = ANALYTICS_METRICS[metric];
    return {
      metric,
      scope: spec.scope,
      scopeParam: spec.scope === "team" ? "teamId" : "userIds",
      requires: [...spec.requires],
      optional: spec.inputs.filter((i) => !spec.requires.includes(i)),
    };
  });
}

const ANALYTICS_BODY_KEY: Record<AnalyticsInput, string> = {
  date: "date",
  dateStart: "date_start",
  dateEnd: "date_end",
  exerciseId: "exercise_id",
  useMetric: "use_metric",
};

const TRAINING_SUMMARY_USER_BATCH = 5;
const TRAINING_SUMMARY_RANGE_DAYS = 90;
const MAX_TRAINING_SUMMARY_REQUESTS = 100;

export type AnalyticsQueryArgs = {
  metric: AnalyticsMetric;
  teamId?: number;
  userIds?: readonly number[];
  exerciseId?: number;
  date?: string;
  dateStart?: string;
  dateEnd?: string;
  useMetric?: boolean;
};

/**
 * Build the request body for an analytics metric and POST it. Team metrics need `teamId`;
 * athlete metrics need one or more `userIds` (passed together — the report returns a row per
 * athlete). Throws a readable Error when a required input is missing or the call fails.
 */
async function requestAnalytics(
  client: TrainHeroicClient,
  args: AnalyticsQueryArgs,
): Promise<unknown> {
  const spec = ANALYTICS_METRICS[args.metric];
  const body: Record<string, unknown> = {};
  if (spec.scope === "team") {
    if (args.teamId === undefined) throw new Error(`${args.metric} needs teamId.`);
    body.teamId = args.teamId;
  } else {
    if (args.userIds === undefined || args.userIds.length === 0) {
      throw new Error(`${args.metric} needs userIds (one or more athlete ids).`);
    }
    body.user_ids = args.userIds.map((u) => String(u));
  }
  const inputs: Record<AnalyticsInput, unknown> = {
    date: args.date,
    dateStart: args.dateStart,
    dateEnd: args.dateEnd,
    exerciseId: args.exerciseId,
    useMetric: args.useMetric,
  };
  const missing = spec.requires.filter((k) => inputs[k] === undefined);
  if (missing.length > 0) throw new Error(`${args.metric} also needs: ${missing.join(", ")}.`);
  for (const k of spec.inputs) {
    const v = inputs[k];
    if (v === undefined) continue;
    body[ANALYTICS_BODY_KEY[k]] = k === "exerciseId" ? String(v) : v;
  }
  // The "Invalid exercise id" rejection is a caller input error that the thrown message explains,
  // so it stays out of HTTP error telemetry. Other analytics failures are still reported.
  const res = await client.request("POST", spec.path, {
    body,
    isExpectedFailure: (status, data) => status === 400 && isInvalidExerciseIdResponse(data),
  });
  if (!res.ok) {
    const message = trainHeroicApiErrorMessage(`Analytics ${args.metric}`, res.status, res.data);
    throw new Error(withHint(message, analyticsErrorHint(res.data)));
  }
  return res.data;
}

/**
 * Explain TrainHeroic's terse analytics rejections so the caller can fix its input. The exercise
 * metrics answer "Invalid exercise id" for an id outside the coach's library and for any exercise
 * that `supportsLiftAnalytics` rejects.
 */
function analyticsErrorHint(responseBody: unknown): string | null {
  if (isInvalidExerciseIdResponse(responseBody)) {
    return (
      "exerciseId must be a library exercise recorded as a load lifted for reps, such as Back " +
      "Squat (id 1): units [reps, lb], [reps, %max], or lb in the first slot. Bodyweight, " +
      "timed, distance, and loaded-carry exercises are rejected."
    );
  }
  return null;
}

/** True for TrainHeroic's plain-text analytics rejection of an exerciseId it cannot chart. */
function isInvalidExerciseIdResponse(responseBody: unknown): boolean {
  return typeof responseBody === "string" && responseBody.includes("Invalid exercise id");
}

/** Append a sentence of guidance to an error message that may or may not end in a period. */
function withHint(message: string, hint: string | null): string {
  if (hint === null) return message;
  return `${message.endsWith(".") ? message : `${message}.`} ${hint}`;
}

function reportRows(report: unknown): unknown[] | null {
  if (report === null || typeof report !== "object") return null;
  const rows = (report as { rows?: unknown }).rows;
  return Array.isArray(rows) ? rows : null;
}

/**
 * Query one analytics metric. Large training-summary reads are serialized as small user/date
 * batches because that endpoint otherwise spends roughly a minute building one oversized report
 * before its gateway returns 504. Rejects plans above 100 total requests.
 */
export async function queryAnalytics(
  client: TrainHeroicClient,
  args: AnalyticsQueryArgs,
): Promise<unknown> {
  if (
    args.metric !== "training-summary-athlete" ||
    args.userIds === undefined ||
    args.userIds.length === 0 ||
    args.dateStart === undefined ||
    args.dateEnd === undefined
  ) {
    return requestAnalytics(client, args);
  }

  const windows = splitDateRange(args.dateStart, args.dateEnd, TRAINING_SUMMARY_RANGE_DAYS);
  if (windows === null) return requestAnalytics(client, args);
  const uniqueUserIds = [...new Set(args.userIds)];
  const requestCount =
    Math.ceil(uniqueUserIds.length / TRAINING_SUMMARY_USER_BATCH) * windows.length;
  if (requestCount > MAX_TRAINING_SUMMARY_REQUESTS) {
    throw new RangeError(
      `Training summary is limited to ${MAX_TRAINING_SUMMARY_REQUESTS} batched requests; narrow the date range or pass fewer athletes.`,
    );
  }
  const userBatches = chunk(uniqueUserIds, TRAINING_SUMMARY_USER_BATCH);
  const requests = userBatches.flatMap((userIds) =>
    windows.map((window) => ({
      ...args,
      userIds,
      dateStart: window.start,
      dateEnd: window.end,
    })),
  );
  if (requests.length === 1) return requestAnalytics(client, requests[0] as AnalyticsQueryArgs);

  let merged: Record<string, unknown> | null = null;
  for (const request of requests) {
    const report = await requestAnalytics(client, request);
    const rows = reportRows(report);
    if (rows === null) {
      throw new Error("Training summary returned an unexpected batched report shape.");
    }
    if (merged === null) {
      merged = { ...(report as Record<string, unknown>), rows: [...rows] };
    } else {
      (merged.rows as unknown[]).push(...rows);
    }
  }
  return merged;
}

/**
 * Resolve a team's roster to athlete user ids. `/v5/athletes` is the org-wide roster and the only
 * place per-team membership lives (each row's `groups` holds the team/group ids it belongs to);
 * there is no per-team roster endpoint. Returns the ids of athletes whose `groups` include the
 * given id, matched as a string. Throws when the roster fetch fails.
 */
export async function fetchTeamAthleteIds(
  client: TrainHeroicClient,
  teamId: number,
): Promise<number[]> {
  const res = await client.request<unknown>("GET", "/v5/athletes");
  if (!res.ok) throw new Error(`List athletes failed (HTTP ${res.status}).`);
  const rows = Array.isArray(res.data) ? res.data : [];
  const want = String(teamId);
  const ids: number[] = [];
  for (const row of rows) {
    if (row === null || typeof row !== "object") continue;
    const rec = row as { id?: number | string; groups?: unknown };
    const groups = Array.isArray(rec.groups) ? rec.groups.map((g) => String(g)) : [];
    if (!groups.includes(want)) continue;
    const id = typeof rec.id === "string" ? Number(rec.id) : rec.id;
    if (typeof id === "number" && Number.isFinite(id)) ids.push(id);
  }
  return ids;
}

/** One row of the `training-summary-athlete` report — a single logged session. */
type TrainingSummaryRow = {
  user_id?: number | string;
  name_first?: string;
  name_last?: string;
  date_completed?: string;
  reps?: number | string;
  volume?: number | string;
};

function toNum(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : 0;
}

/**
 * Team-wide training volume over an inclusive date window. The `training-summary-athlete`
 * analytics report returns one row per logged session across all `athleteIds`; `queryAnalytics`
 * splits oversized requests and merges those rows before this function groups them by athlete,
 * sums volume/reps, counts sessions, and rolls the athletes up into a team total. Athletes who
 * logged nothing in range simply have no rows and are omitted. The windowed counterpart to the
 * all-time `fetchRosterActivity` snapshot, which has no date range.
 */
export async function teamVolume(
  client: TrainHeroicClient,
  args: { athleteIds: readonly number[]; dateStart: string; dateEnd: string },
): Promise<TeamVolumeReport> {
  if (args.athleteIds.length === 0) throw new Error("teamVolume needs at least one athleteId.");
  const report = await queryAnalytics(client, {
    metric: "training-summary-athlete",
    userIds: args.athleteIds,
    dateStart: args.dateStart,
    dateEnd: args.dateEnd,
  });
  const rows: TrainingSummaryRow[] =
    report !== null &&
    typeof report === "object" &&
    Array.isArray((report as { rows?: unknown }).rows)
      ? (report as { rows: TrainingSummaryRow[] }).rows
      : [];

  const byAthlete = new Map<number, TeamVolumeAthlete>();
  for (const row of rows) {
    const athleteId = toNum(row.user_id);
    if (athleteId === 0) continue;
    const date = typeof row.date_completed === "string" ? row.date_completed.slice(0, 10) : null;
    const name =
      [row.name_first, row.name_last].filter((s) => typeof s === "string" && s !== "").join(" ") ||
      null;
    const existing = byAthlete.get(athleteId);
    if (existing) {
      existing.sessions += 1;
      existing.reps += toNum(row.reps);
      existing.volume += toNum(row.volume);
      if (date !== null) {
        if (existing.firstLoggedDate === null || date < existing.firstLoggedDate)
          existing.firstLoggedDate = date;
        if (existing.lastLoggedDate === null || date > existing.lastLoggedDate)
          existing.lastLoggedDate = date;
      }
    } else {
      byAthlete.set(athleteId, {
        athleteId,
        name,
        sessions: 1,
        reps: toNum(row.reps),
        volume: toNum(row.volume),
        firstLoggedDate: date,
        lastLoggedDate: date,
      });
    }
  }

  const athletes = [...byAthlete.values()].sort((a, b) => b.volume - a.volume);
  const totals = athletes.reduce(
    (acc, a) => ({
      athletes: acc.athletes + 1,
      sessions: acc.sessions + a.sessions,
      reps: acc.reps + a.reps,
      volume: acc.volume + a.volume,
    }),
    { athletes: 0, sessions: 0, reps: 0, volume: 0 },
  );

  return { window: { start: args.dateStart, end: args.dateEnd }, athletes, totals };
}

/** Create a reusable session template in the coach library (`POST /v5/sessions/template`). */
export async function createSessionTemplate(
  client: TrainHeroicClient,
  args: SessionTemplateCreate,
): Promise<Record<string, unknown>> {
  const title = args.title.trim();
  if (title === "") throw new Error("Session template title must not be blank.");
  const res = await client.request("POST", "/v5/sessions/template", {
    body: definedProps({ title, instruction: args.instruction }),
  });
  if (!res.ok) {
    const detail = typeof res.data === "string" ? res.data : JSON.stringify(res.data);
    throw new Error(`Session template create failed (HTTP ${res.status}): ${detail}`);
  }
  if (!isRecord(res.data) || coerceInt(res.data.id) === null) {
    throw new Error("Session template create response is missing an id.");
  }
  return res.data;
}

/**
 * Copy an existing calendar session, with its blocks and exercises, into the coach's session
 * library as a new template
 * (`POST /2.0/coach/calendar/programWorkout/saveWorkoutAsTemplate/{workoutId}`). The path takes
 * the session's workout id and the body's `id` takes its programWorkout id (pwId), which is what
 * the coach web app sends. TrainHeroic answers HTTP 500 when the body is missing, when the body
 * has no `id`, or when the two ids are swapped.
 */
export async function saveSessionAsTemplate(
  client: TrainHeroicClient,
  args: SessionSaveAsTemplate,
): Promise<Record<string, unknown>> {
  const title = args.title.trim();
  if (title === "") throw new Error("Session template title must not be blank.");
  const res = await client.request(
    "POST",
    `/2.0/coach/calendar/programWorkout/saveWorkoutAsTemplate/${args.workoutId}`,
    { body: { id: args.pwId, title } },
  );
  if (!res.ok) {
    const message = trainHeroicApiErrorMessage(
      `Saving session ${args.pwId} (workout ${args.workoutId}) as a template`,
      res.status,
      res.data,
    );
    throw new Error(
      withHint(
        message,
        "Check that workoutId and pwId belong to the same session; a session read-back " +
          "returns both.",
      ),
    );
  }
  if (!isRecord(res.data) || coerceInt(res.data.id) === null) {
    throw new Error("Session template save response is missing an id.");
  }
  return res.data;
}

/** First page of the coach session-template library (`GET /1.0/coach/workouts`). */
export const SESSION_TEMPLATES_LIST_PATH = "/1.0/coach/workouts?page=1&pageSize=50";
