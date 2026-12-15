/**
 * Ce qu'un exercice mesure à chaque série, et dans quelle unité.
 * Les valeurs sont stockées en unités de base (kg, s, m) et converties à l'affichage.
 */
export type WeightUnit = "kg" | "lb";
export type DurationUnit = "s" | "min";
export type DistanceUnit = "m" | "km";

export type ExerciseMetrics = {
  reps: boolean;
  weight: WeightUnit | null;
  duration: DurationUnit | null;
  distance: DistanceUnit | null;
  /** Mesure libre (ex. « cal », « étages », « tours ») — null si désactivée. */
  custom: string | null;
};

export type MetricKey = "reps" | "weight" | "duration" | "distance" | "custom";
export const METRIC_KEYS: MetricKey[] = ["weight", "reps", "duration", "distance", "custom"];

export type SetValues = {
  reps: number | null;
  weight: number | null;
  duration: number | null;
  distance: number | null;
  custom: number | null;
};

export const EMPTY_SET: SetValues = {
  reps: null,
  weight: null,
  duration: null,
  distance: null,
  custom: null,
};

export const PRESETS: { id: string; label: string; hint: string; metrics: ExerciseMetrics }[] = [
  {
    id: "strength",
    label: "Muscu",
    hint: "Séries × reps × charge",
    metrics: { reps: true, weight: "kg", duration: null, distance: null, custom: null },
  },
  {
    id: "bodyweight",
    label: "Poids du corps",
    hint: "Séries × reps",
    metrics: { reps: true, weight: null, duration: null, distance: null, custom: null },
  },
  {
    id: "timed",
    label: "Chrono",
    hint: "Gainage, isométrie…",
    metrics: { reps: false, weight: null, duration: "s", distance: null, custom: null },
  },
  {
    id: "cardio",
    label: "Cardio",
    hint: "Distance + temps",
    metrics: { reps: false, weight: null, duration: "min", distance: "km", custom: null },
  },
];

export function activeMetrics(m: ExerciseMetrics): MetricKey[] {
  return METRIC_KEYS.filter((k) => (k === "reps" ? m.reps : m[k] !== null));
}

export function hasAnyMetric(m: ExerciseMetrics) {
  return activeMetrics(m).length > 0;
}

const LB_PER_KG = 2.2046226218;

/** Libellé court de l'unité affichée pour une métrique. */
export function unitLabel(m: ExerciseMetrics, key: MetricKey): string {
  switch (key) {
    case "reps":
      return "reps";
    case "weight":
      return m.weight ?? "kg";
    case "duration":
      return m.duration ?? "s";
    case "distance":
      return m.distance ?? "m";
    case "custom":
      return m.custom ?? "";
  }
}

export function metricName(m: ExerciseMetrics, key: MetricKey): string {
  switch (key) {
    case "reps":
      return "Reps";
    case "weight":
      return "Charge";
    case "duration":
      return "Durée";
    case "distance":
      return "Distance";
    case "custom":
      return m.custom ?? "Mesure";
  }
}

/** Valeur stockée (kg, s, m) → valeur affichée dans l'unité de l'exercice. */
export function toDisplay(m: ExerciseMetrics, key: MetricKey, base: number | null): number | null {
  if (base === null || base === undefined) return null;
  switch (key) {
    case "weight":
      return round(m.weight === "lb" ? base * LB_PER_KG : base, 2);
    case "duration":
      return round(m.duration === "min" ? base / 60 : base, 2);
    case "distance":
      return round(m.distance === "km" ? base / 1000 : base, 3);
    default:
      return base;
  }
}

/** Valeur saisie dans l'unité de l'exercice → valeur stockée (kg, s, m). */
export function fromDisplay(m: ExerciseMetrics, key: MetricKey, display: number | null): number | null {
  if (display === null || display === undefined || Number.isNaN(display)) return null;
  switch (key) {
    case "weight":
      return m.weight === "lb" ? display / LB_PER_KG : display;
    case "duration":
      return Math.round(m.duration === "min" ? display * 60 : display);
    case "distance":
      return m.distance === "km" ? display * 1000 : display;
    case "reps":
      return Math.round(display);
    default:
      return display;
  }
}

export function round(n: number, digits = 1) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

const nf = (max: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: max });

/** Formatte une durée en secondes : 45 s, 1:30, 1 h 05. */
export function formatSeconds(sec: number) {
  const s = Math.round(sec);
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")}`;
  return `${m}:${String(r).padStart(2, "0")}`;
}

/** Formatte une valeur stockée avec son unité (ex. « 80 kg », « 1:30 », « 5,2 km »). */
export function formatMetric(m: ExerciseMetrics, key: MetricKey, base: number | null): string {
  if (base === null || base === undefined) return "–";
  const d = toDisplay(m, key, base)!;
  switch (key) {
    case "reps":
      return `${nf(0).format(d)}`;
    case "weight":
      return `${nf(1).format(d)} ${unitLabel(m, key)}`;
    case "duration":
      return formatSeconds(base);
    case "distance":
      return `${nf(m.distance === "km" ? 2 : 0).format(d)} ${unitLabel(m, key)}`;
    case "custom":
      return `${nf(1).format(d)} ${m.custom ?? ""}`.trim();
  }
}

/** Résumé compact d'une série : « 10 × 80 kg », « 1:30 », « 5 km · 25:00 ». */
export function formatSet(m: ExerciseMetrics, v: SetValues): string {
  const parts: string[] = [];
  if (m.reps && v.reps !== null && m.weight && v.weight !== null) {
    parts.push(`${v.reps} × ${formatMetric(m, "weight", v.weight)}`);
  } else {
    if (m.reps && v.reps !== null) parts.push(`${v.reps} reps`);
    if (m.weight && v.weight !== null) parts.push(formatMetric(m, "weight", v.weight));
  }
  if (m.duration && v.duration !== null) parts.push(formatMetric(m, "duration", v.duration));
  if (m.distance && v.distance !== null) parts.push(formatMetric(m, "distance", v.distance));
  if (m.custom && v.custom !== null) parts.push(formatMetric(m, "custom", v.custom));
  return parts.join(" · ") || "–";
}

export function isSetEmpty(v: SetValues) {
  return (
    v.reps === null &&
    v.weight === null &&
    v.duration === null &&
    v.distance === null &&
    v.custom === null
  );
}

/** 1RM estimé (Epley). */
export function estimate1RM(weight: number, reps: number) {
  if (reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export const MUSCLES = [
  { id: "pectoraux", label: "Pectoraux" },
  { id: "dos", label: "Dos" },
  { id: "epaules", label: "Épaules" },
  { id: "biceps", label: "Biceps" },
  { id: "triceps", label: "Triceps" },
  { id: "jambes", label: "Jambes" },
  { id: "fessiers", label: "Fessiers" },
  { id: "abdos", label: "Abdos / gainage" },
  { id: "cardio", label: "Cardio" },
  { id: "full", label: "Full body" },
  { id: "autre", label: "Autre" },
] as const;

export function muscleLabel(id: string) {
  return MUSCLES.find((m) => m.id === id)?.label ?? id;
}
