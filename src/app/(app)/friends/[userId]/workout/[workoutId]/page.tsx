import { and, eq, isNotNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { WorkoutSummary } from "@/components/workout/workout-summary";
import { db } from "@/db";
import { exercise, workout } from "@/db/schema";
import { requireUser } from "@/lib/session";

export default async function FriendWorkoutPage({ params }: PageProps<"/friends/[userId]/workout/[workoutId]">) {
  await requireUser();
  const { userId, workoutId } = await params;
  const w = await db.query.workout.findFirst({
    where: and(eq(workout.id, workoutId), eq(workout.userId, userId), isNotNull(workout.endedAt)),
    with: {
      user: { columns: { name: true } },
      exercises: {
        orderBy: (t, { asc }) => [asc(t.position)],
        with: { sets: { orderBy: (t, { asc }) => [asc(t.position)] } },
      },
    },
  });
  if (!w) notFound();
  const library = await db.query.exercise.findMany({
    where: eq(exercise.userId, userId),
    columns: { id: true, name: true, muscle: true, metrics: true },
  });
  return <WorkoutSummary workout={w} library={library} userId={userId} readOnly ownerName={w.user.name} />;
}
