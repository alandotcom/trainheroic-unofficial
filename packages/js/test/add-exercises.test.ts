import { describe, expect, it, vi } from "vitest";
import { TrainHeroicClient } from "../src/client";
import { addExercisesToWorkout } from "../src/athlete-set-write";

// A client with a live session whose every request gets `response`, plus the telemetry hook.
function client(response: () => Response, onHttpError: () => void): TrainHeroicClient {
  return new TrainHeroicClient("a@b.com", "pw", "live-session", {
    onHttpError,
    transport: vi.fn(async () => response()),
  });
}

const exercises = [
  { exerciseId: 11, order: 1 },
  { exerciseId: 12, order: 2 },
];

describe("addExercisesToWorkout", () => {
  it("names the workout id when TrainHeroic cannot find the personal workout", async () => {
    const onHttpError = vi.fn();
    const notFound = () => new Response("Workout not found", { status: 404 });
    await expect(
      addExercisesToWorkout(client(notFound, onHttpError), 378922887, exercises),
    ).rejects.toThrow(/Personal workout 378922887 was not found.*workoutId/u);
    expect(onHttpError).not.toHaveBeenCalled();
  });

  it("names the exercise ids when TrainHeroic cannot find an exercise", async () => {
    const onHttpError = vi.fn();
    const notFound = () => new Response("Exercise/Circuit not found", { status: 404 });
    await expect(
      addExercisesToWorkout(client(notFound, onHttpError), 164617300, exercises),
    ).rejects.toThrow(/exercise ids 11, 12/u);
    expect(onHttpError).not.toHaveBeenCalled();
  });

  it("still reports any other failure to HTTP error telemetry", async () => {
    const onHttpError = vi.fn();
    const serverError = () =>
      new Response(JSON.stringify({ message: "Server Error" }), {
        status: 500,
        headers: { "content-type": "application/json" },
      });
    await expect(
      addExercisesToWorkout(client(serverError, onHttpError), 1, exercises),
    ).rejects.toThrow(/HTTP 500/u);
    expect(onHttpError).toHaveBeenCalledOnce();
  });
});
