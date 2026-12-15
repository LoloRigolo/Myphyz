import { z } from "zod";
import "./zod-fr";

export const metricsSchema = z
  .object({
    reps: z.boolean(),
    weight: z.enum(["kg", "lb"]).nullable(),
    duration: z.enum(["s", "min"]).nullable(),
    distance: z.enum(["m", "km"]).nullable(),
    custom: z.string().trim().min(1).max(20).nullable(),
  })
  .refine((m) => m.reps || m.weight || m.duration || m.distance || m.custom, {
    message: "Choisis au moins une mesure",
  });

export const exerciseInput = z.object({
  name: z.string().trim().min(1, "Nom requis").max(60),
  muscle: z.string().trim().min(1).max(30),
  metrics: metricsSchema,
  defaultRestSec: z.number().int().min(0).max(1800),
  notes: z.string().trim().max(500).nullable(),
});
export type ExerciseInput = z.infer<typeof exerciseInput>;

const num = z.number().finite().min(0).max(1_000_000).nullable();
const int = z.number().int().min(0).max(1_000_000).nullable();

export const setValuesSchema = z.object({
  reps: int,
  weight: num,
  duration: int,
  distance: num,
  custom: num,
});

export const programItemInput = z.object({
  exerciseId: z.string().min(1),
  sets: z.number().int().min(1).max(20),
  targetReps: int,
  targetWeight: num,
  targetDuration: int,
  targetDistance: num,
  targetCustom: num,
  restSec: z.number().int().min(0).max(1800).nullable(),
  notes: z.string().trim().max(300).nullable(),
});
export type ProgramItemInput = z.infer<typeof programItemInput>;

export const programInput = z.object({
  name: z.string().trim().min(1, "Nom requis").max(60),
  description: z.string().trim().max(500).nullable(),
  items: z.array(programItemInput).max(40),
});
export type ProgramInput = z.infer<typeof programInput>;

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export function firstError(e: z.ZodError) {
  return e.issues[0]?.message ?? "Données invalides";
}
