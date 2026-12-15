import { and, eq, inArray, lt } from "drizzle-orm";
import { Pencil, Trophy } from "lucide-react";
import { Badge, Card, LinkButton, Stat } from "@/components/ui";
import { db } from "@/db";
import { workout as workoutT, workoutExercise, workoutSet } from "@/db/schema";
import { durationMinutes, formatDay, formatMinutes, formatTime } from "@/lib/dates";
import { bestScore, formatPrimary, formatVolume, PRIMARY_LABEL, primaryOf, volumeOf } from "@/lib/metrics";
import { type ExerciseMetrics, formatSet, muscleLabel } from "@/lib/units";

type Workout = typeof workoutT.$inferSelect & {
  exercises: (typeof workoutExercise.$inferSelect & { sets: (typeof workoutSet.$inferSelect)[] })[];
};
type Lib = { id: string; name: string; muscle: string; metrics: ExerciseMetrics }[];

const RATING = ["", "😵 Galère", "😮‍💨 Dur", "🙂 Correct", "💪 Bien", "🔥 Énorme"];

/** Récap d'une séance terminée, avec les records battus. */
export async function WorkoutSummary({
  workout: w,
  library,
  userId,
  readOnly = false,
  ownerName,
}: {
  workout: Workout;
  library: Lib;
  userId: string;
  readOnly?: boolean;
  ownerName?: string;
}) {
  const lib = new Map(library.map((e) => [e.id, e]));
  const done = w.exercises.flatMap((e) => e.sets.filter((s) => s.done));
  const minutes = durationMinutes(w.startedAt, w.endedAt);
  const vol = volumeOf(done);
  const reps = done.reduce((n, s) => n + (s.reps ?? 0), 0);

  // records : meilleure perf de cette séance vs tout ce qui a été fait avant
  const exIds = [...new Set(w.exercises.map((e) => e.exerciseId))];
  const before = exIds.length
    ? await db
        .select({ exerciseId: workoutExercise.exerciseId, set: workoutSet })
        .from(workoutSet)
        .innerJoin(workoutExercise, eq(workoutExercise.id, workoutSet.workoutExerciseId))
        .innerJoin(workoutT, eq(workoutT.id, workoutExercise.workoutId))
        .where(
          and(
            eq(workoutT.userId, userId),
            lt(workoutT.startedAt, w.startedAt),
            inArray(workoutExercise.exerciseId, exIds),
            eq(workoutSet.done, true),
          ),
        )
    : [];

  const prs = new Set<string>();
  for (const we of w.exercises) {
    const ex = lib.get(we.exerciseId);
    if (!ex) continue;
    const p = primaryOf(ex.metrics);
    const now = bestScore(p, we.sets.filter((s) => s.done));
    const old = bestScore(
      p,
      before.filter((b) => b.exerciseId === we.exerciseId).map((b) => b.set),
    );
    // un record ne compte que s'il y avait déjà un historique
    if (now !== null && old !== null && now > old) prs.add(we.id);
  }

  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent mb-1">
            {ownerName ? `${ownerName} · ` : ""}
            {formatDay(w.startedAt)} · {formatTime(w.startedAt)}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase leading-none">{w.name}</h1>
        </div>
        {!readOnly && (
          <LinkButton href={`/workout/${w.id}?edit=1`} variant="secondary">
            <Pencil className="h-4 w-4" /> <span className="hidden sm:inline">Modifier</span>
          </LinkButton>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Durée" value={minutes !== null ? formatMinutes(minutes) : "–"} />
        <Stat label="Séries" value={done.length} />
        {vol > 0 ? (
          <Stat label="Volume" value={formatVolume(vol).value} unit={formatVolume(vol).unit} />
        ) : (
          <Stat label="Reps" value={reps} />
        )}
        <Stat label="Records" value={prs.size} sub={prs.size ? "🏆 bien ouèj" : undefined} />
      </div>

      {(w.rating || w.notes) && (
        <Card className="mt-3 p-4">
          {w.rating ? <p className="text-sm font-medium">{RATING[w.rating]}</p> : null}
          {w.notes && <p className="mt-1 whitespace-pre-line text-sm text-muted">{w.notes}</p>}
        </Card>
      )}

      <div className="mt-6 space-y-3">
        {w.exercises.map((we) => {
          const ex = lib.get(we.exerciseId);
          if (!ex) return null;
          const sets = we.sets.filter((s) => s.done);
          const p = primaryOf(ex.metrics);
          return (
            <Card key={we.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-semibold">{ex.name}</h2>
                  <p className="text-xs text-faint">{muscleLabel(ex.muscle)}</p>
                </div>
                <div className="text-right shrink-0">
                  {prs.has(we.id) && (
                    <Badge tone="accent" className="mb-1">
                      <Trophy className="h-3 w-3" /> Record
                    </Badge>
                  )}
                  <p className="text-xs text-muted">
                    {PRIMARY_LABEL[p]} · <span className="text-fg">{formatPrimary(ex.metrics, p, bestScore(p, sets))}</span>
                  </p>
                </div>
              </div>
              {we.notes && <p className="mt-2 text-sm text-muted italic">{we.notes}</p>}
              <ol className="mt-3 flex flex-wrap gap-1.5">
                {sets.map((s, i) => (
                  <li key={s.id} className="rounded-lg bg-surface-2 px-2.5 py-1 text-sm tabular">
                    <span className="mr-1.5 text-faint">{i + 1}</span>
                    {formatSet(ex.metrics, s)}
                  </li>
                ))}
              </ol>
            </Card>
          );
        })}
        {w.exercises.length === 0 && <p className="text-sm text-muted">Aucun exo enregistré.</p>}
      </div>
    </div>
  );
}
