import { dateSpanDays } from "./date-window";

const MAX_REQUEST_KEYS = 50;
const MAX_RESPONSE_DEPTH = 4;
const MAX_RESPONSE_KEYS = 20;
const MAX_RESPONSE_ITEMS = 10;
const MAX_RESPONSE_NODES = 50;
const MAX_RESPONSE_STRING = 2_000;

const RESPONSE_DIAGNOSTIC_KEYS = new Set([
  "code",
  "detail",
  "details",
  "error",
  "error_code",
  "errors",
  "message",
  "reason",
  "status",
  "status_code",
  "success",
]);
const RESPONSE_CONTAINER_KEYS = new Set(["data", "received", "response", "result"]);
const RESPONSE_STATUS_KEYS = new Set(["status", "status_code"]);
const RESPONSE_BOOLEAN_KEYS = new Set(["success"]);
const PARAMETER_TYPES = new Set([0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 18]);

type JsonScalar = boolean | number | string | null;
type DiagnosticBudget = { nodes: number };

const MAX_REQUEST_ROWS = 10;
const MAX_REQUEST_ROW_KEYS = 80;
/** Exercise-row id and count fields, kept only below a bound no phone number or date reaches. */
const REQUEST_ROW_INTEGER_LIMITS: ReadonlyArray<readonly [string, number]> = [
  ["exercise_id", 1_000_000_000],
  ["order", 1_000],
  ["set_num", 1_000],
];
const PARAM_SLOT_KEY = /^param_([12])_data_\d+$/u;
const NUMERIC_TEXT = /^-?\d+(?:\.\d+)?$/u;

export type RequestBodySummary =
  | {
      type: "array";
      length: number;
      /**
       * One line per leading object row, for row-array writes such as
       * `saveWorkoutSetExercises`. Each line holds TrainHeroic ids, param type enums, counts,
       * and text lengths, never the text itself. The lines are strings because Sentry flattens
       * anything nested deeper than three levels in `extra`.
       */
      rows?: string[];
    }
  | {
      type: "object";
      keys: string[];
      values?: Record<string, JsonScalar>;
      arrayLengths?: Record<string, number>;
      dateSpanDays?: number;
    }
  | { type: "boolean" | "number" | "other" | "string" };

export type TrainHeroicHttpErrorDiagnostics = {
  requestBody?: unknown;
  responseBody?: unknown;
};

/** Keep provider diagnostics useful while removing common credentials and direct identifiers. */
function redactText(value: string): string {
  const bounded = value.slice(0, MAX_RESPONSE_STRING);
  const redacted = bounded
    .replace(
      /\bAuthorization(["']?\s*[:=]\s*)(?:"(?:\\(?:[\s\S]|$)|[^"\\])*(?:"|$)|'(?:\\(?:[\s\S]|$)|[^'\\])*(?:'|$)|[^"'\r\n,;&]+)/giu,
      (_match, separator: string) => `Authorization${separator}[Redacted]`,
    )
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/giu, "Bearer [Redacted]")
    .replace(
      /\b(password|passwd|secret|token|access[_-]?token|refresh[_-]?token|session(?:[_-]?(?:id|token))?|api[_-]?key|client[_-]?secret)(["']?\s*[:=]\s*)(?:"(?:\\(?:[\s\S]|$)|[^"\\])*(?:"|$)|'(?:\\(?:[\s\S]|$)|[^'\\])*(?:'|$)|[^"'\r\n,;&}\]]+)/giu,
      (_match, key: string, separator: string) => `${key}${separator}[Redacted]`,
    )
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/giu, "[Redacted email]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/gu, "[Redacted IP]")
    .replace(/\b\d{3}-\d{2}-\d{4}\b/gu, "[Redacted]")
    .replace(/\b(?:bearer\s+)?[a-f0-9]{32,}\b/giu, "[Redacted]");
  return value.length <= MAX_RESPONSE_STRING ? redacted : `${redacted}…[truncated]`;
}

function safeFieldName(key: string): string {
  if (key === "__proto__" || key === "constructor" || key === "prototype") {
    return "[Redacted key]";
  }
  if (!/^[A-Za-z_][A-Za-z0-9_.-]{0,79}$/.test(key)) return "[Redacted key]";
  return key;
}

