import { afterEach, describe, expect, it, vi } from "vitest";
import { TrainHeroicClient } from "../src/client";
import {
  CoachMonthSummaryError,
  fetchCoachAthleteCalendar,
  fetchCoachAthleteCalendarSummary,
  fetchCoachAthleteTeamCalendar,
  fetchCoachAthleteWorkouts,
  resolveBuildProgramId,
} from "../src/coach-athlete-calendar";

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchCoachAthleteCalendar", () => {
  it("GETs /v5/calendars/athletes/{id}?year=&month= and returns programId", async () => {
    let calledUrl = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("/auth")) return json({ id: 1, session_id: "s" });
        calledUrl = url;
        return json({
          id: 5060391,
          title: "[Demo] Sarah Anderson",
          type: 5,
          group_id: 5024764,
        });
      }),
    );
    const cal = await fetchCoachAthleteCalendar(
      new TrainHeroicClient("a@b.com", "pw"),
      2897391,
      2026,
      8,
    );
    expect(calledUrl).toContain("/v5/calendars/athletes/2897391?year=2026&month=8");
    expect(cal).toEqual({
      programId: 5060391,
      title: "[Demo] Sarah Anderson",
      type: 5,
      groupId: 5024764,
    });
  });

  it("throws on HTTP error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("/auth")) return json({ id: 1, session_id: "s" });
        return json("Invalid parameters", 400);
      }),
    );
    await expect(
      fetchCoachAthleteCalendar(new TrainHeroicClient("a@b.com", "pw"), 1, 2026, 8),
    ).rejects.toThrow(/HTTP 400/u);
  });
});

describe("resolveBuildProgramId", () => {
  it("returns programId when given explicitly", async () => {
    const id = await resolveBuildProgramId(new TrainHeroicClient("a@b.com", "pw"), {
      programId: 42,
    });
    expect(id).toBe(42);
  });

  it("rejects both programId and athleteId", async () => {
    await expect(
      resolveBuildProgramId(new TrainHeroicClient("a@b.com", "pw"), {
        programId: 1,
        athleteId: 2,
      }),
    ).rejects.toThrow(/not both/u);
  });

  it("rejects neither", async () => {
    await expect(resolveBuildProgramId(new TrainHeroicClient("a@b.com", "pw"), {})).rejects.toThrow(
      /Provide programId/u,
    );
  });

  it("resolves athleteId via calendar fetch", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("/auth")) return json({ id: 1, session_id: "s" });
        return json({ id: 5060391, title: "Sarah", type: 5, group_id: 1 });
      }),
    );
    const id = await resolveBuildProgramId(new TrainHeroicClient("a@b.com", "pw"), {
      athleteId: 2897391,
      date: "2026-8-26",
    });
    expect(id).toBe(5060391);
  });
});

