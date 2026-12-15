import { and, asc, eq } from "drizzle-orm";
import { ChevronRight, Dumbbell, Plus } from "lucide-react";
import Link from "next/link";
import { MetricBadgesInline } from "@/components/metric-badges-inline";
import { SeedButton } from "@/components/exercises/seed-button";
import { Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { exercise } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { MUSCLES, muscleLabel } from "@/lib/units";

export const metadata = { title: "Exercices" };

export default async function ExercisesPage({ searchParams }: PageProps<"/exercises">) {
  const user = await requireUser();
  const showArchived = (await searchParams).archived === "1";
  const rows = await db.query.exercise.findMany({
    where: and(eq(exercise.userId, user.id), eq(exercise.archived, showArchived)),
    orderBy: [asc(exercise.name)],
  });

  const known = new Set<string>(MUSCLES.map((m) => m.id));
  const groups = [
    ...MUSCLES.map((m) => ({ id: m.id as string, label: m.label as string, items: rows.filter((r) => r.muscle === m.id) })),
    { id: "_other", label: "Divers", items: rows.filter((r) => !known.has(r.muscle)) },
  ]
    .filter((g) => g.items.length > 0);

  return (
    <>
      <PageHeader
        kicker="Bibliothèque"
        title={showArchived ? "Archivés" : "Exercices"}
        action={
          <LinkButton href="/exercises/new">
            <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Nouvel exo</span>
          </LinkButton>
        }
      />

      {rows.length === 0 && !showArchived ? (
        <EmptyState
          icon={<Dumbbell className="h-6 w-6" />}
          title="Aucun exercice"
          action={
            <div className="flex flex-col sm:flex-row gap-2">
              <SeedButton variant="primary" />
              <LinkButton href="/exercises/new" variant="secondary">
                Créer le mien
              </LinkButton>
            </div>
          }
        >
          Démarre avec une base de ~25 exos classiques (modifiables), ou crée les tiens.
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.id}>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-[0.18em] text-muted">
                {g.label} <span className="text-faint">· {g.items.length}</span>
              </h2>
              <Card className="divide-y divide-line overflow-hidden">
                {g.items.map((ex) => (
                  <Link
                    key={ex.id}
                    href={`/exercises/${ex.id}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{ex.name}</p>
                      <p className="text-xs text-faint">{muscleLabel(ex.muscle)}</p>
                    </div>
                    <MetricBadgesInline metrics={ex.metrics} />
                    <ChevronRight className="h-4 w-4 text-faint" />
                  </Link>
                ))}
              </Card>
            </section>
          ))}
          {showArchived && rows.length === 0 && <p className="text-sm text-muted">Aucun exercice archivé.</p>}
          <div className="flex flex-wrap gap-2 pt-2">
            {!showArchived && <SeedButton />}
            <LinkButton href={showArchived ? "/exercises" : "/exercises?archived=1"} variant="ghost">
              {showArchived ? "← Retour aux exercices" : "Voir les archivés"}
            </LinkButton>
          </div>
        </div>
      )}
    </>
  );
}
