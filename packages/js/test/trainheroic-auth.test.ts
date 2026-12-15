import { afterEach, describe, expect, it, vi } from "vitest";
import { attemptTrainHeroicLogin, loginTrainHeroic } from "../src/auth";
import { TrainHeroicUnavailableError } from "../src/http-error";

function jsonResponse(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loginTrainHeroic", () => {
  it.each([400, 500])(
    "reports an HTTP %i response without exposing credentials",
    async (status) => {
      const onHttpError = vi.fn();
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response("upstream error", { status })),
      );

      expect(
        await loginTrainHeroic("private@example.com", "very-secret", { onHttpError }),
      ).toBeNull();
      expect(onHttpError).toHaveBeenCalledOnce();
      expect(onHttpError).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "TrainHeroicHttpError",
          method: "POST",
          host: "apis.trainheroic.com",
          requestBody: undefined,
          responseBody: undefined,
          status,
        }),
      );
      const reported = JSON.stringify(onHttpError.mock.calls[0]?.[0]);
      expect(reported).not.toContain("private@example.com");
      expect(reported).not.toContain("very-secret");
    },
  );

  it.each([502, 503, 504, 522])(
    "throws an unavailable error on an HTTP %i outage response after reporting it",
    async (status) => {
      const onHttpError = vi.fn();
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response("origin timed out", { status })),
      );

      const login = loginTrainHeroic("a@b.com", "pw", { onHttpError });

      await expect(login).rejects.toBeInstanceOf(TrainHeroicUnavailableError);
      await expect(login).rejects.toThrow(
        `TrainHeroic is not responding right now (HTTP ${status})`,
      );
      expect(onHttpError).toHaveBeenCalledWith(expect.objectContaining({ status }));
    },
  );

  it("returns the session bundle on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({ id: 42, session_id: "s".repeat(48), scope: "athlete", role: "coach" }),
      ),
    );
    expect(await loginTrainHeroic("a@b.com", "pw")).toEqual({
      thUserId: 42,
      sessionId: "s".repeat(48),
      scope: "athlete",
      role: "coach",
    });
  });

  it.each([401, 403])(
    "returns no session for a credential rejection (HTTP %i) without reporting it",
    async (status) => {
      const onHttpError = vi.fn();
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response("nope", { status })),
      );
      expect(await loginTrainHeroic("a@b.com", "bad", { onHttpError })).toBeNull();
      expect(await attemptTrainHeroicLogin("a@b.com", "bad", { onHttpError })).toEqual({
        session: null,
        status,
      });
      expect(onHttpError).not.toHaveBeenCalled();
    },
  );

  it("returns without reading an error response body", async () => {
    const onHttpError = vi.fn();
    const text = vi.fn(() => new Promise<string>(() => {}));
    const cancel = vi.fn(async () => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 500,
        text,
        body: { cancel },
      })),
    );

    const result = await Promise.race([
      loginTrainHeroic("a@b.com", "pw", { onHttpError }),
      new Promise<"timed out">((resolve) => {
        setTimeout(() => resolve("timed out"), 50);
      }),
    ]);

    expect(result).toBeNull();
    expect(text).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledOnce();
    expect(onHttpError).toHaveBeenCalledWith(
      expect.objectContaining({ responseBody: undefined, status: 500 }),
    );
  });

  it("returns null when session_id is missing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ id: 42, scope: "athlete" })),
    );
    expect(await loginTrainHeroic("a@b.com", "pw")).toBeNull();
  });

  it("posts form-encoded credentials to the auth endpoint", async () => {
    let capturedUrl: string | undefined;
    let capturedInit: RequestInit | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        capturedUrl = url;
        capturedInit = init;
        return jsonResponse({ id: 1, session_id: "x".repeat(48) });
      }),
    );
    await loginTrainHeroic("coach@x.com", "secret");
    expect(capturedUrl).toBe("https://apis.trainheroic.com/auth");
    expect(capturedInit?.method).toBe("POST");
    expect(String(capturedInit?.body)).toContain("coach%40x.com");
  });
});
