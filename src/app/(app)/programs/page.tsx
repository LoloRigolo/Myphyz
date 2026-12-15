import { desc, eq, isNotNull, and, max } from "drizzle-orm";
import { FileDown, ListChecks, Plus } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import Link from "next/link";
import { StartButton } from "@/components/start-button";
import { Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { program, workout } from "@/db/schema";
import { relativeDay } from "@/lib/dates";
import { programsToJson } from "@/lib/program-json";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Programmes" };

export default async function ProgramsPage() {
  const user = await requireUser();
  const [programs, lastDone] = await Promise.all([
    db.query.program.findMany({
      where: eq(program.userId, user.id),
      orderBy: [desc(program.updatedAt)],
      with: {
        items: {
          orderBy: (t, { asc }) => [asc(t.position)],
          with: { exercise: { columns: { name: true, muscle: true, metrics: true, defaultRestSec: true } } },
        },
      },
    }),
    db
      .select({ programId: workout.programId, at: max(workout.startedAt) })
      .from(workout)
      .where(and(eq(workout.userId, user.id), isNotNull(workout.programId), isNotNull(workout.endedAt)))
      .groupBy(workout.programId),
  ]);
  const last = new Map(lastDone.map((r) => [r.programId, r.at]));

  return (
    <>
      <PageHeader
        kicker="Tes séances types"
        title="Programmes"
        action={
          <div className="flex gap-2">
            <LinkButton href="/programs/import" variant="secondary" title="Importer du JSON / générer avec une IA">
              <FileDown className="h-4 w-4" /> <span className="hidden sm:inline">Importer</span>
            </LinkButton>
            <LinkButton href="/programs/new">
              <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Nouveau</span>
            </LinkButton>
          </div>
        }
      />

      {programs.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-6 w-6" />}
          title="Aucun programme"
          action={
            <div className="flex flex-col sm:flex-row gap-2">
              <LinkButton href="/programs/new">Écrire mon premier prog</LinkButton>
              <LinkButton href="/programs/import" variant="secondary">
                Générer avec une IA
              </LinkButton>
              <StartButton programId={null} label="Séance libre" variant="outline" />
            </div>
          }
        >
          Un programme = une séance type (Push, Pull, Jambes…). Tu le lances en un clic et tout est pré-rempli.
        </EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {programs.map((p) => {
            const sets = p.items.reduce((n, i) => n + i.sets, 0);
            const lastAt = last.get(p.id);
            return (
              <Card key={p.id} className="flex flex-col p-5 hover:border-faint transition-colors">
                <Link href={`/programs/${p.id}`} className="flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-3xl font-bold uppercase leading-none">{p.name}</h2>
                    <span className="shrink-0 text-xs text-faint pt-1">
                      {lastAt ? `Fait ${relativeDay(new Date(lastAt))}` : "Jamais fait"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {p.items.length} exo{p.items.length > 1 ? "s" : ""} · {sets} série{sets > 1 ? "s" : ""}
                  </p>
                  {p.items.length > 0 && (
                    <p className="mt-3 line-clamp-2 text-sm text-faint">
                      {p.items.map((i) => i.exercise.name).join(" · ")}
                    </p>
                  )}
                </Link>
                <div className="mt-4 flex gap-2">
                  <StartButton programId={p.id} className="flex-1" />
                  <LinkButton href={`/programs/${p.id}`} variant="secondary">
                    Modifier
                  </LinkButton>
                </div>
              </Card>
            );
          })}
          <Card className="flex flex-col items-center justify-center gap-3 border-dashed p-5 text-center">
            <p className="text-sm text-muted">Pas envie de suivre un prog aujourd&apos;hui ?</p>
            <StartButton programId={null} label="Séance libre" variant="outline" />
          </Card>
          <div className="sm:col-span-2 flex justify-end">
            <CopyButton
              text={programsToJson(programs)}
              label="Copier tous mes programmes en JSON"
              copiedLabel="JSON copié"
              variant="ghost"
              size="sm"
            />
          </div>
        </div>
      )}
    </>
  );
}
