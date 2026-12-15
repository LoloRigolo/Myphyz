import { FoodForm } from "@/components/nutrition/food-form";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Nouvel aliment" };

export default async function NewFoodPage({ searchParams }: PageProps<"/nutrition/foods/new">) {
  await requireUser();
  const raw = String((await searchParams).barcode ?? "").replace(/\D/g, "");
  const barcode = /^\d{6,14}$/.test(raw) ? raw : null;
  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase leading-none">Nouvel aliment</h1>
      <FoodForm barcode={barcode} />
    </div>
  );
}
