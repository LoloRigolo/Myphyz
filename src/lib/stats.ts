import "server-only";
import { and, asc, eq, gte, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { exercise, workout, workoutExercise, workoutSet } from "@/db/schema";
import { addDays, startOfWeek, TZ } from "@/lib/dates";
import { bestScore, primaryOf, scoreSet } from "@/lib/metrics";
import { type ExerciseMetrics, muscleLabel, type SetValues } from "@/lib/units";

export const RANGES = [
  { id: "4w", label: "4 sem.", weeks: 4 },
  { id: "3m", label: "3 mois", weeks: 13 },
  { id: "6m", label: "6 mois", weeks: 26 },
  { id: "1y", label: "1 an", weeks: 52 },
  { id: "all", label: "Tout", weeks: null },
] as const;
export type RangeId = (typeof RANGES)[number]["id"];

export function parseRange(v: unknown): (typeof RANGES)[number] {
  return RANGES.find((r) => r.id === v) ?? RANGES[1];
}

type Row = {
  workoutId: string;
  startedAt: Date;
  endedAt: Date | null;
  exerciseId: string;
  name: string;
  muscle: string;
  metrics: ExerciseMetrics;
  set: SetValues;
};

async function doneSets(userId: string, since: Date | null) {
  const rows = await db
    .select({
      workoutId: workout.id,
      startedAt: workout.startedAt,
      endedAt: workout.endedAt,
      exerciseId: exercise.id,
      name: exercise.name,
      muscle: exercise.muscle,
      metrics: exercise.metrics,
      reps: workoutSet.reps,
      weight: workoutSet.weight,
      duration: workoutSet.duration,
      distance: workoutSet.distance,
      custom: workoutSet.custom,
    })
    .from(workoutSet)
    .innerJoin(workoutExercise, eq(workoutExercise.id, workoutSet.workoutExerciseId))
    .innerJoin(workout, eq(workout.id, workoutExercise.workoutId))
    .innerJoin(exercise, eq(exercise.id, workoutExercise.exerciseId))
    .where(
      and(
        eq(workout.userId, userId),
        isNotNull(workout.endedAt),
        eq(workoutSet.done, true),
        since ? gte(workout.startedAt, since) : undefined,
      ),
    )
    .orderBy(asc(workout.startedAt));
  return rows.map<Row>((r) => ({
    workoutId: r.workoutId,
    startedAt: r.startedAt,
    endedAt: r.endedAt,
    exerciseId: r.exerciseId,
    name: r.name,
    muscle: r.muscle,
    metrics: r.metrics,
    set: { reps: r.reps, weight: r.weight, duration: r.duration, distance: r.distance, custom: r.custom },
  }));
}

const monthKey = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, month: "2-digit", year: "numeric" });
const monthLabel = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, month: "short" });
const monthLong = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, month: "long", year: "numeric" });
const dayShort = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, day: "numeric", month: "short" });

export type Bucket = { key: string; axisLabel: string; tipLabel: string; sessions: number; volume: number; minutes: number; current: boolean };

