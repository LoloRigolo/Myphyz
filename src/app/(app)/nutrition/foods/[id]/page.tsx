import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { FoodForm } from "@/components/nutrition/food-form";
import { db } from "@/db";
import { food } from "@/db/schema";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Aliment" };

export default async function FoodPage({ params }: PageProps<"/nutrition/foods/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const f = await db.query.food.findFirst({ where: and(eq(food.id, id), eq(food.userId, user.id)) });
  if (!f) notFound();
  const { id: _id, userId: _u, archived: _a, createdAt: _c, updatedAt: _up, ...initial } = f;
  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase leading-none truncate">{f.name}</h1>
      <FoodForm id={f.id} initial={initial} />
    </div>
  );
}
