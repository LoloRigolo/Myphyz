import { asc, eq } from "drizzle-orm";
import { BarChart3, Trophy } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BarList, ColumnChart, LineChart } from "@/components/charts/charts";
import { ExerciseSelect } from "@/components/stats/exercise-select";
import { Card, cn, EmptyState, LinkButton, PageHeader, Stat } from "@/components/ui";
import { db } from "@/db";
import { exercise, workoutExercise } from "@/db/schema";
import { formatMinutes, formatShort } from "@/lib/dates";
import { formatPrimary, formatVolume, PRIMARY_LABEL, primaryOf } from "@/lib/metrics";
import { requireUser } from "@/lib/session";
import { getExerciseProgress, getOverview, parseRange, RANGES } from "@/lib/stats";
import { formatSet } from "@/lib/units";

export const metadata = { title: "Stats" };

export default async function StatsPage({ searchParams }: PageProps<"/stats">) {
  const user = await requireUser();
  const sp = await searchParams;
  const range = parseRange(sp.range);
  const exerciseId = typeof sp.exercise === "string" ? sp.exercise : null;

  const [overview, progress, doneExercises] = await Promise.all([
    getOverview(user.id, range),
    exerciseId ? getExerciseProgress(user.id, exerciseId, range) : null,
    db
      .selectDistinct({ id: exercise.id, name: exercise.name })
      .from(exercise)
      .innerJoin(workoutExercise, eq(workoutExercise.exerciseId, exercise.id))
      .where(eq(exercise.userId, user.id))
      .orderBy(asc(exercise.name)),
  ]);
  // un exo demandé mais jamais fait reste sélectionnable
  const options =
    progress && !doneExercises.some((e) => e.id === progress.exercise.id)
      ? [...doneExercises, { id: progress.exercise.id, name: progress.exercise.name }]
      : doneExercises;

  const { totals, buckets, byMonth } = overview;
  const vol = formatVolume(totals.volume);
  const unit = byMonth ? "mois" : "semaine";
  const qs = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const merged = { range: range.id, exercise: exerciseId, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `/stats?${p.toString()}`;
  };

  return (
    <>
      <PageHeader kicker="Ta progression" title="Stats" />

      {/* filtre de période : une ligne, au-dessus de tout ce qu'il filtre */}
      <nav aria-label="Période" className="mb-6 flex gap-1.5 overflow-x-auto scrollbar-none">
        {RANGES.map((r) => (
          <Link
            key={r.id}
            href={qs({ range: r.id })}
            scroll={false}
            aria-current={r.id === range.id ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
              r.id === range.id ? "border-fg bg-fg text-bg font-medium" : "border-line text-muted hover:text-fg",
            )}
          >
            {r.label}
          </Link>
        ))}
      </nav>

      {totals.sessions === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-6 w-6" />}
          title="Pas encore de données"
          action={<LinkButton href="/programs">Lancer une séance</LinkButton>}
        >
          Termine quelques séances sur cette période et tes courbes apparaîtront ici.
        </EmptyState>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Séances" value={totals.sessions} />
            <Stat label="Temps total" value={formatMinutes(totals.minutes)} sub={`${totals.avgMinutes} min en moyenne`} />
            <Stat label="Séries" value={totals.sets} />
            <Stat label="Volume" value={vol.value} unit={vol.unit} sub="charge × reps" />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartCard title={`Séances par ${unit}`}>
              <ColumnChart
                ariaLabel={`Nombre de séances par ${unit}`}
                data={buckets.map((b) => ({ key: b.key, axisLabel: b.axisLabel, tipLabel: b.tipLabel, value: b.sessions, highlight: b.current }))}
                valueKind={{ kind: "count", one: "séance", many: "séances" }}
              />
            </ChartCard>
            <ChartCard title={`Volume par ${unit}`} hint="kg">
              <ColumnChart
                ariaLabel={`Volume soulevé par ${unit}`}
                data={buckets.map((b) => ({ key: b.key, axisLabel: b.axisLabel, tipLabel: b.tipLabel, value: Math.round(b.volume), highlight: b.current }))}
                valueKind={{ kind: "kg" }}
              />
            </ChartCard>
          </div>
          <p className="-mt-3 text-xs text-faint">
            <span className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-accent align-middle" />
            {byMonth ? "Mois" : "Semaine"} en cours
          </p>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartCard title="Séries par muscle">
              <BarList rows={overview.muscleRows} />
            </ChartCard>
            <ChartCard title="Meilleures perfs" hint="sur la période">
              <ul className="-mx-2 divide-y divide-line">
                {overview.bests.slice(0, 8).map((b) => {
                  const p = primaryOf(b.metrics);
                  return (
                    <li key={b.id}>
                      <Link
                        href={qs({ exercise: b.id })}
                        scroll={false}
                        className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-2"
                      >
                        <Trophy className="h-4 w-4 shrink-0 text-faint" />
                        <span className="min-w-0 flex-1 truncate text-sm">{b.name}</span>
                        <span className="text-right">
                          <span className="block text-sm font-semibold tabular">{formatPrimary(b.metrics, p, b.best)}</span>
                          <span className="block text-[11px] text-faint">
                            {PRIMARY_LABEL[p]} · {formatShort(b.at)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </ChartCard>
          </div>
        </div>
      )}

      <section id="progression" className="mt-10">
        <h2 className="mb-3 font-display text-3xl font-bold uppercase">Progression par exo</h2>
        <Suspense>
          <ExerciseSelect options={options} value={exerciseId} />
        </Suspense>

        {progress && progress.sessions.length > 0 ? (
          <ExerciseProgress progress={progress} />
        ) : (
          <p className="mt-4 text-sm text-muted">
            {exerciseId
              ? "Aucune séance avec cet exo sur la période."
              : "Choisis un exo pour voir ta courbe : 1RM estimé, charge, reps, temps ou distance selon ce qu'il mesure."}
          </p>
        )}
      </section>
    </>
  );
}

function ChartCard({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <h3 className="mb-4 text-sm font-medium">
        {title} {hint && <span className="font-normal text-faint">· {hint}</span>}
      </h3>
      {children}
    </Card>
  );
}

function ExerciseProgress({ progress }: { progress: NonNullable<Awaited<ReturnType<typeof getExerciseProgress>>> }) {
  const { exercise: ex, primary: p, sessions } = progress;
  const withBest = sessions.filter((s) => s.best !== null);
  const max = withBest.length ? Math.max(...withBest.map((s) => s.best!)) : null;
  const first = withBest[0]?.best ?? null;
  const last = withBest.at(-1)?.best ?? null;
  const delta = first !== null && last !== null && first > 0 && withBest.length > 1 ? ((last - first) / first) * 100 : null;
  const hasVolume = sessions.some((s) => s.volume > 0);

  return (
    <div className="mt-4 space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Record" value={formatPrimary(ex.metrics, p, max)} sub={PRIMARY_LABEL[p]} />
        <Stat label="Dernière fois" value={formatPrimary(ex.metrics, p, last)} />
        <Stat
          label="Évolution"
          value={delta === null ? "–" : `${delta >= 0 ? "+" : ""}${Math.round(delta)} %`}
          sub={`sur ${sessions.length} séance${sessions.length > 1 ? "s" : ""}`}
        />
      </div>

      <Card className="p-4 sm:p-5">
        <h3 className="mb-4 text-sm font-medium">
          {PRIMARY_LABEL[p]} <span className="font-normal text-faint">· meilleure série de chaque séance</span>
        </h3>
        {withBest.length > 1 ? (
          <LineChart
            ariaLabel={`${PRIMARY_LABEL[p]} pour ${ex.name}`}
            points={withBest.map((s) => ({
              key: s.workoutId,
              x: s.at.getTime(),
              y: s.best!,
              value: formatPrimary(ex.metrics, p, s.best),
              label: `${formatShort(s.at)} · ${s.bestSet ? formatSet(ex.metrics, s.bestSet) : ""}`,
              best: s.best === max,
            }))}
            unit={axisUnit(ex.metrics, p)}
          />
        ) : (
          <p className="text-sm text-muted">Il faut au moins deux séances pour tracer une courbe.</p>
        )}
      </Card>

      {/* vue tableau : toutes les valeurs, sans survol */}
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-muted">
              <th className="px-4 py-2.5 font-medium">Date</th>
              <th className="px-4 py-2.5 font-medium">Meilleure série</th>
              <th className="px-4 py-2.5 text-right font-medium">{PRIMARY_LABEL[p]}</th>
              {hasVolume && <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Volume</th>}
              <th className="px-4 py-2.5 text-right font-medium">Séries</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {[...sessions].reverse().map((s) => (
              <tr key={s.workoutId} className="hover:bg-surface-2">
                <td className="whitespace-nowrap px-4 py-2.5">
                  <Link href={`/workout/${s.workoutId}`} className="hover:text-accent">
                    {formatShort(s.at)}
                  </Link>
                </td>
                <td className="px-4 py-2.5 tabular">{s.bestSet ? formatSet(ex.metrics, s.bestSet) : "–"}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right tabular">
                  {s.best === max && <Trophy className="mr-1 inline h-3.5 w-3.5 text-accent" aria-label="record" />}
                  {formatPrimary(ex.metrics, p, s.best)}
                </td>
                {hasVolume && (
                  <td className="hidden px-4 py-2.5 text-right tabular sm:table-cell">
                    {formatVolume(s.volume).value} {formatVolume(s.volume).unit}
                  </td>
                )}
                <td className="px-4 py-2.5 text-right tabular">{s.sets.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/** Conversion des valeurs de base (kg, s, m) vers l'unité de l'axe. */
function axisUnit(m: Parameters<typeof formatPrimary>[0], p: ReturnType<typeof primaryOf>) {
  if ((p === "e1rm" || p === "weight") && m.weight === "lb") return { factor: 2.2046226218, suffix: "lb" };
  if (p === "e1rm" || p === "weight") return { factor: 1, suffix: "kg" };
  if (p === "distance" && m.distance === "km") return { factor: 0.001, suffix: "km" };
  if (p === "distance") return { factor: 1, suffix: "m" };
  if (p === "duration" && m.duration === "min") return { factor: 1 / 60, suffix: "min" };
  if (p === "duration") return { factor: 1, suffix: "s" };
  return { factor: 1, suffix: "" };
}