function boundedEntries(object: Record<string, unknown>, limit: number): [string, unknown][] {
  const entries: [string, unknown][] = [];
  for (const key of Object.keys(object)) {
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    entries.push([key, descriptor && "value" in descriptor ? descriptor.value : undefined]);
    if (entries.length >= limit) break;
  }
  return entries;
}

function safeRequestValue(key: string, value: unknown): JsonScalar | undefined {
  if (key === "is_circuit" && typeof value === "boolean") return value;
  if (
    ["param_1_type", "param_2_type"].includes(key) &&
    typeof value === "number" &&
    PARAMETER_TYPES.has(value)
  ) {
    return value;
  }
  return undefined;
}

function boundedInteger(value: unknown, limit: number): number | undefined {
  const parsed =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isSafeInteger(parsed) && parsed >= 0 && parsed < limit ? parsed : undefined;
}

/** How many of one param side's set slots are filled, how many are not plain numbers, and the longest. */
function slotSummary(values: readonly unknown[]): string {
  const filled = values
    .map((value) => (typeof value === "number" ? String(value) : value))
    .filter((value): value is string => typeof value === "string" && value !== "");
  const nonNumeric = filled.filter((value) => !NUMERIC_TEXT.test(value.trim())).length;
  const longest = filled.reduce((max, value) => Math.max(max, value.length), 0);
  return `${filled.length} filled (${nonNumeric} non-numeric, longest ${longest})`;
}

/**
 * Describe one request row without its text: ids and counts under a bound, documented param type
 * enums, whether it updates an existing row, how its set slots are filled, and the length of its
 * title and instruction. Returns undefined for a row that is not a plain object.
 */
function requestRowSummary(row: unknown): string | undefined {
  if (!row || typeof row !== "object" || Array.isArray(row)) return undefined;
  const byKey = new Map(boundedEntries(row as Record<string, unknown>, MAX_REQUEST_ROW_KEYS));
  const parts: string[] = [];
  for (const [key, limit] of REQUEST_ROW_INTEGER_LIMITS) {
    const value = boundedInteger(byKey.get(key), limit);
    if (value !== undefined) parts.push(`${key} ${value}`);
  }
  // An `id` marks a save that updates an existing row rather than inserting one.
  if (byKey.has("id")) parts.push("has id");
  for (const key of ["param_1_type", "param_2_type"]) {
    const value = safeRequestValue(key, byKey.get(key));
    if (value !== undefined) parts.push(`${key} ${String(value)}`);
  }
  const slots: Record<string, unknown[]> = { "1": [], "2": [] };
  for (const [key, value] of byKey) {
    const side = PARAM_SLOT_KEY.exec(key)?.[1];
    if (side !== undefined) slots[side]?.push(value);
  }
  for (const side of ["1", "2"]) {
    const values = slots[side] ?? [];
    if (values.length > 0) parts.push(`param_${side} ${slotSummary(values)}`);
  }
  for (const key of ["title", "instruction"]) {
    const value = byKey.get(key);
    if (typeof value === "string") parts.push(`${key} ${value.length} chars`);
  }
  return parts.join(", ");
}

