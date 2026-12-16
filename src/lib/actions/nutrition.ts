"use server";

import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { bodyWeight, food, foodLog, meal, mealFood, nutritionProfile } from "@/db/schema";
import { dayKey } from "@/lib/dates";
import { ageFromBirthYear, computeTdee, type FoodDraft, type FoodItem } from "@/lib/nutrition";
import { offProduct, offSearch } from "@/lib/off";
import { requireUser } from "@/lib/session";
import {
  type ActionResult,
  dayKeySchema,
  firstError,
  foodInput,
  logEntryInput,
  mealInput,
  profileInput,
  slotSchema,
} from "@/lib/validation";

const FOOD_COLS = {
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

function revalidateNutrition() {
  revalidatePath("/nutrition", "layout");
  revalidatePath("/");
}

async function ownedFoodIds(userId: string, ids: string[]) {
  if (!ids.length) return new Set<string>();
  const rows = await db
    .select({ id: food.id })
    .from(food)
    .where(and(eq(food.userId, userId), inArray(food.id, ids)));
  return new Set(rows.map((r) => r.id));
}

/* ------------------------------ aliments ------------------------------ */

export async function createFood(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = foodInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const [row] = await db.insert(food).values({ ...parsed.data, userId: user.id }).returning({ id: food.id });
  revalidateNutrition();
  return { ok: true, data: { id: row.id } };
}

export async function updateFood(id: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = foodInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const res = await db
    .update(food)
    .set({ ...parsed.data, archived: false })
    .where(and(eq(food.id, id), eq(food.userId, user.id)))
    .returning({ id: food.id });
  if (!res.length) return { ok: false, error: "Aliment introuvable" };
  revalidateNutrition();
  return { ok: true, data: { id } };
}

/** Supprime l'aliment s'il n'a jamais été mangé, sinon l'archive pour garder le journal. */
export async function deleteFood(id: string): Promise<ActionResult<{ archived: boolean }>> {
  const user = await requireUser();
  if (!(await ownedFoodIds(user.id, [id])).size) return { ok: false, error: "Aliment introuvable" };
  const used = await db.query.foodLog.findFirst({ where: eq(foodLog.foodId, id), columns: { id: true } });
  if (used) {
    await db.update(food).set({ archived: true }).where(eq(food.id, id));
    await db.delete(mealFood).where(eq(mealFood.foodId, id));
  } else {
    await db.delete(food).where(eq(food.id, id));
  }
  revalidateNutrition();
  return { ok: true, data: { archived: Boolean(used) } };
}

/* --------------------------- Open Food Facts --------------------------- */

export type BarcodeResult =
  | { kind: "library"; food: FoodItem }
  | { kind: "off"; draft: FoodDraft }
  | { kind: "none"; barcode: string };

/** Cherche d'abord dans la bibliothèque, puis sur Open Food Facts. */
export async function lookupBarcode(raw: string): Promise<ActionResult<BarcodeResult>> {
  const user = await requireUser();
  const barcode = raw.replace(/\D/g, "");
  if (!/^\d{6,14}$/.test(barcode)) return { ok: false, error: "Code-barres invalide" };

  const mine = await db.query.food.findFirst({
    where: and(eq(food.userId, user.id), eq(food.barcode, barcode)),
    columns: FOOD_COLS,
    orderBy: [asc(food.archived), desc(food.updatedAt)],
  });
  if (mine) return { ok: true, data: { kind: "library", food: mine } };

  try {
    const draft = await offProduct(barcode);
    return { ok: true, data: draft ? { kind: "off", draft } : { kind: "none", barcode } };
  } catch {
    return { ok: false, error: "Open Food Facts ne répond pas, réessaie dans un instant." };
  }
}

export async function searchOpenFoodFacts(q: string): Promise<ActionResult<FoodDraft[]>> {
  await requireUser();
  const query = q.trim().slice(0, 80);
  if (query.length < 2) return { ok: true, data: [] };
  try {
    return { ok: true, data: await offSearch(query) };
  } catch {
    return { ok: false, error: "Open Food Facts ne répond pas, réessaie dans un instant." };
  }
}

/** Ajoute un produit OFF à la bibliothèque (ou renvoie celui qui a déjà ce code-barres). */
export async function saveOffFood(input: unknown): Promise<ActionResult<FoodItem>> {
  const user = await requireUser();
  const parsed = foodInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const d = parsed.data;
  if (d.barcode) {
    const existing = await db.query.food.findFirst({
      where: and(eq(food.userId, user.id), eq(food.barcode, d.barcode)),
      columns: FOOD_COLS,
    });
    if (existing) {
      await db.update(food).set({ archived: false }).where(eq(food.id, existing.id));
      return { ok: true, data: existing };
    }
  }
  const [row] = await db.insert(food).values({ ...d, userId: user.id }).returning(FOOD_ROW);
  revalidateNutrition();
  return { ok: true, data: row };
}

const FOOD_ROW = {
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

/* -------------------------------- repas -------------------------------- */

export async function saveMeal(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = mealInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { items, ...data } = parsed.data;
  const owned = await ownedFoodIds(user.id, [...new Set(items.map((i) => i.foodId))]);
  if (items.some((i) => !owned.has(i.foodId))) return { ok: false, error: "Aliment introuvable" };

  let mealId = id;
  if (mealId) {
    const res = await db
      .update(meal)
      .set(data)
      .where(and(eq(meal.id, mealId), eq(meal.userId, user.id)))
      .returning({ id: meal.id });
    if (!res.length) return { ok: false, error: "Repas introuvable" };
  } else {
    const [row] = await db.insert(meal).values({ ...data, userId: user.id }).returning({ id: meal.id });
    mealId = row.id;
  }
  const mid = mealId;
  const del = db.delete(mealFood).where(eq(mealFood.mealId, mid));
  if (items.length) {
    await db.batch([del, db.insert(mealFood).values(items.map((it, position) => ({ ...it, mealId: mid, position })))]);
  } else {
    await db.batch([del]);
  }
  revalidateNutrition();
  return { ok: true, data: { id: mid } };
}

export async function deleteMeal(id: string): Promise<ActionResult> {
  const user = await requireUser();
  await db.delete(meal).where(and(eq(meal.id, id), eq(meal.userId, user.id)));
  revalidateNutrition();
  return { ok: true, data: undefined };
}

/* ------------------------------- journal ------------------------------- */

export async function addLogEntries(day: unknown, slot: unknown, entries: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const d = dayKeySchema.safeParse(day);
  const s = slotSchema.safeParse(slot);
  const e = logEntryInput.array().min(1).max(40).safeParse(entries);
  if (!d.success || !s.success || !e.success) return { ok: false, error: "Données invalides" };
  const owned = await ownedFoodIds(user.id, [...new Set(e.data.map((x) => x.foodId))]);
  if (e.data.some((x) => !owned.has(x.foodId))) return { ok: false, error: "Aliment introuvable" };
  await db.insert(foodLog).values(e.data.map((x) => ({ ...x, userId: user.id, day: d.data, slot: s.data })));
  revalidateNutrition();
  return { ok: true, data: undefined };
}

/** Copie tous les aliments d'un repas type dans le journal. */
export async function addMealToLog(day: unknown, slot: unknown, mealId: string): Promise<ActionResult> {
  const user = await requireUser();
  const m = await db.query.meal.findFirst({
    where: and(eq(meal.id, mealId), eq(meal.userId, user.id)),
    with: { items: { orderBy: (t, { asc }) => [asc(t.position)] } },
  });
  if (!m) return { ok: false, error: "Repas introuvable" };
  if (!m.items.length) return { ok: false, error: "Ce repas est vide" };
  return addLogEntries(
    day,
    slot,
    m.items.map((i) => ({ foodId: i.foodId, quantity: i.quantity, inPortions: i.inPortions })),
  );
}

export async function updateLogEntry(id: string, input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = logEntryInput.omit({ foodId: true }).extend({ slot: slotSchema }).safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  await db.update(foodLog).set(parsed.data).where(and(eq(foodLog.id, id), eq(foodLog.userId, user.id)));
  revalidateNutrition();
  return { ok: true, data: undefined };
}

export async function deleteLogEntry(id: string): Promise<ActionResult> {
  const user = await requireUser();
  await db.delete(foodLog).where(and(eq(foodLog.id, id), eq(foodLog.userId, user.id)));
  revalidateNutrition();
  return { ok: true, data: undefined };
}

/** Enregistre le contenu d'un créneau du journal comme repas type. */
export async function saveSlotAsMeal(day: unknown, slot: unknown, name: string): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const d = dayKeySchema.safeParse(day);
  const s = slotSchema.safeParse(slot);
  if (!d.success || !s.success) return { ok: false, error: "Données invalides" };
  const rows = await db
    .select({ foodId: foodLog.foodId, quantity: foodLog.quantity, inPortions: foodLog.inPortions })
    .from(foodLog)
    .where(and(eq(foodLog.userId, user.id), eq(foodLog.day, d.data), eq(foodLog.slot, s.data)))
    .orderBy(asc(foodLog.createdAt));
  if (!rows.length) return { ok: false, error: "Rien à enregistrer" };
  return saveMeal(null, { name, notes: null, items: rows });
}

/* ---------------------------- profil & poids ---------------------------- */

export async function saveProfile(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = profileInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const p = parsed.data;
  const r = computeTdee({ ...p, age: ageFromBirthYear(p.birthYear) });
  const values = {
    ...p,
    bmr: r.bmr,
    tdee: r.tdee,
    targetKcal: r.targetKcal,
    targetProtein: r.protein,
    targetCarbs: r.carbs,
    targetFat: r.fat,
  };
  await db
    .insert(nutritionProfile)
    .values({ ...values, userId: user.id })
    .onConflictDoUpdate({ target: nutritionProfile.userId, set: values });
  // le poids saisi compte comme pesée du jour
  await upsertWeight(user.id, dayKey(), p.weightKg);
  revalidateNutrition();
  return { ok: true, data: undefined };
}

async function upsertWeight(userId: string, day: string, weightKg: number) {
  await db
    .insert(bodyWeight)
    .values({ userId, day, weightKg })
    .onConflictDoUpdate({ target: [bodyWeight.userId, bodyWeight.day], set: { weightKg } });
}

export async function logWeight(day: unknown, weightKg: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const d = dayKeySchema.safeParse(day);
  const w = profileInput.shape.weightKg.safeParse(weightKg);
  if (!d.success || !w.success) return { ok: false, error: "Poids invalide" };
  await upsertWeight(user.id, d.data, Math.round(w.data * 10) / 10);
  revalidateNutrition();
  return { ok: true, data: undefined };
}
