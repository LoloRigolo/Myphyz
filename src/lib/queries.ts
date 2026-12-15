import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { workout, workoutExercise, workoutSet } from "@/db/schema";
import type { SetValues } from "@/lib/units";

export type PrevSet = SetValues & { position: number };

/**
 * Dernières séries réalisées pour chaque exo (dans la séance terminée la plus récente qui le contient).
 * `excludeWorkoutId` permet d'ignorer la séance en cours.
 */
export async function lastSetsFor(
  userId: string,
  exerciseIds: string[],
  excludeWorkoutId?: string,
): Promise<Map<string, PrevSet[]>> {
  const result = new Map<string, PrevSet[]>();
  if (!exerciseIds.length) return result;

  const rows = await db
    .select({ weId: workoutExercise.id, exerciseId: workoutExercise.exerciseId })
    .from(workoutExercise)
    .innerJoin(workout, eq(workout.id, workoutExercise.workoutId))
    .where(
      and(
        eq(workout.userId, userId),
        isNotNull(workout.endedAt),
        inArray(workoutExercise.exerciseId, exerciseIds),
        excludeWorkoutId ? ne(workout.id, excludeWorkoutId) : undefined,
      ),
    )
    .orderBy(desc(workout.startedAt));

  const latest = new Map<string, string>();
  for (const r of rows) if (!latest.has(r.exerciseId)) latest.set(r.exerciseId, r.weId);
  if (!latest.size) return result;

  const sets = await db
    .select()
    .from(workoutSet)
    .where(and(inArray(workoutSet.workoutExerciseId, [...latest.values()]), eq(workoutSet.done, true)))
    .orderBy(asc(workoutSet.position));

  for (const [exId, weId] of latest) {
    result.set(
      exId,
      sets
        .filter((s) => s.workoutExerciseId === weId)
        .map((s, i) => ({
          position: i,
          reps: s.reps,
          weight: s.weight,
          duration: s.duration,
          distance: s.distance,
          custom: s.custom,
        })),
    );
  }
  return result;
}

export async function getActiveWorkout(userId: string) {
  return db.query.workout.findFirst({
    where: (w, { and, eq, isNull }) => and(eq(w.userId, userId), isNull(w.endedAt)),
    orderBy: (w, { desc }) => [desc(w.startedAt)],
    columns: { id: true, name: true, startedAt: true },
  });
}

/** Séances terminées d'un utilisateur avec leurs totaux (séries validées, volume, reps). */
export async function workoutsWithTotals(userId: string, opts: { limit?: number; offset?: number } = {}) {
  const rows = await db.query.workout.findMany({
    where: (w, { and, eq, isNotNull }) => and(eq(w.userId, userId), isNotNull(w.endedAt)),
    orderBy: (w, { desc }) => [desc(w.startedAt)],
    limit: opts.limit,
    offset: opts.offset,
    with: {
      exercises: {
        orderBy: (t, { asc }) => [asc(t.position)],
        with: {
          exercise: { columns: { name: true } },
          sets: { where: (s, { eq }) => eq(s.done, true) },
        },
      },
    },
  });
  return rows.map((w) => {
    const sets = w.exercises.flatMap((e) => e.sets);
    return {
      id: w.id,
      name: w.name,
      startedAt: w.startedAt,
      endedAt: w.endedAt!,
      rating: w.rating,
      notes: w.notes,
      exerciseNames: w.exercises.filter((e) => e.sets.length).map((e) => e.exercise.name),
      setCount: sets.length,
      reps: sets.reduce((n, s) => n + (s.reps ?? 0), 0),
      volume: sets.reduce((v, s) => v + (s.weight && s.reps ? s.weight * s.reps : 0), 0),
    };
  });
}
export type WorkoutListItem = Awaited<ReturnType<typeof workoutsWithTotals>>[number];

/** Dernières séances terminées de tout le monde (fil d'activité entre potes). */
export async function recentFeed(limit = 15, excludeUserId?: string) {
  const rows = await db.query.workout.findMany({
    where: (w, { and, isNotNull, ne }) =>
      and(isNotNull(w.endedAt), excludeUserId ? ne(w.userId, excludeUserId) : undefined),
    orderBy: (w, { desc }) => [desc(w.startedAt)],
    limit,
    with: {
      user: { columns: { id: true, name: true } },
      exercises: {
        orderBy: (t, { asc }) => [asc(t.position)],
        with: { exercise: { columns: { name: true } }, sets: { where: (s, { eq }) => eq(s.done, true) } },
      },
    },
  });
  return rows.map((w) => {
    const sets = w.exercises.flatMap((e) => e.sets);
    return {
      id: w.id,
      user: w.user,
      name: w.name,
      startedAt: w.startedAt,
      endedAt: w.endedAt!,
      rating: w.rating,
      notes: w.notes,
      exerciseNames: w.exercises.filter((e) => e.sets.length).map((e) => e.exercise.name),
      setCount: sets.length,
      reps: sets.reduce((n, s) => n + (s.reps ?? 0), 0),
      volume: sets.reduce((v, s) => v + (s.weight && s.reps ? s.weight * s.reps : 0), 0),
    };
  });
}
export type FeedItem = Awaited<ReturnType<typeof recentFeed>>[number];
