import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  workoutBlocksSchema,
  opaqueOutputSchema,
  parseWorkoutDate,
  removedSessionOutputSchema,
  sessionSaveAsTemplateSchema,
  sessionTemplateCreateSchema,
  sessionTemplateCreatedOutputSchema,
  toolOutputSchema,
  workoutBuildOutputSchema,
  workoutPreviewOutputSchema,
  workoutPublishOutputSchema,
  workoutReadOutputSchema,
} from "@trainheroic-unofficial/dto";
import {
  buildSession,
  type BuildOptions,
  collectAdvisories,
  copySession,
  countCalendarSessions,
  createSessionTemplate,
  saveSessionAsTemplate,
  definedProps,
  publishSession,
  readSession,
  resolveLeaderboard,
  removeSession,
  resolveBuildProgramId,
  setSplitSummary,
  unpublishSession,
} from "@trainheroic-unofficial/js";
import { confirmGate } from "../confirm";
import {
  ADDITIVE,
  apiCall,
  attempt,
  DESTRUCTIVE,
  idParam,
  jsonResult,
  programIdParam,
  READ,
  toId,
} from "../context";
import type { ToolContext, WorkoutEvent, WorkoutStage } from "../context";

const workoutDestination = { programId: programIdParam.optional(), athleteId: idParam.optional() };
const workoutContent = { blocks: workoutBlocksSchema, instruction: z.string().optional() };
const workflowIdSchema = z
  .string()
  .optional()
  .describe("ID from workout_preview; reuse on retries of the same draft. For telemetry only.");
const workoutWorkflowId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

async function trackWorkout<T>(
  ctx: ToolContext,
  action: WorkoutEvent["action"],
  workflowId: string | undefined,
  run: (setStage: (stage: WorkoutStage) => void) => Promise<T>,
): Promise<T> {
  const startedAt = Date.now();
  const progress: { stage: WorkoutStage } = { stage: "validation" };
  let outcome: WorkoutEvent["outcome"] = "error";
  try {
    const result = await run((stage) => (progress.stage = stage));
    outcome = action !== "build" ? "ok" : progress.stage === "readback" ? "verified" : "saved";
    return result;
  } catch (err) {
    if (action === "build" && progress.stage === "readback") outcome = "saved_unverified";
    throw err;
  } finally {
    try {
      ctx.onWorkoutEvent?.({
        ...(workflowId !== undefined && workoutWorkflowId.test(workflowId)
          ? { workflowId: workflowId.toLowerCase() }
          : {}),
        action,
        stage: progress.stage,
        outcome,
        startedAt,
        durationMs: Date.now() - startedAt,
      });
    } catch {
      // A telemetry failure must not change the result of a completed workout operation.
    }
  }
}

function registerPreview(server: McpServer, ctx: ToolContext): void {
  server.registerTool(
    "workout_preview",
    {
      title: "Preview a workout before drafting it",
      description:
        "Read-only preview for one dated workout, using the same blocks and destination as workout_build. " +
        "Use exercise_search or exercise_resolve if you do not have exercise IDs. Checks the IDs, " +
        "prescription units and oversized set splits, and counts sessions already on that calendar date. " +
        "Show the preview before creating a draft. Pass its workflowId to workout_build and reuse it " +
        "on retries of that same draft request.",
      inputSchema: { ...workoutDestination, date: z.string(), ...workoutContent },
      outputSchema: toolOutputSchema(workoutPreviewOutputSchema),
      annotations: READ,
    },
    ({ programId, athleteId, date, blocks, instruction }) =>
      attempt(async () => {
        const workflowId = crypto.randomUUID();
        return trackWorkout(ctx, "preview", workflowId, async (stage) => {
          const workoutDate = parseWorkoutDate(date);
          for (const block of blocks) resolveLeaderboard(block);
          stage("exercise_resolution");
          const advisories = await collectAdvisories(blocks, ctx.index);
          stage("validation");
          const resolvedProgram = await resolveBuildProgramId(
            ctx.client,
            definedProps({
              programId,
              athleteId: athleteId === undefined ? undefined : toId(athleteId),
              date,
            }),
            () => stage("calendar"),
          );
          stage("calendar");
          const existingSessions = await countCalendarSessions(
            ctx.client,
            resolvedProgram,
            workoutDate,
          );
          return jsonResult({
            workflowId,
            programId: resolvedProgram,
            date,
            existingSessions,
            blocks,
            instruction,
            advisories,
            setSplit: setSplitSummary(blocks),
          });
        });
      }),
  );
}

