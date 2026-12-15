"use server";

import { and, asc, eq, inArray, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { exercise, program, workout, workoutExercise, workoutSet } from "@/db/schema";
import { getActiveWorkout, lastSetsFor, type PrevSet } from "@/lib/queries";
import { requireUser } from "@/lib/session";
import { isSetEmpty, type SetValues } from "@/lib/units";
import { type ActionResult, firstError, setValuesSchema } from "@/lib/validation";

export type WorkoutSetRow = typeof workoutSet.$inferSelect;
export type WorkoutExerciseWithSets = typeof workoutExercise.$inferSelect & { sets: WorkoutSetRow[] };

type Targets = {
  targetReps: number | null;
  targetWeight: number | null;
  targetDuration: number | null;
  targetDistance: number | null;
  targetCustom: number | null;
};

function targetsFrom(v: SetValues | undefined | null): Targets {
  return {
    targetReps: v?.reps ?? null,
    targetWeight: v?.weight ?? null,
    targetDuration: v?.duration ?? null,
    targetDistance: v?.distance ?? null,
    targetCustom: v?.custom ?? null,
  };
}

/** Objectif programme en priorité, sinon ce qui a été fait la dernière fois à la même série. */
function mergeTargets(program: Targets | null, prev: PrevSet | undefined): Targets {
  const p = targetsFrom(prev);
  if (!program) return p;
  return {
    targetReps: program.targetReps ?? p.targetReps,
    targetWeight: program.targetWeight ?? p.targetWeight,
    targetDuration: program.targetDuration ?? p.targetDuration,
    targetDistance: program.targetDistance ?? p.targetDistance,
    targetCustom: program.targetCustom ?? p.targetCustom,
  };
}

async function ownWorkout(workoutId: string, userId: string) {
  return db.query.workout.findFirst({
    where: and(eq(workout.id, workoutId), eq(workout.userId, userId)),
  });
}

async function ownWorkoutExercise(weId: string, userId: string) {
  const [row] = await db
    .select({ we: workoutExercise, w: workout })
    .from(workoutExercise)
    .innerJoin(workout, eq(workout.id, workoutExercise.workoutId))
    .where(and(eq(workoutExercise.id, weId), eq(workout.userId, userId)));
  return row;
}

async function ownSet(setId: string, userId: string) {
  const [row] = await db
    .select({ set: workoutSet, we: workoutExercise })
    .from(workoutSet)
    .innerJoin(workoutExercise, eq(workoutExercise.id, workoutSet.workoutExerciseId))
    .innerJoin(workout, eq(workout.id, workoutExercise.workoutId))
    .where(and(eq(workoutSet.id, setId), eq(workout.userId, userId)));
  return row;
}

/* ------------------------------------------------------------------ */

export async function startWorkout(
  programId: string | null,
  opts?: { startedAt?: string },
): Promise<ActionResult<{ id: string; resumed: boolean }>> {
  const user = await requireUser();

  // une seule séance en cours à la fois
  const active = await getActiveWorkout(user.id);
  if (active && !opts?.startedAt) return { ok: true, data: { id: active.id, resumed: true } };

  const prog = programId
    ? await db.query.program.findFirst({
        where: and(eq(program.id, programId), eq(program.userId, user.id)),
        with: { items: { orderBy: (t, { asc }) => [asc(t.position)] } },
      })
    : null;
  if (programId && !prog) return { ok: false, error: "Programme introuvable" };

  const startedAt = opts?.startedAt ? new Date(opts.startedAt) : new Date();
  if (Number.isNaN(startedAt.getTime())) return { ok: false, error: "Date invalide" };

  const [w] = await db
    .insert(workout)
    .values({
      userId: user.id,
      programId: prog?.id ?? null,
      name: prog?.name ?? "Séance libre",
      startedAt,
      // séance passée ajoutée après coup : déjà « terminée », on la remplit ensuite
      endedAt: opts?.startedAt ? new Date(startedAt.getTime() + 60 * 60 * 1000) : null,
    })
    .returning({ id: workout.id });

  if (prog?.items.length) {
    const prev = await lastSetsFor(user.id, prog.items.map((i) => i.exerciseId));
    const wes = prog.items.map((item, position) => ({
      id: crypto.randomUUID(),
      workoutId: w.id,
      exerciseId: item.exerciseId,
      position,
      restSec: item.restSec,
      notes: item.notes,
    }));
    const sets = prog.items.flatMap((item, i) =>
      Array.from({ length: item.sets }, (_, position) => ({
        workoutExerciseId: wes[i].id,
        position,
        ...mergeTargets(item, prev.get(item.exerciseId)?.[position] ?? prev.get(item.exerciseId)?.at(-1)),
      })),
    );
    await db.batch([db.insert(workoutExercise).values(wes), db.insert(workoutSet).values(sets)]);
  }

  revalidatePath("/");
  return { ok: true, data: { id: w.id, resumed: false } };
}

export async function addWorkoutExercises(
  workoutId: string,
  exerciseIds: string[],
): Promise<ActionResult<{ items: WorkoutExerciseWithSets[]; prev: Record<string, PrevSet[]> }>> {
  const user = await requireUser();
  const w = await ownWorkout(workoutId, user.id);
  if (!w) return { ok: false, error: "Séance introuvable" };
  const exs = await db.query.exercise.findMany({
    where: and(eq(exercise.userId, user.id), inArray(exercise.id, exerciseIds)),
  });
  if (!exs.length) return { ok: false, error: "Exercice introuvable" };

  const [{ value: maxPos }] = await db
    .select({ value: max(workoutExercise.position) })
    .from(workoutExercise)
    .where(eq(workoutExercise.workoutId, workoutId));
  const prev = await lastSetsFor(user.id, exerciseIds, workoutId);

  const created: WorkoutExerciseWithSets[] = [];
  let pos = (maxPos ?? -1) + 1;
  for (const exId of exerciseIds) {
    const ex = exs.find((e) => e.id === exId);
    if (!ex) continue;
    const last = prev.get(exId) ?? [];
    const count = last.length || (ex.metrics.distance ? 1 : 3);
    const weId = crypto.randomUUID();
    const we = { id: weId, workoutId, exerciseId: exId, position: pos++, restSec: null, notes: null };
    const sets: WorkoutSetRow[] = Array.from({ length: count }, (_, position) => ({
      id: crypto.randomUUID(),
      workoutExerciseId: weId,
      position,
      reps: null,
      weight: null,
      duration: null,
      distance: null,
      custom: null,
      done: false,
      ...mergeTargets(null, last[position] ?? last.at(-1)),
    }));
    await db.batch([db.insert(workoutExercise).values(we), db.insert(workoutSet).values(sets)]);
    created.push({ ...we, sets });
  }
  return { ok: true, data: { items: created, prev: Object.fromEntries(prev) } };
}

export async function removeWorkoutExercise(weId: string): Promise<ActionResult> {
  const user = await requireUser();
  const row = await ownWorkoutExercise(weId, user.id);
  if (!row) return { ok: false, error: "Introuvable" };
  await db.delete(workoutExercise).where(eq(workoutExercise.id, weId));
  return { ok: true, data: undefined };
}

export async function reorderWorkoutExercises(workoutId: string, orderedIds: string[]): Promise<ActionResult> {
  const user = await requireUser();
  const w = await ownWorkout(workoutId, user.id);
  if (!w) return { ok: false, error: "Séance introuvable" };
  const updates = orderedIds.map((id, position) =>
    db
      .update(workoutExercise)
      .set({ position })
      .where(and(eq(workoutExercise.id, id), eq(workoutExercise.workoutId, workoutId))),
  );
  if (updates.length) await db.batch(updates as [(typeof updates)[number], ...typeof updates]);
  return { ok: true, data: undefined };
}

export async function updateWorkoutExerciseNotes(weId: string, notes: string | null): Promise<ActionResult> {
  const user = await requireUser();
  const row = await ownWorkoutExercise(weId, user.id);
  if (!row) return { ok: false, error: "Introuvable" };
  await db
    .update(workoutExercise)
    .set({ notes: notes?.trim().slice(0, 300) || null })
    .where(eq(workoutExercise.id, weId));
  return { ok: true, data: undefined };
}

export async function addSet(weId: string): Promise<ActionResult<WorkoutSetRow>> {
  const user = await requireUser();
  const row = await ownWorkoutExercise(weId, user.id);
  if (!row) return { ok: false, error: "Introuvable" };
  const existing = await db
    .select()
    .from(workoutSet)
    .where(eq(workoutSet.workoutExerciseId, weId))
    .orderBy(asc(workoutSet.position));
  const last = existing.at(-1);
  // la nouvelle série reprend la précédente (valeurs faites, sinon objectifs)
  const base: SetValues | null = last
    ? {
        reps: last.reps ?? last.targetReps,
        weight: last.weight ?? last.targetWeight,
        duration: last.duration ?? last.targetDuration,
        distance: last.distance ?? last.targetDistance,
        custom: last.custom ?? last.targetCustom,
      }
    : null;
  const [created] = await db
    .insert(workoutSet)
    .values({ workoutExerciseId: weId, position: (last?.position ?? -1) + 1, ...targetsFrom(base) })
    .returning();
  return { ok: true, data: created };
}

const updateSetInput = setValuesSchema.extend({ done: z.boolean() });

export async function updateSet(setId: string, input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = updateSetInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const row = await ownSet(setId, user.id);
  if (!row) return { ok: false, error: "Série introuvable" };
  await db.update(workoutSet).set(parsed.data).where(eq(workoutSet.id, setId));
  return { ok: true, data: undefined };
}

export async function removeSet(setId: string): Promise<ActionResult> {
  const user = await requireUser();
  const row = await ownSet(setId, user.id);
  if (!row) return { ok: false, error: "Série introuvable" };
  await db.delete(workoutSet).where(eq(workoutSet.id, setId));
  return { ok: true, data: undefined };
}

const metaInput = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  startedAt: z.string().datetime({ offset: true }).optional(),
  endedAt: z.string().datetime({ offset: true }).optional(),
});

