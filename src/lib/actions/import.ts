"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { exercise } from "@/db/schema";
import { saveProgram } from "@/lib/actions/programs";
import { fallbackMetrics, type ImportedProgram, normalizeName, parseProgramsJson, targetsToBase } from "@/lib/program-json";
import { requireUser } from "@/lib/session";
import { type ExerciseMetrics, formatSet } from "@/lib/units";
import type { ActionResult } from "@/lib/validation";

export type ImportPreview = {
  programs: {
    name: string;
    description: string | null;
    items: { name: string; isNew: boolean; sets: number; target: string; rest: number | null }[];
  }[];
  newExercises: string[];
};

async function library(userId: string) {
  const rows = await db.query.exercise.findMany({
    where: eq(exercise.userId, userId),
    columns: { id: true, name: true, metrics: true, archived: true },
  });
  // un exo actif est prioritaire sur un archivé du même nom
  const map = new Map<string, (typeof rows)[number]>();
  for (const r of rows.sort((a, b) => Number(b.archived) - Number(a.archived))) map.set(normalizeName(r.name), r);
  return map;
}

function plan(programs: ImportedProgram[], lib: Awaited<ReturnType<typeof library>>) {
  const newExercises = new Map<string, { name: string; muscle: string; metrics: ExerciseMetrics; rest: number | null }>();
  for (const p of programs)
    for (const i of p.items) {
      const key = normalizeName(i.name);
      if (!lib.has(key) && !newExercises.has(key))
        newExercises.set(key, { name: i.name, muscle: i.muscle, metrics: fallbackMetrics(i), rest: i.restSec });
    }
  return newExercises;
}

export async function previewImport(text: string): Promise<ActionResult<ImportPreview>> {
  const user = await requireUser();
  const parsed = parseProgramsJson(text);
  if (!parsed.ok) return parsed;
  const lib = await library(user.id);
  const toCreate = plan(parsed.programs, lib);

  return {
    ok: true,
    data: {
      newExercises: [...toCreate.values()].map((e) => e.name),
      programs: parsed.programs.map((p) => ({
        name: p.name,
        description: p.description,
        items: p.items.map((i) => {
          const key = normalizeName(i.name);
          const existing = lib.get(key);
          const metrics = existing?.metrics ?? toCreate.get(key)!.metrics;
          const t = targetsToBase(i, i.metrics ?? metrics);
          return {
            name: existing?.name ?? i.name,
            isNew: !existing,
            sets: i.sets,
            rest: i.restSec,
            target: formatSet(metrics, {
              reps: t.targetReps,
              weight: t.targetWeight,
              duration: t.targetDuration,
              distance: t.targetDistance,
              custom: t.targetCustom,
            }),
          };
        }),
      })),
    },
  };
}

export async function importPrograms(text: string): Promise<ActionResult<{ ids: string[]; created: number }>> {
  const user = await requireUser();
  const parsed = parseProgramsJson(text);
  if (!parsed.ok) return parsed;
  const lib = await library(user.id);
  const toCreate = plan(parsed.programs, lib);

  const ids = new Map<string, string>();
  for (const [key, l] of lib) ids.set(key, l.id);
  if (toCreate.size) {
    const rows = await db
      .insert(exercise)
      .values(
        [...toCreate.values()].map((e) => ({
          userId: user.id,
          name: e.name,
          muscle: e.muscle,
          metrics: e.metrics,
          defaultRestSec: e.rest ?? 90,
          notes: null,
        })),
      )
      .returning({ id: exercise.id, name: exercise.name });
    for (const r of rows) ids.set(normalizeName(r.name), r.id);
  }
  // les exos archivés réutilisés reviennent dans la bibliothèque
  for (const p of parsed.programs)
    for (const i of p.items) {
      const l = lib.get(normalizeName(i.name));
      if (l?.archived) await db.update(exercise).set({ archived: false }).where(eq(exercise.id, l.id));
    }

  const created: string[] = [];
  for (const p of parsed.programs) {
    const res = await saveProgram(null, {
      name: p.name,
      description: p.description,
      items: p.items.map((i) => {
        const key = normalizeName(i.name);
        const metrics = lib.get(key)?.metrics ?? toCreate.get(key)!.metrics;
        return {
          exerciseId: ids.get(key)!,
          sets: i.sets,
          ...targetsToBase(i, i.metrics ?? metrics),
          restSec: i.restSec,
          notes: i.notes,
        };
      }),
    });
    if (!res.ok) return { ok: false, error: `« ${p.name} » : ${res.error}` };
    created.push(res.data.id);
  }

  revalidatePath("/programs");
  revalidatePath("/exercises");
  return { ok: true, data: { ids: created, created: toCreate.size } };
}
