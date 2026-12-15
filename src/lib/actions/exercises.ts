"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { exercise, workoutExercise } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { DEFAULT_EXERCISES } from "@/lib/default-exercises";
import { type ActionResult, exerciseInput, firstError } from "@/lib/validation";

export async function createExercise(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = exerciseInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const [row] = await db
    .insert(exercise)
    .values({ ...parsed.data, userId: user.id })
    .returning({ id: exercise.id });
  revalidatePath("/exercises");
  return { ok: true, data: { id: row.id } };
}

export async function updateExercise(id: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = exerciseInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const res = await db
    .update(exercise)
    .set(parsed.data)
    .where(and(eq(exercise.id, id), eq(exercise.userId, user.id)))
    .returning({ id: exercise.id });
  if (!res.length) return { ok: false, error: "Exercice introuvable" };
  revalidatePath("/exercises");
  revalidatePath(`/exercises/${id}`);
  return { ok: true, data: { id } };
}

/** Supprime l'exo s'il n'a jamais été fait, sinon l'archive pour garder l'historique. */
export async function deleteExercise(id: string): Promise<ActionResult<{ archived: boolean }>> {
  const user = await requireUser();
  const owned = await db.query.exercise.findFirst({
    where: and(eq(exercise.id, id), eq(exercise.userId, user.id)),
    columns: { id: true },
  });
  if (!owned) return { ok: false, error: "Exercice introuvable" };

  const used = await db.query.workoutExercise.findFirst({
    where: eq(workoutExercise.exerciseId, id),
    columns: { id: true },
  });
  if (used) {
    await db.update(exercise).set({ archived: true }).where(eq(exercise.id, id));
  } else {
    await db.delete(exercise).where(eq(exercise.id, id));
  }
  revalidatePath("/exercises");
  revalidatePath("/programs");
  return { ok: true, data: { archived: Boolean(used) } };
}

export async function restoreExercise(id: string): Promise<ActionResult> {
  const user = await requireUser();
  await db
    .update(exercise)
    .set({ archived: false })
    .where(and(eq(exercise.id, id), eq(exercise.userId, user.id)));
  revalidatePath("/exercises");
  return { ok: true, data: undefined };
}

/** Ajoute la bibliothèque de base (ignore les exos déjà présents par nom). */
export async function seedDefaultExercises(): Promise<ActionResult<{ added: number }>> {
  const user = await requireUser();
  const existing = await db.query.exercise.findMany({
    where: eq(exercise.userId, user.id),
    columns: { name: true },
  });
  const names = new Set(existing.map((e) => e.name.toLowerCase()));
  const toAdd = DEFAULT_EXERCISES.filter((e) => !names.has(e.name.toLowerCase()));
  if (toAdd.length) {
    await db.insert(exercise).values(toAdd.map((e) => ({ ...e, userId: user.id, notes: null })));
  }
  revalidatePath("/exercises");
  return { ok: true, data: { added: toAdd.length } };
}