export async function updateWorkoutMeta(workoutId: string, input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = metaInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const w = await ownWorkout(workoutId, user.id);
  if (!w) return { ok: false, error: "Séance introuvable" };
  const { startedAt, endedAt, ...rest } = parsed.data;
  await db
    .update(workout)
    .set({
      ...rest,
      ...(startedAt ? { startedAt: new Date(startedAt) } : {}),
      ...(endedAt && w.endedAt ? { endedAt: new Date(endedAt) } : {}),
    })
    .where(eq(workout.id, workoutId));
  revalidatePath(`/workout/${workoutId}`);
  revalidatePath("/history");
  return { ok: true, data: undefined };
}

/**
 * Termine la séance : les séries remplies sont validées, les séries vides non faites
 * sont supprimées, et les exos sans aucune série aussi.
 */
export async function finishWorkout(
  workoutId: string,
  input: { notes?: string | null; rating?: number | null },
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const w = await ownWorkout(workoutId, user.id);
  if (!w) return { ok: false, error: "Séance introuvable" };

  const wes = await db.query.workoutExercise.findMany({
    where: eq(workoutExercise.workoutId, workoutId),
    with: { sets: true },
  });

  const toDelete: string[] = [];
  const toMarkDone: string[] = [];
  const emptyExercises: string[] = [];
  for (const we of wes) {
    let kept = 0;
    for (const s of we.sets) {
      if (s.done) kept++;
      else if (isSetEmpty(s)) toDelete.push(s.id);
      else {
        toMarkDone.push(s.id);
        kept++;
      }
    }
    if (kept === 0) emptyExercises.push(we.id);
  }

  const ops = [
    db
      .update(workout)
      .set({
        endedAt: w.endedAt ?? new Date(),
        notes: input.notes?.trim().slice(0, 1000) || null,
        rating: input.rating && input.rating >= 1 && input.rating <= 5 ? Math.round(input.rating) : null,
      })
      .where(eq(workout.id, workoutId)),
    ...(toDelete.length ? [db.delete(workoutSet).where(inArray(workoutSet.id, toDelete))] : []),
    ...(toMarkDone.length ? [db.update(workoutSet).set({ done: true }).where(inArray(workoutSet.id, toMarkDone))] : []),
    ...(emptyExercises.length ? [db.delete(workoutExercise).where(inArray(workoutExercise.id, emptyExercises))] : []),
  ];
  await db.batch(ops as [(typeof ops)[number], ...typeof ops]);

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/stats");
  return { ok: true, data: { id: workoutId } };
}

export async function deleteWorkout(workoutId: string): Promise<ActionResult> {
  const user = await requireUser();
  await db.delete(workout).where(and(eq(workout.id, workoutId), eq(workout.userId, user.id)));
  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/stats");
  return { ok: true, data: undefined };
}
