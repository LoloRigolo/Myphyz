import { desc, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { CopyProgramButton } from "@/components/friends/copy-program-button";
import { WorkoutRow } from "@/components/history/workout-row";
import { Avatar } from "@/components/nav";
import { Card, Stat } from "@/components/ui";
import { db } from "@/db";
import { program, user } from "@/db/schema";
import { formatMinutes } from "@/lib/dates";
import { formatPrimary, formatVolume, PRIMARY_LABEL, primaryOf } from "@/lib/metrics";
import { workoutsWithTotals } from "@/lib/queries";
import { requireUser } from "@/lib/session";
import { type ExerciseMetrics, formatSet } from "@/lib/units";
import { getOverview, RANGES } from "@/lib/stats";

export default async function FriendPage({ params }: PageProps<"/friends/[userId]">) {
  const me = await requireUser();
  const { userId } = await params;
  if (userId === me.id) redirect("/stats");

  const friend = await db.query.user.findFirst({ where: eq(user.id, userId), columns: { id: true, name: true, createdAt: true } });
  if (!friend) notFound();

  const range = RANGES[1]; // 3 mois
  const [overview, recent, programs] = await Promise.all([
    getOverview(friend.id, range),
    workoutsWithTotals(friend.id, { limit: 10 }),
    db.query.program.findMany({
      where: eq(program.userId, friend.id),
      orderBy: [desc(program.updatedAt)],
      with: {
        items: { orderBy: (t, { asc }) => [asc(t.position)], with: { exercise: { columns: { name: true, metrics: true } } } },
      },
    }),
  ]);
  const vol = formatVolume(overview.totals.volume);

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <Avatar name={friend.name} size="lg" />
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent">Pote</p>
          <h1 className="font-display text-5xl font-extrabold uppercase leading-none">{friend.name}</h1>
        </div>
      </div>

      <section>
        <h2 className="mb-3 text-xs font-medium uppercase tracking-[0.18em] text-muted">3 derniers mois</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Séances" value={overview.totals.sessions} />
          <Stat label="Temps total" value={formatMinutes(overview.totals.minutes)} />
          <Stat label="Séries" value={overview.totals.sets} />
          <Stat label="Volume" value={vol.value} unit={vol.unit} />
        </div>
      </section>

      {overview.bests.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-2xl font-bold uppercase">Ses meilleures perfs</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {overview.bests.slice(0, 6).map((b) => {
              const p = primaryOf(b.metrics);
              return (
                <Card key={b.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0 truncate text-sm">{b.name}</span>
                  <span className="text-right">
                    <span className="block font-semibold tabular">{formatPrimary(b.metrics, p, b.best)}</span>
                    <span className="block text-[11px] text-faint">{PRIMARY_LABEL[p]}</span>
                  </span>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 font-display text-2xl font-bold uppercase">Ses programmes</h2>
        {programs.length === 0 ? (
          <p className="text-sm text-muted">Aucun programme.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {programs.map((p) => (
              <Card key={p.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-2xl font-bold uppercase leading-none">{p.name}</h3>
                  <CopyProgramButton programId={p.id} />
                </div>
                {p.description && <p className="mt-1 text-sm text-muted">{p.description}</p>}
                <ol className="mt-3 space-y-1 text-sm">
                  {p.items.map((i) => (
                    <li key={i.id} className="flex justify-between gap-3">
                      <span className="truncate text-muted">{i.exercise.name}</span>
                      <span className="shrink-0 text-faint tabular">
                        {i.sets} × {targetText(i)}
                      </span>
                    </li>
                  ))}
                </ol>
              </Card>
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-faint">
          Copier ajoute le programme chez toi ; les exos manquants sont créés dans ta bibliothèque avec les mêmes unités.
        </p>
      </section>

      <section>
        <h2 className="mb-3 font-display text-2xl font-bold uppercase">Dernières séances</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-muted">Pas encore de séance.</p>
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {recent.map((w) => (
              <WorkoutRow key={w.id} w={w} href={`/friends/${friend.id}/workout/${w.id}`} />
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}

function targetText(i: {
  exercise: { metrics: ExerciseMetrics };
  targetReps: number | null;
  targetWeight: number | null;
  targetDuration: number | null;
  targetDistance: number | null;
  targetCustom: number | null;
}) {
  const t = formatSet(i.exercise.metrics, {
    reps: i.targetReps,
    weight: i.targetWeight,
    duration: i.targetDuration,
    distance: i.targetDistance,
    custom: i.targetCustom,
  });
  return t === "–" ? "libre" : t;
}
