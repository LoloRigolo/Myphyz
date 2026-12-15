import { notFound } from "next/navigation";
import { MealBuilder } from "@/components/nutrition/meal-builder";
import { foodLibrary, mealList } from "@/lib/nutrition-queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Repas" };

export default async function MealPage({ params }: PageProps<"/nutrition/meals/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const [meals, foods] = await Promise.all([mealList(user.id), foodLibrary(user.id)]);
  const m = meals.find((x) => x.id === id);
  if (!m) notFound();
  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase leading-none truncate">{m.name}</h1>
      <MealBuilder
        id={m.id}
        initial={{ name: m.name, notes: m.notes, items: m.items.map((i) => ({ food: i.food, quantity: i.quantity, inPortions: i.inPortions })) }}
        foods={foods}
      />
    </div>
  );
}
