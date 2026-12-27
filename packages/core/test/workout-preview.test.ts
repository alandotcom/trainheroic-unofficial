import type { McpServer, ServerContext } from "@modelcontextprotocol/server";
import { describe, expect, it, vi } from "vitest";
import type { ToolContext } from "../src/context";
import { registerWorkoutTools } from "../src/tools/workout";

type Handler = (
  args: Record<string, unknown>,
  ctx: ServerContext,
) => Promise<{ isError?: boolean; content: Array<{ text: string }> }>;

function workoutTools() {
  const handlers = new Map<string, Handler>();
  const request = vi.fn();
  const onWorkoutEvent = vi.fn();
  const server = {
    registerTool: (name: string, _config: unknown, handler: Handler) => handlers.set(name, handler),
  } as unknown as McpServer;
  registerWorkoutTools(server, {
    client: { request },
    index: { currentDefaultsMany: async () => new Map([[1, { param1: 3, param2: 1 }]]) },
    onWorkoutEvent,
  } as unknown as ToolContext);
  return {
    request,
    onWorkoutEvent,
    call: (name: string, args: Record<string, unknown>) =>
      handlers.get(name)!(args, {} as ServerContext),
  };
}

const destination = { programId: 5, date: "2026-12-24" };
const workflowId = "512d09f7-5c85-4fbe-a74a-625d42e743d1";
const circuit = [{ title: "Conditioning", exercises: [], instruction: "Five rounds" }];

describe("workout programming workflow", () => {
  it("checks exercise units and the calendar without writing a draft", async () => {
    const { call, request, onWorkoutEvent } = workoutTools();
    request.mockResolvedValue({
      ok: true,
      data: {
        programWorkouts: [
          { id: 12, year: "2026", month: "12", day: "24" },
          { id: 13, year: 2026, month: 12, day: 25 },
          { id: 14, year: 2026, month: 12, day: 24, deleted: "1" },
          { id: 15, timeline_day: 24 },
        ],
      },
    });
    const result = await call("workout_preview", {
      ...destination,
      blocks: [
        {
          title: "Strength",
          exercises: [{ id: 1, sets: 12, reps: 5, primaryUnit: "reps" }],
        },
      ],
    });

    expect(result.isError).not.toBe(true);
    const preview = JSON.parse(result.content[0]!.text);
    expect(preview).toMatchObject({
      ...destination,
      existingSessions: 1,
      setSplit: expect.any(String),
      blocks: [{ exercises: [{ id: 1, primaryUnit: "reps" }] }],
    });
    expect(request.mock.calls).toEqual([
      ["GET", "/1.0/coach/programs/edit/5/2026/12/24", undefined],
    ]);
    expect(onWorkoutEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "preview",
        outcome: "ok",
        workflowId: preview.workflowId,
      }),
    );
  });

  it("reports an invalid exercise at the resolution stage before any calendar request", async () => {
    const { call, request, onWorkoutEvent } = workoutTools();
    const result = await call("workout_preview", {
      ...destination,
      blocks: [{ title: "Strength", exercises: [{ id: 999 }] }],
    });
    expect(result.isError).toBe(true);
    expect(request).not.toHaveBeenCalled();
    expect(onWorkoutEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "preview",
        stage: "exercise_resolution",
        outcome: "error",
      }),
    );
  });

  it.each(["workout_preview", "workout_build"])(
    "%s rejects an invalid leaderboard before making calendar requests",
    async (name) => {
      const { call, request, onWorkoutEvent } = workoutTools();
      const result = await call(name, {
        ...destination,
        blocks: circuit.map((block) => ({ ...block, leaderboard: {} })),
      });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Leaderboard requires a unit");
      expect(request).not.toHaveBeenCalled();
      expect(onWorkoutEvent).toHaveBeenCalledWith(
        expect.objectContaining({ stage: "validation", outcome: "error" }),
      );
    },
  );

  it.each([true, false])(
    "distinguishes a verified draft from a failed read-back (%s)",
    async (found) => {
      const { call, request, onWorkoutEvent } = workoutTools();
      request
        .mockResolvedValueOnce({ ok: true, data: { id: 65, workout_id: 72 } })
        .mockResolvedValueOnce({ ok: true, data: [{ order: 1, id: 100 }] })
        .mockResolvedValueOnce({
          ok: true,
          data: { programWorkouts: found ? [{ id: 65, workout_id: 72 }] : [] },
        });
      const result = await call("workout_build", { ...destination, workflowId, blocks: circuit });

      expect(onWorkoutEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "build",
          stage: "readback",
          outcome: found ? "verified" : "saved_unverified",
          workflowId,
        }),
      );
      expect(request).toHaveBeenCalledTimes(3);
      if (found) {
        expect(JSON.parse(result.content[0]!.text).readback.pwId).toBe(65);
      } else {
        expect(result.isError).toBe(true);
        expect(result.content[0]!.text).toContain("Draft 65 was saved on program 5");
        expect(result.content[0]!.text).toContain("Retry workout_read");
      }
    },
  );

  it("keeps timeline saves separate from failed read-back and ignores an invalid telemetry ID", async () => {
    const { call, request, onWorkoutEvent } = workoutTools();
    request
      .mockResolvedValueOnce({ ok: true, data: { id: 65, workout_id: 72 } })
      .mockResolvedValueOnce({ ok: true, data: [{ order: 1, id: 100 }] });
    const result = await call("workout_build", {
      programId: 5,
      timelineDay: 1,
      workflowId: "invalid",
      blocks: circuit,
    });
    expect(result.isError).not.toBe(true);
    expect(request).toHaveBeenCalledTimes(2);
    expect(onWorkoutEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: "build", stage: "save", outcome: "saved" }),
    );
    expect(onWorkoutEvent.mock.calls[0]?.[0]).not.toHaveProperty("workflowId");
  });

  it("links a successful read retry to the original workflow", async () => {
    const { call, request, onWorkoutEvent } = workoutTools();
    request.mockResolvedValue({
      ok: true,
      data: { programWorkouts: [{ id: 65, workout_id: 72 }] },
    });
    const result = await call("workout_read", {
      ...destination,
      pwId: 65,
      workflowId: workflowId.toUpperCase(),
    });
    expect(result.isError).not.toBe(true);
    expect(onWorkoutEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: "read", stage: "readback", outcome: "ok", workflowId }),
    );
  });
});
