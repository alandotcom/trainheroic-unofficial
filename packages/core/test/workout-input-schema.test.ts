import { describe, expect, it, vi } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/server";
import {
  CLIENT_CAPABILITIES_META_KEY,
  createMcpHandler,
  McpServer,
  PROTOCOL_VERSION_META_KEY,
} from "@modelcontextprotocol/server";
import type { ToolContext } from "../src/context";
import { registerWorkoutTools } from "../src/tools/workout";

const PROTOCOL_VERSION = "2026-07-28";

/**
 * Call one workout tool through a real MCP server over the HTTP transport, so the SDK's own
 * input check runs and the result is what a connected model receives. `request` is the
 * TrainHeroic client's request function; a rejected argument must never reach it.
 */
async function callWorkoutTool(
  name: string,
  args: Record<string, unknown>,
): Promise<{ result: CallToolResult | undefined; request: ReturnType<typeof vi.fn> }> {
  const request = vi.fn();
  const ctx = { client: { request }, index: {} } as unknown as ToolContext;
  const handler = createMcpHandler(
    () => {
      const server = new McpServer({ name: "workout-input-test", version: "1.0.0" });
      registerWorkoutTools(server, ctx);
      return server;
    },
    { legacy: "reject" },
  );
  try {
    const response = await handler.fetch(
      new Request("https://example.test/mcp", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "MCP-Method": "tools/call",
          "MCP-Name": name,
          "MCP-Protocol-Version": PROTOCOL_VERSION,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name,
            arguments: args,
            _meta: {
              [PROTOCOL_VERSION_META_KEY]: PROTOCOL_VERSION,
              [CLIENT_CAPABILITIES_META_KEY]: {},
            },
          },
        }),
      }),
    );
    const body = (await response.json()) as { result?: CallToolResult };
    return { result: body.result, request };
  } finally {
    await handler.close();
  }
}

function resultText(result: CallToolResult | undefined): string {
  const first = result?.content[0];
  return first?.type === "text" ? first.text : "";
}

describe("workout tool input checks", () => {
  it("workout_build rejects an empty block list before any request", async () => {
    const { result, request } = await callWorkoutTool("workout_build", {
      programId: 5,
      timelineDay: 5,
      blocks: [],
    });

    expect(result?.isError).toBe(true);
    expect(resultText(result)).toMatch(/at least one block/iu);
    expect(request).not.toHaveBeenCalled();
  });

  const block = { title: "A", exercises: [{ id: 1, reps: 5, primaryUnit: "reps" }] };
  it.each([
    ["workout_build", { programId: 0, date: "2026-11-23", blocks: [block] }],
    ["workout_read", { programId: 0, date: "2026-11-23", pwId: 2 }],
    ["workout_publish", { programId: 0, date: "2026-11-23", pwId: 2, confirm: true }],
    ["session_remove", { programId: 0, pwId: 2, confirm: true }],
    ["session_copy", { toProgramId: 0, pwId: 2, toDate: "2026-11-23" }],
  ])("%s rejects program id 0 before any request", async (name, args) => {
    const { result, request } = await callWorkoutTool(name, args);

    expect(result?.isError).toBe(true);
    expect(resultText(result)).toMatch(/program id is a positive integer.*list_teams/iu);
    expect(request).not.toHaveBeenCalled();
  });

  it("workout_read passes a positive program id through to TrainHeroic", async () => {
    const { request } = await callWorkoutTool("workout_read", {
      programId: 5224437,
      date: "2026-11-23",
      pwId: 2,
    });

    expect(request).toHaveBeenCalledWith(
      "GET",
      "/1.0/coach/programs/edit/5224437/2026/11/23",
      undefined,
    );
  });
});
