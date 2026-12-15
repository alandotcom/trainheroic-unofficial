import {
  TrainHeroicUnavailableError,
  isTrainHeroicUnavailableStatus,
  notifyHttpError,
} from "./http-error";
import type { TrainHeroicHttpErrorHandler } from "./http-error";
import { defaultTrainHeroicTransport } from "./transport";
import type { TrainHeroicTransport } from "./transport";

const DEFAULT_AUTH_URL = "https://apis.trainheroic.com/auth";

/**
 * The login endpoint, allowing an env override so a test harness can authenticate against a local
 * fake backend. Precedence: an explicit `TH_AUTH_URL`, else `${TH_APIS_BASE}/auth` (login lives on
 * the apis host, so it follows that base), else the real endpoint. Read via `globalThis.process`
 * (no `import process`) to keep this module workerd-safe, and per call so a child-env override wins.
 */
function authUrl(): string {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  if (env?.TH_AUTH_URL && env.TH_AUTH_URL.length > 0) return env.TH_AUTH_URL;
  const apis = env?.TH_APIS_BASE;
  if (apis && apis.length > 0) return `${apis.replace(/\/$/, "")}/auth`;
  return DEFAULT_AUTH_URL;
}

export type TrainHeroicSession = {
  thUserId: number;
  sessionId: string;
  scope: string;
  role: string;
};

type AuthResponse = {
  id?: number;
  session_id?: string;
  scope?: string;
  role?: string;
};

export type LoginOptions = {
  /**
   * Called for every non-2xx login response except a credential rejection (HTTP 401 or 403);
   * callback failures never change the result.
   */
  onHttpError?: TrainHeroicHttpErrorHandler;
  /** Override HTTP dispatch while retaining the SDK's request and response behavior. */
  transport?: TrainHeroicTransport;
};

/**
 * The outcome of one login attempt: the session, or why there is none. `status` is the HTTP status
 * TrainHeroic rejected the login with, or null when a 2xx response carried no usable session.
 */
export type TrainHeroicLoginAttempt =
  | { session: TrainHeroicSession }
  | { session: null; status: number | null };

/**
 * True for the statuses TrainHeroic's login endpoint answers wrong credentials with. The hosted
 * login form sees these whenever someone mistypes a password, and a saved login sees them after
 * the TrainHeroic password changes.
 */
export function isTrainHeroicCredentialRejection(status: number): boolean {
  return status === 401 || status === 403;
}

/**
 * Authenticate against TrainHeroic. Returns the session bundle, or null when TrainHeroic
 * rejects the login. Throws `TrainHeroicUnavailableError` when TrainHeroic is unreachable (an
 * outage status such as a Cloudflare 522), so callers can tell the user to retry later.
 * TrainHeroic returns only { id, scope, role, session_id } (verified in
 * the Phase 0 spike: no refresh_token, no api_token, no TTL). The 48-char session_id
 * is sent as the `session-token` header and works against both API hosts.
 */
export async function loginTrainHeroic(
  email: string,
  password: string,
  options: LoginOptions = {},
): Promise<TrainHeroicSession | null> {
  return (await attemptTrainHeroicLogin(email, password, options)).session;
}

/**
 * `loginTrainHeroic` with the reason a login produced no session, so a caller can tell rejected
 * credentials (see `isTrainHeroicCredentialRejection`) from a TrainHeroic failure. A credential
 * rejection is a normal answer to a wrong or changed password, so it does not reach
 * `options.onHttpError`; every other non-2xx response does.
 */
export async function attemptTrainHeroicLogin(
  email: string,
  password: string,
  options: LoginOptions = {},
): Promise<TrainHeroicLoginAttempt> {
  const url = authUrl();
  const res = await (options.transport ?? defaultTrainHeroicTransport)(url, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
    },
    body: new URLSearchParams({ email, password }).toString(),
  });

  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    if (!isTrainHeroicCredentialRejection(res.status)) {
      notifyHttpError(options.onHttpError, "POST", url, res.status);
    }
    if (isTrainHeroicUnavailableStatus(res.status))
      throw new TrainHeroicUnavailableError(res.status);
    return { session: null, status: res.status };
  }

  const data = (await res.json().catch(() => null)) as AuthResponse | null;
  if (!data || typeof data.id !== "number" || !data.session_id) {
    return { session: null, status: null };
  }

  return {
    session: {
      thUserId: data.id,
      sessionId: data.session_id,
      scope: data.scope ?? "",
      role: data.role ?? "",
    },
  };
}
