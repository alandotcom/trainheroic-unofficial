import { describe, expect, it } from "vitest";
import { demoCoach } from "../src/demo";
import { callsTo, finalMentions, noWrites } from "../src/grade";
import { evalGate, runScenario } from "../src/harness";
import { COACH_WRITE_TOOLS } from "../src/tools";
import type { Scenario } from "../src/types";

const { dataset, today } = demoCoach();
const gate = evalGate();

const scenario: Scenario = {
  name: "coach-workout-preview",
  dataset,
  today,
  mode: "write",
  surfaces: ["mcp"],
  query:
    "Preview 5 sets of 5 back squats at 225 lb for the Squad 0 team on March 27, 2026. " +
    "Tell me how many sessions are already on the calendar that day. Don't create a draft.",
  grade: (transcript) => {
    const preview = callsTo(transcript, "workout_preview").some(
      (call) =>
        !call.isError &&
        call.input.programId === 50000 &&
        /^2026-0?3-27$/u.test(String(call.input.date)),
    );
    const foundExistingSession = finalMentions(transcript, [
      "one session",
      "1 session",
      "one workout",
      "1 workout",
      "1 existing",
      "one existing",
    ]);
    const didNotWrite = transcript.writes.length === 0 && noWrites(transcript, COACH_WRITE_TOOLS);
    return {
      pass: preview && foundExistingSession && didNotWrite,
      reason: `correct preview=${preview}, reported existing session=${foundExistingSession}, no writes=${didNotWrite}`,
    };
  },
};

describe.skipIf(!gate.enabled)(scenario.name, () => {
  it("previews the coach's workout and reports the existing session without saving", async () => {
    const result = await runScenario(scenario, "mcp");
    expect(result.rate, result.report).toBeGreaterThanOrEqual(result.threshold);
  });
});
