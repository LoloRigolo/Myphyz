import type { ExerciseMetrics } from "./units";

const strength: ExerciseMetrics = { reps: true, weight: "kg", duration: null, distance: null, custom: null };
const bodyweight: ExerciseMetrics = { reps: true, weight: null, duration: null, distance: null, custom: null };
const timed: ExerciseMetrics = { reps: false, weight: null, duration: "s", distance: null, custom: null };
const cardio: ExerciseMetrics = { reps: false, weight: null, duration: "min", distance: "km", custom: null };

type Seed = { name: string; muscle: string; metrics: ExerciseMetrics; defaultRestSec: number };

export const DEFAULT_EXERCISES: Seed[] = [
  { name: "Développé couché", muscle: "pectoraux", metrics: strength, defaultRestSec: 150 },
  { name: "Développé incliné haltères", muscle: "pectoraux", metrics: strength, defaultRestSec: 120 },
  { name: "Écarté à la poulie", muscle: "pectoraux", metrics: strength, defaultRestSec: 75 },
  { name: "Pompes", muscle: "pectoraux", metrics: bodyweight, defaultRestSec: 60 },
  { name: "Dips", muscle: "triceps", metrics: bodyweight, defaultRestSec: 90 },
  { name: "Tractions", muscle: "dos", metrics: bodyweight, defaultRestSec: 120 },
  { name: "Rowing barre", muscle: "dos", metrics: strength, defaultRestSec: 120 },
  { name: "Tirage vertical", muscle: "dos", metrics: strength, defaultRestSec: 90 },
  { name: "Soulevé de terre", muscle: "dos", metrics: strength, defaultRestSec: 180 },
  { name: "Développé militaire", muscle: "epaules", metrics: strength, defaultRestSec: 120 },
  { name: "Élévations latérales", muscle: "epaules", metrics: strength, defaultRestSec: 60 },
  { name: "Curl haltères", muscle: "biceps", metrics: strength, defaultRestSec: 60 },
  { name: "Extension triceps poulie", muscle: "triceps", metrics: strength, defaultRestSec: 60 },
  { name: "Squat", muscle: "jambes", metrics: strength, defaultRestSec: 180 },
  { name: "Presse à cuisses", muscle: "jambes", metrics: strength, defaultRestSec: 120 },
  { name: "Fentes", muscle: "jambes", metrics: strength, defaultRestSec: 90 },
  { name: "Leg curl", muscle: "jambes", metrics: strength, defaultRestSec: 75 },
  { name: "Hip thrust", muscle: "fessiers", metrics: strength, defaultRestSec: 120 },
  { name: "Gainage", muscle: "abdos", metrics: timed, defaultRestSec: 60 },
  { name: "Crunch", muscle: "abdos", metrics: bodyweight, defaultRestSec: 45 },
  { name: "Course à pied", muscle: "cardio", metrics: cardio, defaultRestSec: 0 },
  { name: "Vélo", muscle: "cardio", metrics: cardio, defaultRestSec: 0 },
  { name: "Rameur", muscle: "cardio", metrics: { ...cardio, distance: "m" }, defaultRestSec: 0 },
  { name: "Corde à sauter", muscle: "cardio", metrics: timed, defaultRestSec: 60 },
];