/** Build a draft session (workout_build). */
function registerBuild(server: McpServer, ctx: ToolContext): void {
  server.registerTool(
    "workout_build",
    {
      title: "Build a workout session (draft)",
      description:
        "Build an UNPUBLISHED session from a spec (program -> session -> blocks -> exercises). " +
        "Pass programId for a team/group calendar (list_teams → group_program), or athleteId " +
        "to write on that roster athlete's coach calendar (resolved via " +
        "/v5/calendars/athletes/{id} — the same calendar the coach web app opens from My " +
        "Athletes). athleteId requires date. Two exercises in one block become a " +
        "superset. A block with empty exercises and a non-empty block instruction is a text-only " +
        "Circuit / Conditioning block (type 1). Add a block 'leaderboard' for a Red-Zone score, " +
        "or a top-level 'instruction' for the session note (Coach Instructions). Returns the " +
        "draft ids and a read-back. For each exercise, state primaryUnit when reps is present " +
        "and secondaryUnit when weight is present; these are positional values, even when the " +
        "unit is distance or time. exercise_resolve lists each exercise's default units. A " +
        "stated unit that differs from the default is set on this session, so % of max " +
        "(secondaryUnit '%max') or RPE works on a built-in pounds lift and meters work on a " +
        "miles exercise. A unit that conflicts with an explicit param_N_type fails before the " +
        "draft is created. Exercises above 10 sets are split into consecutive same-titled " +
        "blocks and require confirmation (elicitation, or confirm:true). If a save fails " +
        "after the draft is created, the draft is removed and the error names the failing " +
        "block, so fix that block and build again. For dated workouts, use workout_preview first " +
        "and pass its workflowId. Review, then workout_publish.",
      inputSchema: {
        ...workoutDestination,
        date: z.string().optional(),
        timelineDay: z.number().optional(),
        ...workoutContent,
        workflowId: workflowIdSchema,
        confirm: z.boolean().optional(),
      },
      outputSchema: toolOutputSchema(workoutBuildOutputSchema),
      annotations: ADDITIVE,
    },
    (
      { programId, athleteId, date, timelineDay, blocks, instruction, workflowId, confirm },
      extra,
    ) =>
      attempt(async () => {
        const splitSummary = setSplitSummary(blocks);
        if (splitSummary !== null && (date !== undefined || timelineDay !== undefined)) {
          const blocked = confirmGate(extra, `${splitSummary} Continue?`, confirm);
          if (blocked) return blocked;
        }

        return trackWorkout(ctx, "build", workflowId, async (stage) => {
          if (date === undefined && timelineDay === undefined) {
            throw new Error("Provide either date (YYYY-M-D) or timelineDay.");
          }
          const workoutDate = date === undefined ? undefined : parseWorkoutDate(date);
          const resolved = await resolveBuildProgramId(
            ctx.client,
            definedProps({
              programId,
              athleteId: athleteId === undefined ? undefined : toId(athleteId),
              date,
            }),
            () => stage("calendar"),
          );
          const opts: BuildOptions = {
            programId: resolved,
            blocks,
            index: ctx.index,
            confirmSetSplit: splitSummary !== null,
            ...definedProps({ date: workoutDate, timelineDay, instruction }),
          };
          const built = await buildSession(ctx.client, opts, stage);
          let readback = null;
          if (workoutDate !== undefined && timelineDay === undefined) {
            stage("readback");
            try {
              readback = await readSession(ctx.client, resolved, workoutDate, built.pwId);
            } catch (err) {
              const detail = err instanceof Error ? err.message : String(err);
              throw new Error(
                `Draft ${built.pwId} was saved on program ${resolved} for ${date}, but read-back failed. ` +
                  `Retry workout_read with those values and the same workflowId if provided; do not build it again. ${detail}`,
                { cause: err },
              );
            }
          }
          return jsonResult({
            ...built,
            programId: resolved,
            published: false,
            readback,
            note: "Draft created (unpublished). Review, then call workout_publish to make it athlete-facing.",
          });
        });
      }),
  );
}

