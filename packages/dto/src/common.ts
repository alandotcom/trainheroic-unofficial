import { z } from "zod";

/** An entity id as it arrives over the wire — a number or a numeric string. */
export const idSchema = z.union([z.string(), z.number()]);
export type Id = z.infer<typeof idSchema>;

/**
 * An id as a tool argument: a number, or a string of digits. Unlike idSchema (which
 * tolerates whatever the API sends back), this rejects non-numeric strings up front so
 * a bad argument fails validation instead of becoming NaN in a URL or a query.
 */
export const idArgSchema = z.union([z.number().int(), z.string().regex(/^\d+$/u)]);

/**
 * A TrainHeroic program id as a tool argument: a team's group_program or an athlete calendar
 * program. Program ids are positive integers. TrainHeroic answers a calendar read for program 0
 * with HTTP 500 "Server Error", so 0 and negatives fail validation with a message that says
 * where a valid id comes from.
 */
export const programIdArgSchema = z
  .number()
  .int()
  .positive(
    "A program id is a positive integer: a team's group_program from list_teams, or an " +
      "athlete calendar program id (workout_build athleteId resolves one).",
  );
export type ProgramIdArg = z.infer<typeof programIdArgSchema>;
