import { MealBuilder } from "@/components/nutrition/meal-builder";
import { foodLibrary } from "@/lib/nutrition-queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Nouveau repas" };

export default async function NewMealPage() {
  const user = await requireUser();
  const foods = await foodLibrary(user.id);
  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="heading text-4xl sm:text-5xl font-bold leading-none">Nouveau repas</h1>
      <MealBuilder initial={{ name: "", notes: null, items: [] }} foods={foods} />
    </div>
  );
}
