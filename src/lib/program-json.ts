import { z } from "zod";
import "./zod-fr";
import { type ExerciseMetrics, fromDisplay, MUSCLES, toDisplay } from "./units";

/**
 * Format JSON d'échange des programmes (import / export / génération par une IA).
 * Les objectifs sont exprimés dans les unités déclarées dans `measures` de chaque exo.
 */
export const JSON_FORMAT_VERSION = 1;

/** nombre dans l'unité du JSON, ou durée « m:ss » déjà en secondes */
type Num = number | { clock: number } | null;

const num = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((v, ctx): Num => {
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? v : invalid(ctx);
    const s = v.trim().replace(",", ".");
    if (/^\d+:\d{1,2}$/.test(s)) {
      const [m, sec] = s.split(":").map(Number);
      return { clock: m * 60 + sec };
    }
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 ? n : invalid(ctx);
  });

function invalid(ctx: z.RefinementCtx) {
  ctx.addIssue({ code: "custom", message: "nombre invalide" });
  return z.NEVER;
}

const measuresSchema = z
  .object({
    reps: z.boolean().nullish(),
    weight: z.enum(["kg", "lb"]).nullish(),
    duration: z.enum(["s", "min"]).nullish(),
    distance: z.enum(["m", "km"]).nullish(),
    custom: z.string().trim().max(20).nullish(),
  })
  .partial();

const exerciseSchema = z.object({
  name: z.string().trim().min(1, "nom d'exo manquant").max(60),
  muscle: z.string().trim().max(30).nullish(),
  measures: measuresSchema.nullish(),
  sets: z.coerce.number().int().min(1).max(20).nullish(),
  target: z
    .object({ reps: num, weight: num, duration: num, distance: num, custom: num })
    .partial()
    .nullish(),
  rest: num,
  notes: z.string().trim().max(300).nullish(),
});

const programSchema = z.object({
  name: z.string().trim().min(1, "nom de programme manquant").max(60),
  description: z.string().trim().max(500).nullish(),
  exercises: z.array(exerciseSchema).min(1, "programme sans exercice").max(40),
});

const programList = z.array(programSchema).min(1, "aucun programme").max(20, "20 programmes max");

/** Accepte { programs: [...] }, un tableau de programmes, ou un programme seul. */
function programsOf(raw: unknown) {
  if (Array.isArray(raw)) return { list: programList.safeParse(raw), prefix: [] as PropertyKey[] };
  if (raw && typeof raw === "object" && "programs" in raw)
    return { list: programList.safeParse((raw as { programs: unknown }).programs), prefix: ["programs"] as PropertyKey[] };
  const one = programSchema.safeParse(raw);
  return {
    list: one.success ? ({ success: true, data: [one.data] } as const) : ({ success: false, error: one.error } as const),
    prefix: [] as PropertyKey[],
  };
}

export type ImportedItem = {
  name: string;
  muscle: string;
  /** null = garder les mesures de l'exo existant (ou mesures par défaut s'il est créé) */
  metrics: ExerciseMetrics | null;
  sets: number;
  /** objectifs bruts dans les unités du JSON, convertis plus tard selon l'exo retenu */
  target: Record<"reps" | "weight" | "duration" | "distance" | "custom", Num>;
  restSec: number | null;
  notes: string | null;
};
export type ImportedProgram = { name: string; description: string | null; items: ImportedItem[] };

const DEFAULT_METRICS: ExerciseMetrics = { reps: true, weight: "kg", duration: null, distance: null, custom: null };
const MUSCLE_IDS = new Set<string>(MUSCLES.map((m) => m.id));

