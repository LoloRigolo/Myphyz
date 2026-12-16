import "server-only";
import { and, asc, desc, eq, gte, lte, max, sql } from "drizzle-orm";
import { db } from "@/db";
import { bodyWeight, food, foodLog, meal, nutritionProfile } from "@/db/schema";
import { sumNutrients, type NutrientTotal } from "./micros";
import { type FoodItem, macrosFor, type Macros, sumMacros, ZERO_MACROS } from "./nutrition";

const FOOD_SELECT = {
  id: food.id,
  name: food.name,
  brand: food.brand,
  barcode: food.barcode,
  imageUrl: food.imageUrl,
  unit: food.unit,
  kcal: food.kcal,
  protein: food.protein,
  carbs: food.carbs,
  fat: food.fat,
  fiber: food.fiber,
  sugars: food.sugars,
  salt: food.salt,
  micros: food.micros,
  servingSize: food.servingSize,
  servingLabel: food.servingLabel,
};

/** Bibliothèque, les aliments mangés récemment en premier. */
export async function foodLibrary(userId: string): Promise<FoodItem[]> {
  const lastUsed = db
    .select({ foodId: foodLog.foodId, at: max(foodLog.createdAt).as("at") })
    .from(foodLog)
    .where(eq(foodLog.userId, userId))
    .groupBy(foodLog.foodId)
    .as("last_used");
  const rows = await db
    .select(FOOD_SELECT)
    .from(food)
    .leftJoin(lastUsed, eq(lastUsed.foodId, food.id))
    .where(and(eq(food.userId, userId), eq(food.archived, false)))
    .orderBy(sql`${lastUsed.at} is null`, desc(lastUsed.at), asc(food.name));
  return rows;
}

export async function mealList(userId: string) {
  const rows = await db.query.meal.findMany({
    where: eq(meal.userId, userId),
    orderBy: [asc(meal.name)],
    with: { items: { orderBy: (t, { asc }) => [asc(t.position)], with: { food: { columns: FOOD_COLUMNS } } } },
  });
  return rows.map((m) => {
    const totals = sumMacros(m.items.map((i) => macrosFor(i.food, i.quantity)));
    return { id: m.id, name: m.name, notes: m.notes, items: m.items, totals, kcal: totals.kcal, count: m.items.length };
  });
}

const FOOD_COLUMNS = {
  id: true,
  name: true,
  brand: true,
  barcode: true,
  imageUrl: true,
  unit: true,
  kcal: true,
  protein: true,
  carbs: true,
  fat: true,
  fiber: true,
  sugars: true,
  salt: true,
  micros: true,
  servingSize: true,
  servingLabel: true,
} as const;

export type LogEntry = {
  id: string;
  slot: "breakfast" | "lunch" | "dinner" | "snack";
  quantity: number;
  inPortions: boolean;
  food: FoodItem;
  macros: Macros;
};

export async function dayLog(
  userId: string,
  day: string,
): Promise<{ entries: LogEntry[]; totals: Macros; nutrients: NutrientTotal[] }> {
  const rows = await db.query.foodLog.findMany({
    where: and(eq(foodLog.userId, userId), eq(foodLog.day, day)),
    orderBy: [asc(foodLog.createdAt)],
    with: { food: { columns: FOOD_COLUMNS } },
  });
  const entries = rows.map((r) => ({
    id: r.id,
    slot: r.slot,
    quantity: r.quantity,
    inPortions: r.inPortions,
    food: r.food,
    macros: macrosFor(r.food, r.quantity),
  }));
  return {
    entries,
    totals: entries.length ? sumMacros(entries.map((e) => e.macros)) : ZERO_MACROS,
    nutrients: sumNutrients(entries.map((e) => ({ quantity: e.quantity, ...e.food }))),
  };
}

export async function getProfile(userId: string) {
  return db.query.nutritionProfile.findFirst({ where: eq(nutritionProfile.userId, userId) });
}

export async function latestWeight(userId: string) {
  return db.query.bodyWeight.findFirst({
    where: eq(bodyWeight.userId, userId),
    orderBy: [desc(bodyWeight.day)],
  });
}

export async function weightOn(userId: string, day: string) {
  return db.query.bodyWeight.findFirst({ where: and(eq(bodyWeight.userId, userId), eq(bodyWeight.day, day)) });
}

export async function weightSeries(userId: string, fromDay: string) {
  return db
    .select({ day: bodyWeight.day, weightKg: bodyWeight.weightKg })
    .from(bodyWeight)
    .where(and(eq(bodyWeight.userId, userId), gte(bodyWeight.day, fromDay)))
    .orderBy(asc(bodyWeight.day));
}

/** Calories par jour sur une plage (jours sans saisie absents). */
export async function kcalByDay(userId: string, fromDay: string, toDay: string) {
  const rows = await db.query.foodLog.findMany({
    where: and(eq(foodLog.userId, userId), gte(foodLog.day, fromDay), lte(foodLog.day, toDay)),
    columns: { day: true, quantity: true },
    with: { food: { columns: { kcal: true, protein: true, carbs: true, fat: true, fiber: true, unit: true, servingSize: true, servingLabel: true } } },
  });
  const byDay = new Map<string, Macros>();
  for (const r of rows) {
    const m = macrosFor(r.food, r.quantity);
    const prev = byDay.get(r.day) ?? ZERO_MACROS;
    byDay.set(r.day, sumMacros([prev, m]));
  }
  return byDay;
}
