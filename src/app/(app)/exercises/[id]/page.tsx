import { and, eq } from "drizzle-orm";
import { BarChart3 } from "lucide-react";
import { notFound } from "next/navigation";
import { ExerciseForm } from "@/components/exercises/exercise-form";
import { RestoreButton } from "@/components/exercises/restore-button";
import { LinkButton, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { exercise } from "@/db/schema";
import { requireUser } from "@/lib/session";

export default async function EditExercisePage({ params }: PageProps<"/exercises/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const ex = await db.query.exercise.findFirst({
    where: and(eq(exercise.id, id), eq(exercise.userId, user.id)),
  });
  if (!ex) notFound();

  return (
    <div className="max-w-2xl">
      <PageHeader
        kicker={ex.archived ? "Archivé" : "Modifier"}
        title={ex.name}
        action={
          <LinkButton href={`/stats?exercise=${ex.id}`} variant="secondary">
            <BarChart3 className="h-4 w-4" /> <span className="hidden sm:inline">Progression</span>
          </LinkButton>
        }
      />
      {ex.archived && <RestoreButton id={ex.id} />}
      <p className="mb-4 text-sm text-muted">
        Changer une unité convertit automatiquement tout l&apos;historique de cet exo.
      </p>
      <ExerciseForm initial={ex} />
    </div>
  );
}
