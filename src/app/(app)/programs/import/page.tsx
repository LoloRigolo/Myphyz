import { and, asc, eq } from "drizzle-orm";
import { ImportPanel } from "@/components/programs/import-panel";
import { PageHeader } from "@/components/ui";
import { db } from "@/db";
import { exercise } from "@/db/schema";
import { aiPrompt } from "@/lib/program-json";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Importer des programmes" };

export default async function ImportPage() {
  const user = await requireUser();
  const names = await db
    .select({ name: exercise.name })
    .from(exercise)
    .where(and(eq(exercise.userId, user.id), eq(exercise.archived, false)))
    .orderBy(asc(exercise.name));
  return (
    <div className="max-w-3xl">
      <PageHeader kicker="Programmes" title="Importer" />
      <ImportPanel prompt={aiPrompt(names.map((n) => n.name))} />
    </div>
  );
}