/** Retire les ```json … ``` qu'ajoutent souvent les IA, puis parse. */
export function parseProgramsJson(text: string): { ok: true; programs: ImportedProgram[] } | { ok: false; error: string } {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  if (!cleaned) return { ok: false, error: "Colle un JSON." };
  if (cleaned.length > 200_000) return { ok: false, error: "JSON trop gros." };

  let raw: unknown;
  try {
    raw = JSON.parse(cleaned);
  } catch (e) {
    return { ok: false, error: `JSON illisible : ${(e as Error).message}` };
  }
  const { list: parsed, prefix } = programsOf(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = [...prefix, ...(issue?.path ?? [])].map((p) => (typeof p === "number" ? `#${p + 1}` : String(p)));
    const where = path.length ? ` (${path.join(" › ")})` : "";
    return { ok: false, error: `Format inattendu${where} : ${issue?.message ?? "erreur"}` };
  }
  const list = parsed.data;

  return {
    ok: true,
    programs: list.map((p) => ({
      name: p.name,
      description: p.description || null,
      items: p.exercises.map((e) => {
        const m = e.measures;
        const metrics: ExerciseMetrics | null = m
          ? {
              reps: Boolean(m.reps),
              weight: m.weight ?? null,
              duration: m.duration ?? null,
              distance: m.distance ?? null,
              custom: m.custom || null,
            }
          : null;
        const usable = metrics && (metrics.reps || metrics.weight || metrics.duration || metrics.distance || metrics.custom);
        const muscle = normalizeMuscle(e.muscle);
        const rest = e.rest;
        return {
          name: e.name,
          muscle,
          metrics: usable ? metrics : null,
          sets: e.sets ?? 3,
          target: {
            reps: e.target?.reps ?? null,
            weight: e.target?.weight ?? null,
            duration: e.target?.duration ?? null,
            distance: e.target?.distance ?? null,
            custom: e.target?.custom ?? null,
          },
          restSec: rest === null ? null : typeof rest === "number" ? Math.round(Math.min(rest, 1800)) : Math.min(rest.clock, 1800),
          notes: e.notes || null,
        };
      }),
    })),
  };
}

export function fallbackMetrics(item: ImportedItem): ExerciseMetrics {
  if (item.metrics) return item.metrics;
  // devine à partir des objectifs fournis
  const t = item.target;
  if (t.distance !== null) return { reps: false, weight: null, duration: t.duration !== null ? "min" : null, distance: "km", custom: null };
  if (t.duration !== null && t.reps === null) return { reps: false, weight: t.weight !== null ? "kg" : null, duration: "s", distance: null, custom: null };
  if (t.weight === null && t.reps !== null) return { reps: true, weight: null, duration: null, distance: null, custom: null };
  return DEFAULT_METRICS;
}

/**
 * Convertit les objectifs du JSON (exprimés dans `source`) en unités de base.
 * Une durée « m:ss » est déjà en secondes.
 */
export function targetsToBase(item: ImportedItem, source: ExerciseMetrics) {
  const conv = (k: keyof ImportedItem["target"]) => {
    const v = item.target[k];
    if (v === null) return null;
    if (typeof v === "object") return k === "duration" ? v.clock : null;
    const base = fromDisplay(source, k, v);
    return base === null ? null : k === "reps" || k === "duration" ? Math.round(base) : base;
  };
  return {
    targetReps: conv("reps"),
    targetWeight: conv("weight"),
    targetDuration: conv("duration"),
    targetDistance: conv("distance"),
    targetCustom: conv("custom"),
  };
}

