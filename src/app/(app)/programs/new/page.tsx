import { and, asc, eq } from "drizzle-orm";
import { ProgramBuilder } from "@/components/programs/program-builder";
import { PageHeader } from "@/components/ui";
import { db } from "@/db";
import { exercise } from "@/db/schema";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Nouveau programme" };

export default async function NewProgramPage() {
  const user = await requireUser();
  const exercises = await db.query.exercise.findMany({
    where: and(eq(exercise.userId, user.id), eq(exercise.archived, false)),
    orderBy: [asc(exercise.name)],
    columns: { id: true, name: true, muscle: true, metrics: true, defaultRestSec: true },
  });
  return (
    <div className="max-w-3xl">
      <PageHeader kicker="Programmes" title="Nouveau prog" />
      <ProgramBuilder exercises={exercises} />
    </div>
  );
}