function requestBodySummary(body: unknown): RequestBodySummary {
  if (Array.isArray(body)) {
    // Read elements through their descriptors so an accessor element is never invoked.
    const rows = Array.from({ length: Math.min(body.length, MAX_REQUEST_ROWS) }, (_, index) => {
      const descriptor = Object.getOwnPropertyDescriptor(body, index);
      return descriptor && "value" in descriptor ? descriptor.value : undefined;
    })
      .map((row) => requestRowSummary(row))
      .filter((row): row is string => row !== undefined && row !== "");
    return rows.length > 0
      ? { type: "array", length: body.length, rows }
      : { type: "array", length: body.length };
  }
  if (body && typeof body === "object") {
    const entries = boundedEntries(body as Record<string, unknown>, MAX_REQUEST_KEYS).sort(
      ([left], [right]) => left.localeCompare(right),
    );
    const keys = entries.map(([key]) => safeFieldName(key));
    const values: Record<string, JsonScalar> = {};
    const arrayLengths: Record<string, number> = {};
    for (const [key, value] of entries) {
      const safeValue = safeRequestValue(key, value);
      if (safeValue !== undefined) values[safeFieldName(key)] = safeValue;
      if (Array.isArray(value)) arrayLengths[safeFieldName(key)] = value.length;
    }
    const byKey = new Map(entries);
    const dateStart = byKey.get("date_start");
    const dateEnd = byKey.get("date_end");
    const span =
      typeof dateStart === "string" && typeof dateEnd === "string"
        ? dateSpanDays(dateStart, dateEnd)
        : null;
    return {
      type: "object",
      keys,
      ...(Object.keys(values).length > 0 ? { values } : {}),
      ...(Object.keys(arrayLengths).length > 0 ? { arrayLengths } : {}),
      ...(span === null ? {} : { dateSpanDays: span }),
    };
  }
  const primitive = typeof body;
  return primitive === "boolean" || primitive === "number" || primitive === "string"
    ? { type: primitive }
    : { type: "other" };
}

function sanitizedDiagnosticValue(
  value: unknown,
  depth: number,
  budget: DiagnosticBudget,
  field?: string,
): unknown {
  if (budget.nodes <= 0) return "[Truncated]";
  budget.nodes -= 1;
  if (value === null) return null;
  if (typeof value === "boolean") {
    return field && RESPONSE_BOOLEAN_KEYS.has(field) ? value : "[Redacted]";
  }
  if (typeof value === "number") {
    return field &&
      RESPONSE_STATUS_KEYS.has(field) &&
      Number.isInteger(value) &&
      value >= 100 &&
      value <= 599
      ? value
      : "[Redacted]";
  }
  if (typeof value === "string") return redactText(value);
  if (depth >= MAX_RESPONSE_DEPTH) return "[Truncated]";
  if (Array.isArray(value)) {
    const result: unknown[] = [];
    for (const item of value.slice(0, MAX_RESPONSE_ITEMS)) {
      if (budget.nodes <= 0) {
        result.push("[Truncated]");
        break;
      }
      result.push(sanitizedDiagnosticValue(item, depth + 1, budget));
    }
    return result;
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, item] of boundedEntries(value as Record<string, unknown>, MAX_RESPONSE_KEYS)) {
      if (budget.nodes <= 0) {
        result.truncated = "[Truncated]";
        break;
      }
      const safeKey = safeFieldName(key);
      const safeValue = safeRequestValue(key, item);
      if (RESPONSE_DIAGNOSTIC_KEYS.has(key)) {
        result[safeKey] = sanitizedDiagnosticValue(item, depth + 1, budget, key);
      } else if (RESPONSE_CONTAINER_KEYS.has(key) && item && typeof item === "object") {
        result[safeKey] = sanitizedDiagnosticValue(item, depth + 1, budget);
      } else if (safeValue !== undefined) {
        budget.nodes -= 1;
        result[safeKey] = safeValue;
      }
    }
    return result;
  }
  return `[${typeof value}]`;
}

function responseBodyDiagnostics(body: unknown, budget?: DiagnosticBudget, depth = 0): unknown {
  const activeBudget = budget ?? { nodes: MAX_RESPONSE_NODES };
  if (activeBudget.nodes <= 0 || depth >= MAX_RESPONSE_DEPTH) return "[Truncated]";
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return sanitizedDiagnosticValue(body, depth, activeBudget);
  }

  const object = body as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, value] of boundedEntries(object, MAX_RESPONSE_KEYS)) {
    if (activeBudget.nodes <= 0) {
      result.truncated = "[Truncated]";
      break;
    }
    if (RESPONSE_DIAGNOSTIC_KEYS.has(key)) {
      result[safeFieldName(key)] = sanitizedDiagnosticValue(value, depth + 1, activeBudget, key);
      continue;
    }
    if (RESPONSE_CONTAINER_KEYS.has(key) && value && typeof value === "object") {
      activeBudget.nodes -= 1;
      const nested = responseBodyDiagnostics(value, activeBudget, depth + 1);
      if (
        nested === "[Truncated]" ||
        (nested && typeof nested === "object" && Object.keys(nested).length > 0)
      ) {
        result[safeFieldName(key)] = nested;
      }
    }
  }

  if (Object.keys(result).length > 0) return result;
  return { type: "object" };
}