/** Read-back and publish for a built session. */
function registerReadPublish(server: McpServer, ctx: ToolContext): void {
  server.registerTool(
    "workout_read",
    {
      title: "Read a built session",
      description: "Read-back a session by programId, date (YYYY-M-D), and programWorkout id.",
      inputSchema: {
        programId: programIdParam,
        date: z.string(),
        pwId: z.number(),
        workflowId: workflowIdSchema,
      },
      outputSchema: toolOutputSchema(workoutReadOutputSchema),
      annotations: READ,
    },
    ({ programId, date, pwId, workflowId }) =>
      attempt(async () =>
        trackWorkout(ctx, "read", workflowId, async (stage) => {
          const workoutDate = parseWorkoutDate(date);
          stage("readback");
          return jsonResult(await readSession(ctx.client, programId, workoutDate, pwId));
        }),
      ),
  );

  server.registerTool(
    "workout_publish",
    {
      title: "Publish a session",
      description:
        "Publish a built session — ATHLETE-FACING and immediate. Requires confirmation " +
        "(elicitation, or confirm:true).",
      inputSchema: {
        programId: programIdParam,
        date: z.string(),
        pwId: z.number(),
        confirm: z.boolean().optional(),
      },
      outputSchema: toolOutputSchema(workoutPublishOutputSchema),
      annotations: DESTRUCTIVE,
    },
    ({ programId, date, pwId, confirm }, extra) =>
      attempt(async () => {
        const blocked = confirmGate(
          extra,
          `Publish session ${pwId} on ${date}? This is athlete-facing and immediate.`,
          confirm,
        );
        if (blocked) return blocked;
        await publishSession(ctx.client, pwId);
        return jsonResult({
          published: pwId,
          readback: await readSession(ctx.client, programId, parseWorkoutDate(date), pwId),
          note:
            "Published. Verify with workout_read (same programId/date/pwId). Do not use " +
            "athlete_workouts to check a coach-published team session — that tool is the " +
            "authenticated user's own athlete calendar, not a roster athlete's schedule. For a " +
            "roster athlete's view use athlete_saved_workouts.",
        });
      }),
  );
}

