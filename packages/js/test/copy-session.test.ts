import { afterEach, describe, expect, it, vi } from "vitest";
import { TrainHeroicClient } from "../src/client";
import { copySession } from "../src/coach";

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("copySession", () => {
  it("sends the explicit null timeline destination required for a date copy", async () => {
    let body: unknown;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith("/auth")) return json({ id: 1, session_id: "s" });
        if (url.endsWith("/2.0/coach/calendar/copyProgramWorkout")) {
          body = JSON.parse(String(init?.body));
          return json({ id: 30 });
        }
        return json({});
      }),
    );

    await copySession(new TrainHeroicClient("a@b.com", "pw"), {
      toProgramId: 5064867,
      pwId: 155564797,
      toDate: "2026-9-12",
    });

    expect(body).toEqual({
      toProgramId: 5064867,
      pwId: 155564797,
      toDate: {
        date: "2026-09-12",
        day: 12,
        month: 9,
        year: 2026,
        dayOfWeek: 6,
        isToday: false,
      },
      toTimelineDate: null,
    });
  });

  it("keeps a 401 that survives re-login out of HTTP error telemetry", async () => {
    const onHttpError = vi.fn();
    const transport = vi.fn(async (url: string) =>
      url.endsWith("/auth") ? json({ id: 1, session_id: "s2" }) : json({ error: "denied" }, 401),
    );
    const client = new TrainHeroicClient("a@b.com", "pw", "s1", { onHttpError, transport });

    await expect(
      copySession(client, { toProgramId: 1, pwId: 2, toDate: "2026-9-12" }),
    ).rejects.toThrow(/HTTP 401.*not a coach-writable calendar/u);
    // The client still re-logs in once before treating the 401 as final.
    expect(transport.mock.calls.filter(([url]) => url.endsWith("/auth"))).toHaveLength(1);
    expect(onHttpError).not.toHaveBeenCalled();
  });

  it("still reports other HTTP failures to HTTP error telemetry", async () => {
    const onHttpError = vi.fn();
    const client = new TrainHeroicClient("a@b.com", "pw", "s1", {
      onHttpError,
      transport: vi.fn(async () => json({ message: "Server Error" }, 500)),
    });

    await expect(
      copySession(client, { toProgramId: 1, pwId: 2, toDate: "2026-9-12" }),
    ).rejects.toThrow(/HTTP 500/u);
    expect(onHttpError).toHaveBeenCalledOnce();
  });
});
