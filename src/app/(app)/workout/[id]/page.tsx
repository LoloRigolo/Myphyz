import { and, asc, eq, inArray, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import { WorkoutRunner } from "@/components/workout/workout-runner";
import { WorkoutSummary } from "@/components/workout/workout-summary";
import { db } from "@/db";
import { exercise, workout } from "@/db/schema";
import { lastSetsFor } from "@/lib/queries";
import { requireUser } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/workout/[id]">) {
  const { id } = await params;
  const w = await db.query.workout.findFirst({ where: eq(workout.id, id), columns: { name: true } });
  return { title: w?.name ?? "Séance" };
}

export default async function WorkoutPage({ params, searchParams }: PageProps<"/workout/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const edit = (await searchParams).edit === "1";

  const w = await db.query.workout.findFirst({
    where: and(eq(workout.id, id), eq(workout.userId, user.id)),
    with: {
      exercises: {
        orderBy: (t, { asc }) => [asc(t.position)],
        with: { sets: { orderBy: (t, { asc }) => [asc(t.position)] } },
      },
    },
  });
  if (!w) notFound();

  const usedIds = [...new Set(w.exercises.map((e) => e.exerciseId))];
  const library = await db.query.exercise.findMany({
    where: and(
      eq(exercise.userId, user.id),
      usedIds.length ? or(eq(exercise.archived, false), inArray(exercise.id, usedIds)) : eq(exercise.archived, false),
    ),
    orderBy: [asc(exercise.name)],
    columns: { id: true, name: true, muscle: true, metrics: true, defaultRestSec: true, archived: true },
  });

  if (w.endedAt && !edit) {
    return <WorkoutSummary workout={w} library={library} userId={user.id} />;
  }

  const prev = await lastSetsFor(user.id, usedIds, w.id);

  return (
    <WorkoutRunner
      workout={{
        id: w.id,
        name: w.name,
        startedAt: w.startedAt.getTime(),
        endedAt: w.endedAt?.getTime() ?? null,
        notes: w.notes,
        rating: w.rating,
      }}
      initialItems={w.exercises.map((e) => ({
        id: e.id,
        exerciseId: e.exerciseId,
        restSec: e.restSec,
        notes: e.notes,
        sets: e.sets,
      }))}
      initialPrev={Object.fromEntries(prev)}
      library={library.filter((e) => !e.archived || usedIds.includes(e.id))}
    />
  );
}