export async function getOverview(userId: string, range: (typeof RANGES)[number], now = new Date()) {
  const since = range.weeks ? startOfWeek(addDays(now, -(range.weeks - 1) * 7)) : null;

  const [sessions, rows] = await Promise.all([
    db
      .select({ id: workout.id, startedAt: workout.startedAt, endedAt: workout.endedAt })
      .from(workout)
      .where(
        and(eq(workout.userId, userId), isNotNull(workout.endedAt), since ? gte(workout.startedAt, since) : undefined),
      )
      .orderBy(asc(workout.startedAt)),
    doneSets(userId, since),
  ]);

  const start = since ?? (sessions[0] ? startOfWeek(sessions[0].startedAt) : startOfWeek(now));
  const totalWeeks = Math.max(1, Math.round((startOfWeek(now).getTime() - start.getTime()) / (7 * 86_400_000)) + 1);
  const byMonth = totalWeeks > 26;

  // buckets (semaines, ou mois pour les longues périodes)
  const buckets: Bucket[] = [];
  const index = new Map<string, Bucket>();
  if (byMonth) {
    let d = start;
    while (d <= now) {
      const key = monthKey.format(d);
      if (!index.has(key)) {
        const b = { key, axisLabel: monthLabel.format(d).replace(".", ""), tipLabel: monthLong.format(d), sessions: 0, volume: 0, minutes: 0, current: key === monthKey.format(now) };
        buckets.push(b);
        index.set(key, b);
      }
      d = addDays(d, 7);
    }
  } else {
    for (let i = 0; i < totalWeeks; i++) {
      const w = startOfWeek(addDays(start, i * 7));
      const key = String(w.getTime());
      if (index.has(key)) continue;
      const b = {
        key,
        axisLabel: dayShort.format(w).replace(".", ""),
        tipLabel: `Semaine du ${dayShort.format(w)}`,
        sessions: 0,
        volume: 0,
        minutes: 0,
        current: w.getTime() === startOfWeek(now).getTime(),
      };
      buckets.push(b);
      index.set(key, b);
    }
  }
  const bucketOf = (d: Date) => index.get(byMonth ? monthKey.format(d) : String(startOfWeek(d).getTime()));

  for (const s of sessions) {
    const b = bucketOf(s.startedAt);
    if (!b) continue;
    b.sessions++;
    if (s.endedAt) b.minutes += Math.max(0, (s.endedAt.getTime() - s.startedAt.getTime()) / 60000);
  }
  for (const r of rows) {
    const b = bucketOf(r.startedAt);
    if (b && r.set.weight && r.set.reps) b.volume += r.set.weight * r.set.reps;
  }

  // séries par groupe musculaire
  const muscles = new Map<string, number>();
  for (const r of rows) muscles.set(r.muscle, (muscles.get(r.muscle) ?? 0) + 1);
  const muscleRows = [...muscles.entries()]
    .map(([id, value]) => ({ label: muscleLabel(id), value }))
    .sort((a, b) => b.value - a.value);

  // meilleures perfs par exo sur la période
  const perExercise = new Map<string, { id: string; name: string; metrics: ExerciseMetrics; best: number; at: Date; sessions: Set<string> }>();
  for (const r of rows) {
    const p = primaryOf(r.metrics);
    const v = scoreSet(p, r.set);
    let e = perExercise.get(r.exerciseId);
    if (!e) {
      e = { id: r.exerciseId, name: r.name, metrics: r.metrics, best: -Infinity, at: r.startedAt, sessions: new Set() };
      perExercise.set(r.exerciseId, e);
    }
    e.sessions.add(r.workoutId);
    if (v !== null && v > e.best) {
      e.best = v;
      e.at = r.startedAt;
    }
  }
  const bests = [...perExercise.values()]
    .filter((e) => e.best > -Infinity)
    .map((e) => ({ ...e, sessionCount: e.sessions.size }))
    .sort((a, b) => b.sessionCount - a.sessionCount || a.name.localeCompare(b.name));

  const totalMinutes = sessions.reduce(
    (m, s) => m + (s.endedAt ? Math.max(0, (s.endedAt.getTime() - s.startedAt.getTime()) / 60000) : 0),
    0,
  );

  return {
    byMonth,
    buckets,
    totals: {
      sessions: sessions.length,
      minutes: Math.round(totalMinutes),
      avgMinutes: sessions.length ? Math.round(totalMinutes / sessions.length) : 0,
      sets: rows.length,
      volume: rows.reduce((v, r) => v + (r.set.weight && r.set.reps ? r.set.weight * r.set.reps : 0), 0),
    },
    muscleRows,
    bests,
  };
}

/** Progression d'un exo : meilleure valeur par séance + détail. */
export async function getExerciseProgress(userId: string, exerciseId: string, range: (typeof RANGES)[number], now = new Date()) {
  const ex = await db.query.exercise.findFirst({
    where: and(eq(exercise.id, exerciseId), eq(exercise.userId, userId)),
  });
  if (!ex) return null;
  const since = range.weeks ? startOfWeek(addDays(now, -(range.weeks - 1) * 7)) : null;

  const rows = (await doneSets(userId, since)).filter((r) => r.exerciseId === exerciseId);
  const p = primaryOf(ex.metrics);
  const byWorkout = new Map<string, { workoutId: string; at: Date; sets: SetValues[] }>();
  for (const r of rows) {
    let w = byWorkout.get(r.workoutId);
    if (!w) {
      w = { workoutId: r.workoutId, at: r.startedAt, sets: [] };
      byWorkout.set(r.workoutId, w);
    }
    w.sets.push(r.set);
  }
  let runningBest = -Infinity;
  const sessions = [...byWorkout.values()].map((w) => {
    const best = bestScore(p, w.sets);
    const bestSet = w.sets.reduce<SetValues | null>((acc, s) => {
      const v = scoreSet(p, s);
      return v !== null && (acc === null || v > (scoreSet(p, acc) ?? -Infinity)) ? s : acc;
    }, null);
    const isPr = best !== null && best > runningBest;
    if (best !== null && best > runningBest) runningBest = best;
    return { ...w, best, bestSet, isPr, volume: w.sets.reduce((v, s) => v + (s.weight && s.reps ? s.weight * s.reps : 0), 0) };
  });

  return { exercise: ex, primary: p, sessions };
}
