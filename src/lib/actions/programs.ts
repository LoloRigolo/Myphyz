"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { exercise, program, programExercise } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { type ActionResult, firstError, programInput } from "@/lib/validation";

/** Crée (id null) ou remplace un programme et toute sa liste d'exos. */
export async function saveProgram(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = programInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { name, description, items } = parsed.data;

  // tous les exos doivent appartenir à l'utilisateur
  const exIds = [...new Set(items.map((i) => i.exerciseId))];
  if (exIds.length) {
    const owned = await db
      .select({ id: exercise.id })
      .from(exercise)
      .where(and(eq(exercise.userId, user.id), inArray(exercise.id, exIds)));
    if (owned.length !== exIds.length) return { ok: false, error: "Exercice inconnu" };
  }

  let programId = id;
  if (programId) {
    const res = await db
      .update(program)
      .set({ name, description })
      .where(and(eq(program.id, programId), eq(program.userId, user.id)))
      .returning({ id: program.id });
    if (!res.length) return { ok: false, error: "Programme introuvable" };
  } else {
    const [row] = await db
      .insert(program)
      .values({ name, description, userId: user.id })
      .returning({ id: program.id });
    programId = row.id;
  }

  const clear = db.delete(programExercise).where(eq(programExercise.programId, programId));
  if (items.length) {
    await db.batch([
      clear,
      db.insert(programExercise).values(items.map((item, position) => ({ ...item, programId: programId!, position }))),
    ]);
  } else {
    await clear;
  }

  revalidatePath("/programs");
  revalidatePath(`/programs/${programId}`);
  return { ok: true, data: { id: programId } };
}

export async function deleteProgram(id: string): Promise<ActionResult> {
  const user = await requireUser();
  await db.delete(program).where(and(eq(program.id, id), eq(program.userId, user.id)));
  revalidatePath("/programs");
  return { ok: true, data: undefined };
}

export async function duplicateProgram(id: string): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const src = await db.query.program.findFirst({
    where: and(eq(program.id, id), eq(program.userId, user.id)),
    with: { items: { orderBy: (t, { asc }) => [asc(t.position)] } },
  });
  if (!src) return { ok: false, error: "Programme introuvable" };
  return saveProgram(null, {
    name: `${src.name} (copie)`.slice(0, 60),
    description: src.description,
    items: src.items.map(stripItem),
  });
}

/**
 * Copie le programme d'un pote dans sa propre bibliothèque.
 * Les exos sont associés par nom (insensible à la casse) ; ceux qui manquent sont créés.
 */
export async function copyProgramFrom(id: string): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const src = await db.query.program.findFirst({
    where: eq(program.id, id),
    with: {
      items: { orderBy: (t, { asc }) => [asc(t.position)], with: { exercise: true } },
    },
  });
  if (!src) return { ok: false, error: "Programme introuvable" };

  const mine = await db.query.exercise.findMany({ where: eq(exercise.userId, user.id) });
  const byName = new Map(mine.map((e) => [e.name.toLowerCase(), e.id]));

  const items = [];
  for (const item of src.items) {
    const key = item.exercise.name.toLowerCase();
    let exId = byName.get(key);
    if (!exId) {
      const { name, muscle, metrics, defaultRestSec, notes } = item.exercise;
      const [row] = await db
        .insert(exercise)
        .values({ name, muscle, metrics, defaultRestSec, notes, userId: user.id })
        .returning({ id: exercise.id });
      exId = row.id;
      byName.set(key, exId);
    }
    items.push({ ...stripItem(item), exerciseId: exId });
  }
  revalidatePath("/exercises");
  return saveProgram(null, { name: src.name, description: src.description, items });
}

function stripItem(i: typeof programExercise.$inferSelect) {
  return {
    exerciseId: i.exerciseId,
    sets: i.sets,
    targetReps: i.targetReps,
    targetWeight: i.targetWeight,
    targetDuration: i.targetDuration,
    targetDistance: i.targetDistance,
    targetCustom: i.targetCustom,
    restSec: i.restSec,
    notes: i.notes,
  };
}
