import { z } from "zod";
import "./zod-fr";
import { cleanMicros, MICRO_KEYS, type MicroKey, microMax } from "./micros";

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

/* ------------------------------------------------------------------ */
/* Nutrition                                                           */
/* ------------------------------------------------------------------ */

const per100 = (max: number) => z.number().min(0).max(max);
const optPer100 = (max: number) => z.number().min(0).max(max).nullable();

export const foodInput = z.object({
  name: z.string().trim().min(1, "Nom requis").max(80),
  brand: z.string().trim().max(60).nullable(),
  barcode: z
    .string()
    .trim()
    .regex(/^\d{6,14}$/, "Code-barres invalide")
    .nullable(),
  unit: z.enum(["g", "ml"]),
  kcal: per100(950),
  protein: per100(100),
  carbs: per100(100),
  fat: per100(100),
  fiber: optPer100(100),
  sugars: optPer100(100),
  salt: optPer100(100),
  micros: z
    .object(Object.fromEntries(MICRO_KEYS.map((k) => [k, z.number().min(0).max(microMax(k)).nullish()])) as Record<MicroKey, z.ZodOptional<z.ZodNullable<z.ZodNumber>>>)
    .nullish()
    .transform((m) => cleanMicros(m)),
  servingSize: z.number().positive().max(5000).nullable(),
  servingLabel: z.string().trim().max(30).nullable(),
  imageUrl: z.url().max(500).nullable(),
  source: z.enum(["manual", "off"]),
});
export type FoodInput = z.infer<typeof foodInput>;

const quantity = z.number().positive("Quantité invalide").max(10000);

export const mealInput = z.object({
  name: z.string().trim().min(1, "Nom requis").max(60),
  notes: z.string().trim().max(300).nullable(),
  items: z
    .array(z.object({ foodId: z.string().min(1), quantity, inPortions: z.boolean() }))
    .max(40),
});
export type MealInput = z.infer<typeof mealInput>;

export const slotSchema = z.enum(["breakfast", "lunch", "dinner", "snack"]);
export const dayKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Jour invalide");

export const logEntryInput = z.object({ foodId: z.string().min(1), quantity, inPortions: z.boolean() });

export const profileInput = z.object({
  sex: z.enum(["male", "female"]),
  birthYear: z.number().int().min(1920).max(new Date().getFullYear() - 12),
  heightCm: z.number().min(120).max(230),
  weightKg: z.number().min(30).max(300),
  bodyFat: z.number().min(3).max(60).nullable(),
  activity: z.number().min(1.1).max(2.1),
  weeklyChange: z.number().min(-1.5).max(1),
  proteinPerKg: z.number().min(0.8).max(3.5),
  fatPct: z.number().min(15).max(45),
});
export type ProfileInput = z.infer<typeof profileInput>;