function normalizeMuscle(m: string | null | undefined) {
  if (!m) return "autre";
  const n = m
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
  if (MUSCLE_IDS.has(n)) return n;
  const byLabel = MUSCLES.find((x) => x.label.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").startsWith(n));
  return byLabel?.id ?? "autre";
}

export function normalizeName(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/* ------------------------------------------------------------------ */
/* Export                                                              */
/* ------------------------------------------------------------------ */

type ExportInput = {
  name: string;
  description: string | null;
  items: {
    sets: number;
    targetReps: number | null;
    targetWeight: number | null;
    targetDuration: number | null;
    targetDistance: number | null;
    targetCustom: number | null;
    restSec: number | null;
    notes: string | null;
    exercise: { name: string; muscle: string; metrics: ExerciseMetrics; defaultRestSec: number };
  }[];
};

export function programsToJson(programs: ExportInput[]) {
  return JSON.stringify(
    {
      version: JSON_FORMAT_VERSION,
      programs: programs.map((p) => ({
        name: p.name,
        description: p.description,
        exercises: p.items.map((i) => {
          const m = i.exercise.metrics;
          const t = (k: "reps" | "weight" | "duration" | "distance" | "custom", v: number | null) => toDisplay(m, k, v);
          return {
            name: i.exercise.name,
            muscle: i.exercise.muscle,
            measures: m,
            sets: i.sets,
            target: {
              reps: t("reps", i.targetReps),
              weight: t("weight", i.targetWeight),
              duration: t("duration", i.targetDuration),
              distance: t("distance", i.targetDistance),
              custom: t("custom", i.targetCustom),
            },
            rest: i.restSec ?? i.exercise.defaultRestSec,
            notes: i.notes,
          };
        }),
      })),
    },
    null,
    2,
  );
}

/* ------------------------------------------------------------------ */
/* Prompt pour une IA                                                  */
/* ------------------------------------------------------------------ */

export function aiPrompt(existingExercises: string[] = []) {
  const example = {
    version: JSON_FORMAT_VERSION,
    programs: [
      {
        name: "Push",
        description: "Pecs, épaules, triceps. Échauffement 10 min.",
        exercises: [
          {
            name: "Développé couché",
            muscle: "pectoraux",
            measures: { reps: true, weight: "kg", duration: null, distance: null, custom: null },
            sets: 4,
            target: { reps: 8, weight: 60, duration: null, distance: null, custom: null },
            rest: 150,
            notes: "Dernière série à l'échec",
          },
          {
            name: "Gainage",
            muscle: "abdos",
            measures: { reps: false, weight: null, duration: "s", distance: null, custom: null },
            sets: 3,
            target: { reps: null, weight: null, duration: 45, distance: null, custom: null },
            rest: 60,
            notes: null,
          },
          {
            name: "Rameur",
            muscle: "cardio",
            measures: { reps: false, weight: null, duration: "min", distance: "m", custom: null },
            sets: 1,
            target: { reps: null, weight: null, duration: 10, distance: 2000, custom: null },
            rest: 0,
            notes: "Retour au calme",
          },
        ],
      },
    ],
  };

  return `Tu es mon coach de musculation. Écris-moi un ou plusieurs programmes d'entraînement selon mes infos ci-dessous, au format JSON exact décrit ici, pour que je l'importe dans mon appli.

MES INFOS (à compléter) :
- Objectif :
- Niveau :
- Séances par semaine / durée :
- Matériel dispo :
- Contraintes / blessures :

RÈGLES DU FORMAT :
- Réponds UNIQUEMENT avec le JSON, sans texte autour.
- Un programme = une séance type (ex. "Push", "Jambes", "Full body A"). Les exercices sont dans l'ordre où on les fait.
- "muscle" parmi : ${MUSCLES.map((m) => m.id).join(", ")}.
- "measures" dit ce qu'on mesure à chaque série et dans quelle unité :
  - reps : true/false
  - weight : "kg", "lb" ou null
  - duration : "s", "min" ou null
  - distance : "m", "km" ou null
  - custom : une unité libre (ex. "cal", "étages") ou null
  Au moins une mesure doit être active.
- "sets" : nombre de séries (1 à 20).
- "target" : objectif PAR SÉRIE, dans les unités de "measures" (ex. duration 45 avec "s" = 45 secondes). null si pas d'objectif.
- "rest" : repos entre les séries en secondes.
- "notes" : consigne courte ou null.
${existingExercises.length ? `- Réutilise si possible ces noms d'exercices que j'ai déjà (orthographe exacte) : ${existingExercises.join(", ")}.\n` : ""}
EXEMPLE :
${JSON.stringify(example, null, 2)}`;
}