/** Calendar lifecycle for an existing session: remove, unpublish, copy, save to library. */
function registerLifecycle(server: McpServer, ctx: ToolContext): void {
  server.registerTool(
    "session_remove",
    {
      title: "Remove a session",
      description:
        "Delete a session from the live calendar (also the way to replace a date: remove then " +
        "build). Hard to undo. Requires confirmation (elicitation, or confirm:true).",
      inputSchema: {
        programId: programIdParam,
        pwId: z.number(),
        confirm: z.boolean().optional(),
      },
      outputSchema: toolOutputSchema(removedSessionOutputSchema),
      annotations: DESTRUCTIVE,
    },
    ({ programId, pwId, confirm }, extra) =>
      attempt(async () => {
        const blocked = confirmGate(
          extra,
          `Delete session ${pwId}? This removes it from the live calendar and is hard to undo.`,
          confirm,
        );
        if (blocked) return blocked;
        await removeSession(ctx.client, programId, pwId);
        return jsonResult({ removed: pwId });
      }),
  );

  server.registerTool(
    "session_unpublish",
    {
      title: "Unpublish a session",
      description:
        "Unpublish a previously published session (POST .../programWorkout/unPublish/{pwId}). It " +
        "is no longer athlete-facing. Requires confirmation (elicitation, or confirm:true).",
      inputSchema: { pwId: z.number(), confirm: z.boolean().optional() },
      outputSchema: opaqueOutputSchema,
      annotations: DESTRUCTIVE,
    },
    ({ pwId, confirm }, extra) =>
      attempt(async () => {
        const blocked = confirmGate(
          extra,
          `Unpublish session ${pwId}? Athletes will no longer see it.`,
          confirm,
        );
        if (blocked) return blocked;
        return jsonResult(await unpublishSession(ctx.client, pwId));
      }),
  );

  server.registerTool(
    "session_copy",
    {
      title: "Copy a session to a date",
      description:
        "Copy/repeat a session to a target date on a program (POST .../copyProgramWorkout). " +
        "toDate is YYYY-M-D. Creates a new session; review and publish it separately. " +
        "toProgramId may be a team group_program or an athlete calendar program id " +
        "(from /v5/calendars/athletes/{athleteId}?year=&month= / workout_build athleteId).",
      inputSchema: { toProgramId: programIdParam, pwId: z.number(), toDate: z.string() },
      outputSchema: opaqueOutputSchema,
      annotations: ADDITIVE,
    },
    ({ toProgramId, pwId, toDate }) =>
      attempt(async () => jsonResult(await copySession(ctx.client, { toProgramId, pwId, toDate }))),
  );

  server.registerTool(
    "session_save_as_template",
    {
      title: "Save a session to the library",
      description:
        "Copy an existing calendar session, with its blocks and exercises, into the session " +
        "library as a new template " +
        "(POST .../programWorkout/saveWorkoutAsTemplate/{workoutId}). Pass the session's " +
        "workoutId and pwId (workout_build returns both; workout_read returns both for a " +
        "session on a date) and a title for the template.",
      inputSchema: sessionSaveAsTemplateSchema.shape,
      outputSchema: opaqueOutputSchema,
      annotations: ADDITIVE,
    },
    ({ workoutId, pwId, title }) =>
      attempt(async () =>
        jsonResult(await saveSessionAsTemplate(ctx.client, { workoutId, pwId, title })),
      ),
  );
}

function registerTemplateLibrary(server: McpServer, ctx: ToolContext): void {
  server.registerTool(
    "session_template_create",
    {
      title: "Create a session template",
      description:
        "Create an empty reusable session template in the library (POST /v5/sessions/template). " +
        "Distinct from session_save_as_template, which copies an existing session. Pass title " +
        "and optional instruction.",
      inputSchema: sessionTemplateCreateSchema.shape,
      outputSchema: toolOutputSchema(sessionTemplateCreatedOutputSchema),
      annotations: ADDITIVE,
    },
    ({ title, instruction }) =>
      attempt(async () =>
        jsonResult(await createSessionTemplate(ctx.client, definedProps({ title, instruction }))),
      ),
  );

  server.registerTool(
    "session_template_delete",
    {
      title: "Delete a session template",
      description:
        "Delete a library session template (DELETE /v5/sessions/template/{id}). Requires " +
        "confirmation (elicitation, or confirm:true).",
      inputSchema: { id: idParam, confirm: z.boolean().optional() },
      outputSchema: opaqueOutputSchema,
      annotations: DESTRUCTIVE,
    },
    ({ id, confirm }, extra) =>
      attempt(async () => {
        const templateId = toId(id);
        const blocked = confirmGate(
          extra,
          `Delete session template ${templateId} from the library?`,
          confirm,
        );
        if (blocked) return blocked;
        return apiCall(ctx, "DELETE", `/v5/sessions/template/${templateId}`);
      }),
  );
}

/** Workout building, read-back, publishing, and the session calendar lifecycle. */
export function registerWorkoutTools(server: McpServer, ctx: ToolContext): void {
  registerPreview(server, ctx);
  registerBuild(server, ctx);
  registerReadPublish(server, ctx);
  registerLifecycle(server, ctx);
  registerTemplateLibrary(server, ctx);
}
