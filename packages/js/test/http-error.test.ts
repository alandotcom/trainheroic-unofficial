import { describe, expect, it, vi } from "vitest";
import { TrainHeroicHttpError, notifyHttpError } from "../src/http-error";

describe("notifyHttpError", () => {
  it("retains bounded provider diagnostics after redacting credentials and email", () => {
    const error = new TrainHeroicHttpError("GET", "https://api.trainheroic.com/test", 500, {
      responseBody: {
        message: "Server Error; access_token=short-live-token for coach@example.com",
      },
    });

    expect(error.responseBody).toEqual({
      message: "Server Error; access_token=[Redacted]",
    });
  });

  it("redacts quoted credentials containing escaped quotes", () => {
    const error = new TrainHeroicHttpError("GET", "https://api.trainheroic.com/test", 500, {
      responseBody: { message: JSON.stringify({ password: 'first "second secret' }) },
    });

    expect(error.responseBody).toEqual({ message: '{"password":[Redacted]}' });
    expect(JSON.stringify(error.responseBody)).not.toMatch(/first|second|secret/u);
  });

  it("redacts an unterminated quoted credential at the diagnostic size boundary", () => {
    const error = new TrainHeroicHttpError("GET", "https://api.trainheroic.com/test", 500, {
      responseBody: {
        message: `${"x".repeat(1_960)} password="${"private words ".repeat(20)}"`,
      },
    });

    const message = (error.responseBody as { message: string }).message;
    expect(message.endsWith("password=[Redacted]…[truncated]")).toBe(true);
    expect(message).not.toMatch(/private|words/u);
  });

  it("retains only machine-readable response values", () => {
    const error = new TrainHeroicHttpError("GET", "https://api.trainheroic.com/test", 500, {
      responseBody: {
        code: "INVALID_EXERCISE",
        detail: "Private workout detail",
        status: 15_551_234_567,
        status_code: 500,
        success: false,
      },
    });

    expect(error.responseBody).toEqual({
      code: "INVALID_EXERCISE",
      detail: "Private workout detail",
      status: "[Redacted]",
      status_code: 500,
      success: false,
    });
  });

  it("redacts identifier-shaped response strings and omits unknown nested keys", () => {
    const error = new TrainHeroicHttpError("GET", "https://api.trainheroic.com/test", 500, {
      responseBody: {
        code: "ALICE_ACL_REHAB",
        errors: { Alice: "invalid", SHORT_LIVE_TOKEN: "rejected" },
      },
    });

    expect(error.responseBody).toEqual({ code: "ALICE_ACL_REHAB", errors: {} });
    expect(JSON.stringify(error.responseBody)).not.toMatch(/Alice|SHORT_LIVE_TOKEN/);
  });

  it("bounds the total response diagnostic tree", () => {
    const error = new TrainHeroicHttpError("GET", "https://api.trainheroic.com/test", 500, {
      responseBody: {
        errors: Array.from({ length: 10 }, (_, index) =>
          Object.fromEntries(
            Array.from({ length: 20 }, (_unused, field) => [
              `field_${index}_${field}`,
              "x".repeat(2_000),
            ]),
          ),
        ),
      },
    });

    expect(JSON.stringify(error.responseBody).length).toBeLessThan(125_000);
  });

  it("bounds diagnostic strings before applying credential redaction", () => {
    const error = new TrainHeroicHttpError("GET", "https://api.trainheroic.com/test", 500, {
      responseBody: { message: `${" ".repeat(100_000)}token=private-token` },
    });

    const message = (error.responseBody as { message: string }).message;
    expect(message.length).toBeLessThan(2_100);
    expect(message).toContain("[truncated]");
    expect(message).not.toContain("private-token");
  });

  it("redacts identifiers and bearer credentials instead of trusting arbitrary values", () => {
    const error = new TrainHeroicHttpError("POST", "https://api.trainheroic.com/test", 500, {
      requestBody: {
        "private@example.com": true,
        is_circuit: false,
        type: "private-type",
      },
      responseBody: {
        error: {
          athlete_id: 42,
          authorization: "Bearer short-secret",
          message: 'Authorization: Bearer short-secret; {"token":"quoted-secret"}',
          nickname: "Private Athlete",
          ssn: "123-45-6789",
        },
      },
    });

    expect(error.requestBody).toEqual({
      keys: ["is_circuit", "[Redacted key]", "type"],
      type: "object",
      values: { is_circuit: false },
    });
    expect(error.responseBody).toEqual({
      error: {
        message: 'Authorization: [Redacted]; {"token":[Redacted]}',
      },
    });
    expect(JSON.stringify(error)).not.toContain("short-secret");
    expect(JSON.stringify(error)).not.toContain("quoted-secret");
    expect(JSON.stringify(error)).not.toContain("private@example.com");
    expect(JSON.stringify(error)).not.toContain("private-type");
    expect(JSON.stringify(error)).not.toContain("Private Athlete");
    expect(JSON.stringify(error)).not.toContain("123-45-6789");
  });

  it("retains only documented request enum values", () => {
    const error = new TrainHeroicHttpError("POST", "https://api.trainheroic.com/test", 500, {
      requestBody: {
        param_1_type: 3,
        param_2_type: 15_551_234_567,
        type: 3,
      },
    });

    expect(error.requestBody).toEqual({
      keys: ["param_1_type", "param_2_type", "type"],
      type: "object",
      values: { param_1_type: 3 },
    });
    expect(JSON.stringify(error.requestBody)).not.toContain("15551234567");
  });

  it("reports collection sizes and date span without exposing values", () => {
    const error = new TrainHeroicHttpError("POST", "https://api.trainheroic.com/test", 504, {
      requestBody: {
        user_ids: [204394, 204395, 204396],
        date_start: "2026-01-01",
        date_end: "2026-04-30",
      },
    });

    expect(error.requestBody).toEqual({
      type: "object",
      keys: ["date_end", "date_start", "user_ids"],
      arrayLengths: { user_ids: 3 },
      dateSpanDays: 120,
    });
    expect(JSON.stringify(error.requestBody)).not.toContain("204394");
    expect(JSON.stringify(error.requestBody)).not.toContain("2026-01-01");
  });

  it("describes exercise-save rows by ids, types, and lengths without their text", () => {
    const row = {
      exercise_id: 4521,
      workout_set_id: 101,
      title: "Private exercise name",
      instruction: "Private coaching cue",
      order: 2,
      param_1_type: 3,
      param_2_type: 2,
      set_num: 3,
      key: "k::10002",
      param_1_data_1: "5",
      param_1_data_2: "AMRAP each side",
      param_1_data_3: 5,
      param_1_data_4: "",
      param_2_data_1: "70",
      param_2_data_2: "80.5",
      param_2_data_3: "",
    };
    const error = new TrainHeroicHttpError("POST", "https://api.trainheroic.com/test", 500, {
      requestBody: [row, { ...row, id: 900, exercise_id: 15_551_234_567, param_2_type: 99 }, 7],
    });

    expect(error.requestBody).toEqual({
      type: "array",
      length: 3,
      rows: [
        "exercise_id 4521, order 2, set_num 3, param_1_type 3, param_2_type 2, " +
          "param_1 3 filled (1 non-numeric, longest 15), " +
          "param_2 2 filled (0 non-numeric, longest 4), title 21 chars, instruction 20 chars",
        "order 2, set_num 3, has id, param_1_type 3, " +
          "param_1 3 filled (1 non-numeric, longest 15), " +
          "param_2 2 filled (0 non-numeric, longest 4), title 21 chars, instruction 20 chars",
      ],
    });
    const serialized = JSON.stringify(error.requestBody);
    expect(serialized).not.toContain("Private");
    expect(serialized).not.toContain("AMRAP");
    expect(serialized).not.toContain("15551234567");
  });

  it("keeps only the length of an array with no object rows", () => {
    const error = new TrainHeroicHttpError("POST", "https://api.trainheroic.com/test", 500, {
      requestBody: [204394, 204395],
    });

    expect(error.requestBody).toEqual({ type: "array", length: 2 });
  });

  it("redacts common credential field-name variants", () => {
    const error = new TrainHeroicHttpError("GET", "https://api.trainheroic.com/test", 500, {
      responseBody: {
        error: {
          access_token: "access-value",
          apiKey: "api-value",
          clientSecret: "client-value",
          refreshToken: "refresh-value",
          sessionToken: "session-value",
        },
      },
    });

    expect(error.responseBody).toEqual({ error: {} });
    expect(JSON.stringify(error)).not.toMatch(/(?:access|api|client|refresh|session)-value/);
  });

  it("bounds nested response containers", () => {
    let responseBody: unknown = { message: "unreachable private detail" };
    for (let index = 0; index < 20; index += 1) responseBody = { data: responseBody };

    const error = new TrainHeroicHttpError("GET", "https://api.trainheroic.com/test", 500, {
      responseBody,
    });

    expect(JSON.stringify(error.responseBody)).toContain("[Truncated]");
    expect(JSON.stringify(error.responseBody)).not.toContain("unreachable private detail");
  });

  it("classifies unsupported request body primitives without exposing their values", () => {
    const error = new TrainHeroicHttpError("POST", "https://api.trainheroic.com/test", 500, {
      requestBody: Symbol("private-symbol"),
    });

    expect(error.requestBody).toEqual({ type: "other" });
    expect(JSON.stringify(error)).not.toContain("private-symbol");
  });

  it("does not invoke request body getters while building diagnostics", () => {
    const onHttpError = vi.fn();
    const requestBody = Object.defineProperty({}, "type", {
      enumerable: true,
      get() {
        throw new Error("getter must not run");
      },
    });

    notifyHttpError(onHttpError, "POST", "https://api.trainheroic.com/test", 500, {
      requestBody,
    });

    expect(onHttpError).toHaveBeenCalledWith(
      expect.objectContaining({ requestBody: { keys: ["type"], type: "object" } }),
    );
  });

  it("consumes rejected async handler results", async () => {
    const rejected = Promise.reject(new Error("telemetry failed"));
    void rejected.catch(() => {});
    const then = vi.spyOn(rejected, "then");

    notifyHttpError(() => rejected, "GET", "https://api.trainheroic.com/v5/teams", 500);
    await Promise.resolve();

    expect(then).toHaveBeenCalledOnce();
  });
});
