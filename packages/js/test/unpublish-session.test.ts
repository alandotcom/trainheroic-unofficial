import { describe, expect, it, vi } from "vitest";
import { TrainHeroicClient } from "../src/client";
import { unpublishSession } from "../src/workout-session";

// Every unpublish request answers `status` + `body`; every login (the client retries a 401 once
// after logging in again) gets a fresh session. Records the unpublish URLs it was sent.
function client(status: number, body: string, onHttpError = vi.fn()) {
  const urls: string[] = [];
  const c = new TrainHeroicClient("a@b.com", "pw", "live-session", {
    onHttpError,
    transport: vi.fn(async (url: string) => {
      if (url.endsWith("/auth")) {
        return new Response(JSON.stringify({ id: 1, session_id: "fresh-session" }), {
          status: 200,
        });
      }
      urls.push(url);
      return new Response(body, { status });
    }),
  });
  return { c, urls };
}

describe("unpublishSession", () => {
  it("unpublishes the session by pwId", async () => {
    const { c, urls } = client(200, "true");
    expect(await unpublishSession(c, 164176631)).toBe(true);
    expect(urls).toEqual([
      expect.stringContaining("/2.0/coach/calendar/programWorkout/unPublish/164176631"),
    ]);
  });

  it("explains a session the coach cannot change without reporting it", async () => {
    const onHttpError = vi.fn();
    const { c } = client(401, "Unauthorized", onHttpError);
    await expect(unpublishSession(c, 164176631)).rejects.toThrow(
      /Session 164176631 is not a session this coach can unpublish.*pwId/u,
    );
    expect(onHttpError).not.toHaveBeenCalled();
  });

  it("reports a 500 and says a pwId no session has causes it", async () => {
    const onHttpError = vi.fn();
    const { c } = client(500, JSON.stringify({ message: "Server Error" }), onHttpError);
    await expect(unpublishSession(c, 99999999999)).rejects.toThrow(
      /HTTP 500\): Server Error\. TrainHeroic answers HTTP 500 when no session has this pwId/u,
    );
    expect(onHttpError).toHaveBeenCalledOnce();
  });
});
