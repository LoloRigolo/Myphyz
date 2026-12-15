import { and, desc, eq, isNotNull } from "drizzle-orm";
import { Apple, ArrowRight, Flame, Play, Scale } from "lucide-react";
import Link from "next/link";
import { WorkoutRow } from "@/components/history/workout-row";
import { StartButton } from "@/components/start-button";
import { Card, LinkButton, Stat } from "@/components/ui";
import { db } from "@/db";
import { program, workout } from "@/db/schema";
import { addDays, dayKey, startOfWeek } from "@/lib/dates";
import { fmt } from "@/lib/nutrition";
import { dayLog, getProfile, latestWeight } from "@/lib/nutrition-queries";
import { formatVolume } from "@/lib/metrics";
import { getActiveWorkout, recentFeed, workoutsWithTotals } from "@/lib/queries";
import { FeedRow } from "@/components/friends/feed-item";
import { requireUser } from "@/lib/session";

export default async function Dashboard() {
  const user = await requireUser();
  const today = dayKey();
  const [active, latest, dates, programs, feed, food, profile, weight] = await Promise.all([
    getActiveWorkout(user.id),
    workoutsWithTotals(user.id, { limit: 20 }),
    db
      .select({ at: workout.startedAt })
      .from(workout)
      .where(and(eq(workout.userId, user.id), isNotNull(workout.endedAt)))
      .orderBy(desc(workout.startedAt)),
    db.query.program.findMany({
      where: eq(program.userId, user.id),
      orderBy: [desc(program.updatedAt)],
      limit: 4,
      with: { items: { columns: { id: true } } },
    }),
    recentFeed(4, user.id),
    dayLog(user.id, today),
    getProfile(user.id),
    latestWeight(user.id),
  ]);

  const now = new Date();
  const weekStart = startOfWeek(now);
  const thisWeek = dates.filter((d) => d.at >= weekStart).length;
  const streak = weekStreak(dates.map((d) => d.at), now);
  const recent = latest.slice(0, 3);
  const weekVolume = latest
    .filter((w) => w.startedAt >= weekStart)
    .reduce((v, w) => v + w.volume, 0);
  const vol = formatVolume(weekVolume);
  const firstName = user.name.split(" ")[0];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent mb-1">{greeting(now)}</p>
        <h1 className="font-display text-5xl sm:text-6xl font-extrabold uppercase leading-none">{firstName}</h1>
      </div>

      {active && (
        <Link
          href={`/workout/${active.id}`}
          className="group flex items-center gap-4 rounded-[var(--radius-card)] border border-accent/40 bg-accent/10 p-4 transition-colors hover:bg-accent/15"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent text-accent-ink">
            <Play className="h-5 w-5" fill="currentColor" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-accent">Séance en cours</p>
            <p className="truncate font-display text-2xl font-bold uppercase leading-tight">{active.name}</p>
          </div>
          <ArrowRight className="h-5 w-5 text-accent transition-transform group-hover:translate-x-1" />
        </Link>
      )}

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Cette semaine" value={thisWeek} unit={thisWeek > 1 ? "séances" : "séance"} />
        <Stat label="Volume semaine" value={vol.value} unit={vol.unit} />
        <Stat
          label="Série"
          value={
            <span className="inline-flex items-center gap-1">
              {streak}
              {streak > 0 && <Flame className="h-6 w-6 text-warn" />}
            </span>
          }
          unit="sem."
          sub={streak ? "semaines d'affilée" : "Lance-toi cette semaine"}
        />
      </div>

      <Link
        href="/nutrition"
        className="group flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 transition-colors hover:border-accent/30"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
          <Apple className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Nutrition du jour</p>
          <p className="font-display text-2xl font-bold leading-tight tabular">
            {fmt(food.totals.kcal)}
            {profile && <span className="text-base font-semibold text-muted"> / {fmt(profile.targetKcal)}</span>}
            <span className="ml-1 text-base font-semibold text-muted">kcal</span>
          </p>
          {profile && (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden>
              <div
                className={food.totals.kcal > profile.targetKcal ? "h-full rounded-full bg-warn" : "h-full rounded-full bg-accent"}
                style={{ width: `${Math.min(100, (food.totals.kcal / profile.targetKcal) * 100)}%` }}
              />
            </div>
          )}
        </div>
        {weight && (
          <div className="shrink-0 border-l border-line pl-4 text-right">
            <p className="flex items-center justify-end gap-1 text-[11px] font-medium uppercase tracking-wider text-muted">
              <Scale className="h-3 w-3" /> Poids
            </p>
            <p className="font-display text-2xl font-bold leading-tight tabular">
              {fmt(weight.weightKg, 1)}
              <span className="ml-0.5 text-sm font-semibold text-muted">kg</span>
            </p>
          </div>
        )}
        <ArrowRight className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:translate-x-1" />
      </Link>

      {!active && (
        <section>
          <SectionTitle title="On fait quoi aujourd'hui ?" href="/programs" link="Tous les programmes" />
          {programs.length === 0 ? (
            <Card className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-5">
              <p className="flex-1 text-sm text-muted">
                Écris ton premier programme pour lancer tes séances en un clic, ou pars en séance libre.
              </p>
              <div className="flex gap-2">
                <LinkButton href="/programs/new">Écrire un prog</LinkButton>
                <StartButton programId={null} label="Libre" variant="secondary" />
              </div>
            </Card>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {programs.map((p) => (
                <Card key={p.id} className="flex items-center gap-3 p-3 pl-4">
                  <Link href={`/programs/${p.id}`} className="min-w-0 flex-1">
                    <p className="truncate font-display text-2xl font-bold uppercase leading-tight">{p.name}</p>
                    <p className="text-xs text-faint">{p.items.length} exos</p>
                  </Link>
                  <StartButton programId={p.id} label="Go" />
                </Card>
              ))}
              <Card className="flex items-center gap-3 border-dashed p-3 pl-4">
                <p className="flex-1 text-sm text-muted">Séance libre</p>
                <StartButton programId={null} label="Go" variant="secondary" />
              </Card>
            </div>
          )}
        </section>
      )}

      <section>
        <SectionTitle title="Dernières séances" href="/history" link="Historique" />
        {recent.length === 0 ? (
          <p className="text-sm text-muted">Aucune séance terminée pour l&apos;instant.</p>
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {recent.map((w) => (
              <WorkoutRow key={w.id} w={w} />
            ))}
          </Card>
        )}
      </section>

      {feed.length > 0 && (
        <section>
          <SectionTitle title="Chez les potes" href="/friends" link="Classement" />
          <Card className="divide-y divide-line overflow-hidden">
            {feed.map((f) => (
              <FeedRow key={f.id} item={f} meId={user.id} />
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}

function SectionTitle({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="font-display text-2xl font-bold uppercase">{title}</h2>
      <Link href={href} className="shrink-0 text-sm text-muted hover:text-accent">
        {link} →
      </Link>
    </div>
  );
}

function greeting(d: Date) {
  const h = Number(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "numeric" }).format(d).replace(/\D/g, ""));
  if (h < 5) return "Encore debout ?";
  if (h < 12) return "Bien le bonjour";
  if (h < 18) return "Salut";
  return "Bonsoir";
}

/** Nombre de semaines consécutives avec au moins une séance (la semaine en cours ne casse pas la série). */
function weekStreak(dates: Date[], now: Date) {
  const weeks = new Set(dates.map((d) => startOfWeek(d).getTime()));
  let cursor = startOfWeek(now);
  if (!weeks.has(cursor.getTime())) cursor = startOfWeek(addDays(cursor, -1));
  let n = 0;
  while (weeks.has(cursor.getTime())) {
    n++;
    cursor = startOfWeek(addDays(cursor, -1));
  }
  return n;
}
