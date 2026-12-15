import { and, asc, eq, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/copy-button";
import { ProgramBuilder } from "@/components/programs/program-builder";
import { PageHeader } from "@/components/ui";
import { db } from "@/db";
import { exercise, program } from "@/db/schema";
import { programsToJson } from "@/lib/program-json";
import { requireUser } from "@/lib/session";

export default async function EditProgramPage({ params }: PageProps<"/programs/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const p = await db.query.program.findFirst({
    where: and(eq(program.id, id), eq(program.userId, user.id)),
    with: {
      items: {
        orderBy: (t, { asc }) => [asc(t.position)],
        with: { exercise: { columns: { name: true, muscle: true, metrics: true, defaultRestSec: true } } },
      },
    },
  });
  if (!p) notFound();

  // exos actifs + ceux (éventuellement archivés) déjà utilisés dans ce prog
  const usedIds = p.items.map((i) => i.exerciseId);
  const exercises = await db.query.exercise.findMany({
    where: and(
      eq(exercise.userId, user.id),
      or(eq(exercise.archived, false), ...usedIds.map((x) => eq(exercise.id, x))),
    ),
    orderBy: [asc(exercise.name)],
    columns: { id: true, name: true, muscle: true, metrics: true, defaultRestSec: true },
  });

  return (
    <div className="max-w-3xl">
      <PageHeader
        kicker="Programme"
        title={p.name}
        action={<CopyButton text={programsToJson([p])} label="JSON" copiedLabel="Copié" variant="ghost" size="sm" />}
      />
      <ProgramBuilder
        key={p.updatedAt.getTime()}
        exercises={exercises}
        initial={{
          id: p.id,
          name: p.name,
          description: p.description,
          items: p.items.map(({ id: _id, programId: _p, position: _pos, exercise: _e, ...rest }) => rest),
        }}
      />
    </div>
  );
}