export function parseResponseText(text: string): unknown {
  if (text.length === 0) return text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function safeRequestBodySummary(body: unknown): RequestBodySummary {
  try {
    return requestBodySummary(body);
  } catch {
    return { type: "other" };
  }
}

function safeResponseBodyDiagnostics(body: unknown): unknown {
  try {
    return responseBodyDiagnostics(body);
  } catch {
    return "[Unavailable]";
  }
}

/** Format a bounded provider diagnostic for an in-band tool or SDK error. */
export function trainHeroicApiErrorMessage(
  label: string,
  status: number,
  responseBody: unknown,
): string {
  const diagnostic = safeResponseBodyDiagnostics(responseBody);
  const detail =
    diagnostic && typeof diagnostic === "object" && !Array.isArray(diagnostic)
      ? typeof (diagnostic as Record<string, unknown>).message === "string"
        ? ((diagnostic as Record<string, unknown>).message as string)
        : JSON.stringify(diagnostic)
      : typeof diagnostic === "string"
        ? diagnostic
        : JSON.stringify(diagnostic);
  return detail && detail !== '{"type":"object"}'
    ? `${label} failed (HTTP ${status}): ${detail}`
    : `${label} failed (HTTP ${status}).`;
}

/** A final non-2xx response plus bounded, telemetry-safe request and response diagnostics. */
export class TrainHeroicHttpError extends Error {
  override readonly name = "TrainHeroicHttpError";
  readonly method: string;
  readonly status: number;
  readonly host: string;
  readonly requestBody: RequestBodySummary | undefined;
  readonly responseBody: unknown;

  constructor(
    method: string,
    url: string,
    status: number,
    diagnostics: TrainHeroicHttpErrorDiagnostics = {},
  ) {
    const parsed = new URL(url);
    const normalizedMethod = method.toUpperCase();
    super(`TrainHeroic ${normalizedMethod} request failed with HTTP ${status}`);
    this.method = normalizedMethod;
    this.status = status;
    this.host = parsed.host;
    this.requestBody =
      diagnostics.requestBody === undefined
        ? undefined
        : safeRequestBodySummary(diagnostics.requestBody);
    this.responseBody =
      diagnostics.responseBody === undefined
        ? undefined
        : safeResponseBodyDiagnostics(diagnostics.responseBody);
  }
}

/**
 * True for statuses that mean TrainHeroic's servers could not be reached or did not answer: a
 * gateway failure (502, 503, 504) or a Cloudflare edge error (520-530). TrainHeroic sits behind
 * Cloudflare, so a 522 means the edge timed out connecting to TrainHeroic's origin. These describe
 * an upstream outage, so the same request can succeed when retried later.
 */
export function isTrainHeroicUnavailableStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504 || (status >= 520 && status <= 530);
}

/**
 * Thrown when TrainHeroic answers with an outage status (see `isTrainHeroicUnavailableStatus`).
 * The message tells the reader to retry later, so a model relaying it does not ask the user to
 * re-check credentials that are fine.
 */
export class TrainHeroicUnavailableError extends Error {
  override readonly name = "TrainHeroicUnavailableError";
  readonly status: number;

  constructor(status: number) {
    super(`TrainHeroic is not responding right now (HTTP ${status}). Try again in a few minutes.`);
    this.status = status;
  }
}

export type TrainHeroicHttpErrorHandler = (error: TrainHeroicHttpError) => void | PromiseLike<void>;

/** Call observability hooks without allowing them to change SDK behavior. */
export function notifyHttpError(
  handler: TrainHeroicHttpErrorHandler | undefined,
  method: string,
  url: string,
  status: number,
  diagnostics: TrainHeroicHttpErrorDiagnostics = {},
): void {
  if (!handler) return;
  try {
    void Promise.resolve(handler(new TrainHeroicHttpError(method, url, status, diagnostics))).catch(
      () => {},
    );
  } catch {
    // Telemetry must never change the API result or hide the upstream response.
  }
}
