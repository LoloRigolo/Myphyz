import { estimate1RM, type ExerciseMetrics, formatMetric, formatSeconds, type SetValues } from "./units";

/** La mesure qui sert à juger la progression d'un exo. */
export type Primary = "e1rm" | "weight" | "reps" | "distance" | "duration" | "custom";

export function primaryOf(m: ExerciseMetrics): Primary {
  if (m.weight && m.reps) return "e1rm";
  if (m.weight) return "weight";
  if (m.distance) return "distance";
  if (m.reps) return "reps";
  if (m.duration) return "duration";
  return "custom";
}

export const PRIMARY_LABEL: Record<Primary, string> = {
  e1rm: "1RM estimé",
  weight: "Charge max",
  reps: "Reps max",
  distance: "Distance max",
  duration: "Durée max",
  custom: "Max",
};

export function scoreSet(p: Primary, s: SetValues): number | null {
  switch (p) {
    case "e1rm":
      return s.weight !== null && s.reps ? estimate1RM(s.weight, s.reps) : null;
    case "weight":
      return s.weight;
    case "reps":
      return s.reps;
    case "distance":
      return s.distance;
    case "duration":
      return s.duration;
    case "custom":
      return s.custom;
  }
}

export function bestScore(p: Primary, sets: SetValues[]): number | null {
  let best: number | null = null;
  for (const s of sets) {
    const v = scoreSet(p, s);
    if (v !== null && (best === null || v > best)) best = v;
  }
  return best;
}

/** Valeur primaire formatée dans l'unité de l'exo. */
export function formatPrimary(m: ExerciseMetrics, p: Primary, v: number | null) {
  if (v === null) return "–";
  switch (p) {
    case "e1rm":
    case "weight":
      return formatMetric(m, "weight", v);
    case "reps":
      return `${Math.round(v)} reps`;
    case "distance":
      return formatMetric(m, "distance", v);
    case "duration":
      return formatSeconds(v);
    case "custom":
      return formatMetric(m, "custom", v);
  }
}

export function volumeOf(sets: SetValues[]) {
  return sets.reduce((sum, s) => sum + (s.weight && s.reps ? s.weight * s.reps : 0), 0);
}

export function formatVolume(kg: number) {
  if (kg >= 10_000) return { value: new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(kg / 1000), unit: "t" };
  return { value: new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(kg), unit: "kg" };
}
