import { Apple, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { FoodThumb } from "@/components/nutrition/food-picker";
import { FoodSearch } from "@/components/nutrition/food-search";
import { MacroLine } from "@/components/nutrition/macro-ui";
import { Card, EmptyState, LinkButton } from "@/components/ui";
import { fmt, normalizeText } from "@/lib/nutrition";
import { foodLibrary } from "@/lib/nutrition-queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Aliments" };

export default async function FoodsPage({ searchParams }: PageProps<"/nutrition/foods">) {
  const user = await requireUser();
  const q = String((await searchParams).q ?? "");
  const all = await foodLibrary(user.id);
  const n = normalizeText(q);
  const foods = n ? all.filter((f) => normalizeText(`${f.name} ${f.brand ?? ""}`).includes(n)) : all;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase leading-none">Aliments</h1>
        <LinkButton href="/nutrition/foods/new">
          <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Nouvel aliment</span>
        </LinkButton>
      </div>

      {all.length === 0 ? (
        <EmptyState
          icon={<Apple className="h-6 w-6" />}
          title="Bibliothèque vide"
          action={<LinkButton href="/nutrition/foods/new">Ajouter un aliment</LinkButton>}
        >
          Scanne un code-barres ou cherche sur Open Food Facts depuis ton journal : chaque produit utilisé atterrit ici. Tu peux aussi créer les tiens.
        </EmptyState>
      ) : (
        <>
          <FoodSearch initial={q} />
          <p className="text-xs text-faint">
            {foods.length} aliment{foods.length > 1 ? "s" : ""} · les plus utilisés récemment en premier · valeurs pour 100 g / ml
          </p>
          <Card className="divide-y divide-line overflow-hidden">
            {foods.map((f) => (
              <Link key={f.id} href={`/nutrition/foods/${f.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2">
                <FoodThumb food={f} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{f.name}</p>
                  <p className="truncate text-xs text-faint">{f.brand ?? " "}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold tabular">
                    {fmt(f.kcal)} <span className="text-xs font-normal text-faint">kcal</span>
                  </p>
                  <MacroLine m={f} className="text-[10px]" />
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-faint" />
              </Link>
            ))}
            {foods.length === 0 && <p className="p-4 text-sm text-muted">Aucun aliment ne correspond à « {q} ».</p>}
          </Card>
        </>
      )}
    </div>
  );
}
