import { ChevronRight, Plus, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { MacroLine } from "@/components/nutrition/macro-ui";
import { Card, EmptyState, LinkButton } from "@/components/ui";
import { fmt } from "@/lib/nutrition";
import { mealList } from "@/lib/nutrition-queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Repas types" };

export default async function MealsPage() {
  const user = await requireUser();
  const meals = await mealList(user.id);
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase leading-none">Repas types</h1>
        <LinkButton href="/nutrition/meals/new">
          <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Nouveau repas</span>
        </LinkButton>
      </div>
      {meals.length === 0 ? (
        <EmptyState
          icon={<UtensilsCrossed className="h-6 w-6" />}
          title="Aucun repas type"
          action={<LinkButton href="/nutrition/meals/new">Créer un repas</LinkButton>}
        >
          Ton petit-déj de tous les jours, ton post-training… Ajoute-le au journal en un tap. Astuce : depuis le journal, l&apos;icône signet enregistre un repas déjà saisi.
        </EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {meals.map((m) => (
            <Link key={m.id} href={`/nutrition/meals/${m.id}`} className="group">
              <Card className="flex h-full items-center gap-3 p-4 transition-colors group-hover:border-accent/30">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-2xl font-bold uppercase leading-tight truncate">{m.name}</p>
                  <p className="mt-0.5 truncate text-xs text-faint">{m.items.map((i) => i.food.name).join(" · ") || "Vide"}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <span className="text-sm font-semibold tabular">{fmt(m.totals.kcal)} kcal</span>
                    <MacroLine m={m.totals} />
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-faint" />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
