import { asc, eq } from "drizzle-orm";
import { History } from "lucide-react";
import { LogPastButton } from "@/components/history/log-past-button";
import { WorkoutRow } from "@/components/history/workout-row";
import { StartButton } from "@/components/start-button";
import { Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { program } from "@/db/schema";
import { formatMonth } from "@/lib/dates";
import { type WorkoutListItem, workoutsWithTotals } from "@/lib/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Historique" };
const PAGE = 40;

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const user = await requireUser();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [list, programs] = await Promise.all([
    workoutsWithTotals(user.id, { limit: PAGE + 1, offset: (page - 1) * PAGE }),
    db.query.program.findMany({
      where: eq(program.userId, user.id),
      orderBy: [asc(program.name)],
      columns: { id: true, name: true },
    }),
  ]);
  const hasMore = list.length > PAGE;
  const items = list.slice(0, PAGE);

  const months: { label: string; items: WorkoutListItem[] }[] = [];
  for (const w of items) {
    const label = formatMonth(w.startedAt);
    if (months.at(-1)?.label !== label) months.push({ label, items: [] });
    months.at(-1)!.items.push(w);
  }

  return (
    <>
      <PageHeader kicker="Toutes tes séances" title="Historique" action={<LogPastButton programs={programs} />} />
      {items.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="Rien pour l'instant"
          action={<StartButton programId={null} label="Lancer une séance" />}
        >
          Tes séances terminées apparaîtront ici.
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {months.map((m) => (
            <section key={m.label}>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-[0.18em] text-muted">
                {m.label} <span className="text-faint">· {m.items.length} séance{m.items.length > 1 ? "s" : ""}</span>
              </h2>
              <Card className="divide-y divide-line overflow-hidden">
                {m.items.map((w) => (
                  <WorkoutRow key={w.id} w={w} />
                ))}
              </Card>
            </section>
          ))}
          <div className="flex justify-between">
            {page > 1 ? (
              <LinkButton variant="ghost" href={`/history?page=${page - 1}`}>
                ← Plus récentes
              </LinkButton>
            ) : (
              <span />
            )}
            {hasMore && (
              <LinkButton variant="ghost" href={`/history?page=${page + 1}`}>
                Plus anciennes →
              </LinkButton>
            )}
          </div>
        </div>
      )}
    </>
  );
}
