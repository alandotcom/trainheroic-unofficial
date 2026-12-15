import { describe, expect, it, vi } from "vitest";
import { TrainHeroicClient } from "../src/client";
import { fetchTeam, updateTeam } from "../src/coach";

// Every API request answers `status` + `body`; every login (the client retries a 401 once after
// logging in again) gets a fresh session.
function client(status: number, body: string, onHttpError = vi.fn()): TrainHeroicClient {
  return new TrainHeroicClient("a@b.com", "pw", "live-session", {
    onHttpError,
    transport: vi.fn(async (url: string) =>
      url.endsWith("/auth")
        ? new Response(JSON.stringify({ id: 1, session_id: "fresh-session" }), { status: 200 })
        : new Response(body, { status }),
    ),
  });
}

describe("fetchTeam", () => {
  it("returns the team object", async () => {
    const team = { id: 5, title: "Varsity", group_program: 77 };
    expect(await fetchTeam(client(200, JSON.stringify(team)), 5)).toEqual(team);
  });

  it("explains a team id no team has without reporting it", async () => {
    const onHttpError = vi.fn();
    await expect(fetchTeam(client(404, "Team not found", onHttpError), 5254793)).rejects.toThrow(
      /Team 5254793 is not one of this coach's teams \(TrainHeroic answered HTTP 404/u,
    );
    expect(onHttpError).not.toHaveBeenCalled();
  });

  it("explains another coach's team without reporting it", async () => {
    const onHttpError = vi.fn();
    await expect(fetchTeam(client(401, "Unauthorized", onHttpError), 5000001)).rejects.toThrow(
      /Team 5000001 is not one of this coach's teams \(TrainHeroic answered HTTP 401/u,
    );
    expect(onHttpError).not.toHaveBeenCalled();
  });

  it("still reports any other failure", async () => {
    const onHttpError = vi.fn();
    await expect(
      fetchTeam(client(500, JSON.stringify({ message: "Server Error" }), onHttpError), 5),
    ).rejects.toThrow(/Team 5 failed \(HTTP 500\): Server Error/u);
    expect(onHttpError).toHaveBeenCalledOnce();
  });

  it("gives a team update that reads the current title the same explanation", async () => {
    await expect(
      updateTeam(client(404, "Team not found"), { teamId: 9, groupProgram: 3 }),
    ).rejects.toThrow(/Team 9 is not one of this coach's teams/u);
  });
});