describe("fetchCoachAthleteWorkouts", () => {
  function telemetryClient(response: Response, onHttpError: () => void): TrainHeroicClient {
    return new TrainHeroicClient("a@b.com", "pw", "live-session", {
      onHttpError,
      transport: vi.fn(async () => response),
    });
  }

  it("explains an athlete id outside the roster and keeps it out of HTTP error telemetry", async () => {
    const onHttpError = vi.fn();
    const notFound = new Response("Athlete not found", { status: 404 });
    await expect(
      fetchCoachAthleteWorkouts(
        telemetryClient(notFound, onHttpError),
        999,
        "2026-12-01",
        "2026-12-02",
      ),
    ).rejects.toThrow(/Athlete 999 is not on this coach's roster/u);
    expect(onHttpError).not.toHaveBeenCalled();
  });

  it("still reports a 404 with any other body to HTTP error telemetry", async () => {
    const onHttpError = vi.fn();
    await expect(
      fetchCoachAthleteWorkouts(
        telemetryClient(json({ message: "Server Error" }, 404), onHttpError),
        7,
        "2026-12-01",
        "2026-12-02",
      ),
    ).rejects.toThrow(/HTTP 404/u);
    expect(onHttpError).toHaveBeenCalledOnce();
  });
});

describe("coach reads of an athlete off the roster", () => {
  // Every coach read of one athlete, so each is held to the same off-roster behavior.
  const reads = {
    "date-range workouts": (c: TrainHeroicClient) =>
      fetchCoachAthleteWorkouts(c, 2557207, "2026-12-01", "2026-12-02"),
    "individual calendar": (c: TrainHeroicClient) =>
      fetchCoachAthleteCalendar(c, 2557207, 2026, 12),
    "coach-athlete team calendar": (c: TrainHeroicClient) =>
      fetchCoachAthleteTeamCalendar(c, 2557207),
  };

  // TrainHeroic answers an existing user outside the roster with a 401 even after the client logs
  // in again, so the fake answers every API request with `body` and every login with a session.
  function client(status: number, body: string, onHttpError: () => void): TrainHeroicClient {
    return new TrainHeroicClient("a@b.com", "pw", "live-session", {
      onHttpError,
      transport: vi.fn(async (url: string) =>
        url.endsWith("/auth")
          ? json({ id: 1, session_id: "fresh-session" })
          : new Response(body, { status }),
      ),
    });
  }

  for (const [name, read] of Object.entries(reads)) {
    it(`${name}: explains a 401 for an existing user off the roster without reporting it`, async () => {
      const onHttpError = vi.fn();
      await expect(
        read(
          client(
            401,
            "Unauthorized: Not authorized to view programming for this user",
            onHttpError,
          ),
        ),
      ).rejects.toThrow(
        /Athlete 2557207 is not on this coach's roster \(TrainHeroic answered HTTP 401/u,
      );
      expect(onHttpError).not.toHaveBeenCalled();
    });

    it(`${name}: explains a 404 for an id no user has without reporting it`, async () => {
      const onHttpError = vi.fn();
      await expect(read(client(404, "Athlete not found", onHttpError))).rejects.toThrow(
        /Athlete 2557207 is not on this coach's roster \(TrainHeroic answered HTTP 404/u,
      );
      expect(onHttpError).not.toHaveBeenCalled();
    });

    it(`${name}: still reports a 401 with any other body`, async () => {
      const onHttpError = vi.fn();
      await expect(read(client(401, "Session expired", onHttpError))).rejects.toThrow(/HTTP 401/u);
      expect(onHttpError).toHaveBeenCalledOnce();
    });
  }

  it("returns the coach-athlete team calendar for a roster athlete", async () => {
    const calendar = { id: 9, title: "Team", athlete_id: 2557207, owner_user_id: 1, logo: null };
    const c = new TrainHeroicClient("a@b.com", "pw", "live-session", {
      transport: vi.fn(async () => json(calendar)),
    });
    expect(await fetchCoachAthleteTeamCalendar(c, 2557207)).toEqual(calendar);
  });
});

describe("fetchCoachAthleteCalendarSummary", () => {
  function client(response: Response): TrainHeroicClient {
    return new TrainHeroicClient("a@b.com", "pw", "live-session", {
      transport: vi.fn(async () => response),
    });
  }

  it("raises an HTTP 500 as a typed error that points at the date-range read", async () => {
    const read = fetchCoachAthleteCalendarSummary(
      client(json({ message: "Server Error" }, 500)),
      7,
      2026,
      6,
    );
    await expect(read).rejects.toBeInstanceOf(CoachMonthSummaryError);
    await expect(read).rejects.toMatchObject({ status: 500 });
    await expect(read).rejects.toThrow(
      /athlete 7 in 2026-06 failed \(HTTP 500\): Server Error\. .*date-range read/u,
    );
  });

  it("keeps the known HTTP 500 out of HTTP error telemetry", async () => {
    const onHttpError = vi.fn();
    const telemetryClient = new TrainHeroicClient("a@b.com", "pw", "live-session", {
      onHttpError,
      transport: vi.fn(async () => json({ message: "Server Error" }, 500)),
    });
    await expect(
      fetchCoachAthleteCalendarSummary(telemetryClient, 7, 2026, 6),
    ).rejects.toBeInstanceOf(CoachMonthSummaryError);
    expect(onHttpError).not.toHaveBeenCalled();
  });

  it("still reports other HTTP failures to HTTP error telemetry", async () => {
    const onHttpError = vi.fn();
    const telemetryClient = new TrainHeroicClient("a@b.com", "pw", "live-session", {
      onHttpError,
      transport: vi.fn(async () => json({ message: "Bad Gateway" }, 502)),
    });
    await expect(
      fetchCoachAthleteCalendarSummary(telemetryClient, 7, 2026, 6),
    ).rejects.toMatchObject({ status: 502 });
    expect(onHttpError).toHaveBeenCalledOnce();
  });

  it("reports a successful response that is not a row list as an unexpected shape", async () => {
    await expect(
      fetchCoachAthleteCalendarSummary(client(json({ unexpected: true })), 7, 2026, 11),
    ).rejects.toThrow(/athlete 7 in 2026-11 returned an unexpected response shape\./u);
  });
});
