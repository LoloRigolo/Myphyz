import { and, asc, countDistinct, eq, gte, isNotNull, max, sql } from "drizzle-orm";
import { Crown, Users } from "lucide-react";
import Link from "next/link";
import { FeedRow } from "@/components/friends/feed-item";
import { Avatar } from "@/components/nav";
import { Card, cn, EmptyState, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { user, workout, workoutExercise, workoutSet } from "@/db/schema";
import { relativeDay, startOfWeek } from "@/lib/dates";
import { formatVolume } from "@/lib/metrics";
import { recentFeed } from "@/lib/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Potes" };

export default async function FriendsPage() {
  const me = await requireUser();
  const weekStart = startOfWeek(new Date());

  const [users, weekSessions, weekVolume, lastWorkouts, feed] = await Promise.all([
    db.select({ id: user.id, name: user.name }).from(user).orderBy(asc(user.name)),
    db
      .select({ userId: workout.userId, n: countDistinct(workout.id) })
      .from(workout)
      .where(and(isNotNull(workout.endedAt), gte(workout.startedAt, weekStart)))
      .groupBy(workout.userId),
    db
      .select({
        userId: workout.userId,
        volume: sql<number>`coalesce(sum(${workoutSet.weight} * ${workoutSet.reps}), 0)`,
      })
      .from(workoutSet)
      .innerJoin(workoutExercise, eq(workoutExercise.id, workoutSet.workoutExerciseId))
      .innerJoin(workout, eq(workout.id, workoutExercise.workoutId))
      .where(and(isNotNull(workout.endedAt), gte(workout.startedAt, weekStart), eq(workoutSet.done, true)))
      .groupBy(workout.userId),
    db
      .select({ userId: workout.userId, at: max(workout.startedAt) })
      .from(workout)
      .where(isNotNull(workout.endedAt))
      .groupBy(workout.userId),
    recentFeed(20),
  ]);

  const sessions = new Map(weekSessions.map((r) => [r.userId, r.n]));
  const volume = new Map(weekVolume.map((r) => [r.userId, Number(r.volume)]));
  const last = new Map(lastWorkouts.map((r) => [r.userId, r.at]));
  const board = users
    .map((u) => ({ ...u, sessions: sessions.get(u.id) ?? 0, volume: volume.get(u.id) ?? 0, last: last.get(u.id) ?? null }))
    .sort((a, b) => b.sessions - a.sessions || b.volume - a.volume || a.name.localeCompare(b.name));
  const others = users.length - 1;

  return (
    <>
      <PageHeader kicker="L'équipe" title="Potes" />

      {others === 0 && (
        <div className="mb-6">
          <EmptyState icon={<Users className="h-6 w-6" />} title="T'es tout seul pour l'instant">
            Envoie le lien du site à tes potes (avec le code d&apos;invitation s&apos;il y en a un) : leurs séances
            apparaîtront ici.
          </EmptyState>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section>
          <h2 className="mb-3 font-display text-2xl font-bold uppercase">Classement de la semaine</h2>
          <Card className="divide-y divide-line overflow-hidden">
            {board.map((u, i) => {
              const vol = formatVolume(u.volume);
              const isMe = u.id === me.id;
              return (
                <Link
                  key={u.id}
                  href={isMe ? "/stats" : `/friends/${u.id}`}
                  className={cn("flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2", isMe && "bg-accent/[0.04]")}
                >
                  <span className="w-6 text-center font-display text-xl font-bold text-faint tabular">
                    {i === 0 && u.sessions > 0 ? <Crown className="mx-auto h-5 w-5 text-warn" aria-label="Premier" /> : i + 1}
                  </span>
                  <Avatar name={u.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {u.name} {isMe && <span className="text-xs text-accent">(toi)</span>}
                    </p>
                    <p className="text-xs text-faint">{u.last ? `Dernière séance ${relativeDay(u.last)}` : "Pas encore de séance"}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-2xl font-bold leading-none tabular">{u.sessions}</p>
                    <p className="text-[11px] text-faint">
                      séance{u.sessions > 1 ? "s" : ""}
                      {u.volume > 0 && ` · ${vol.value} ${vol.unit}`}
                    </p>
                  </div>
                </Link>
              );
            })}
          </Card>
          <p className="mt-2 text-xs text-faint">Classé par nombre de séances, puis volume. Remis à zéro chaque lundi.</p>
        </section>

        <section>
          <h2 className="mb-3 font-display text-2xl font-bold uppercase">Fil d&apos;activité</h2>
          {feed.length === 0 ? (
            <p className="text-sm text-muted">Aucune séance terminée pour l&apos;instant.</p>
          ) : (
            <Card className="divide-y divide-line overflow-hidden">
              {feed.map((f) => (
                <FeedRow key={f.id} item={f} meId={me.id} />
              ))}
            </Card>
          )}
        </section>
      </div>
    </>
  );
}
