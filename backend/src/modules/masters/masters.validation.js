import { z } from "zod";
import { MASTER_GROUP_KEYS } from "./masters.constants.js";

const positiveId = z
  .string()
  .regex(/^[1-9]\d{0,9}$/, "Enter a positive integer ID.")
  .transform(Number)
  .pipe(z.number().int().min(1).max(2147483647));

export const groupParamsSchema = z.object({
  group: z.enum(MASTER_GROUP_KEYS),
});

export const stateParamsSchema = z.object({
  stateId: positiveId,
});

export const qualificationParamsSchema = z.object({
  qualificationId: positiveId,
});
