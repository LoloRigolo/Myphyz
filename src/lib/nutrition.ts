/** Calculs nutrition partagés (client + serveur). */
import type { Micros } from "./micros";

export type Macros = { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
export const ZERO_MACROS: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

export type FoodNutrients = {
  unit: "g" | "ml";
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  servingSize: number | null;
  servingLabel: string | null;
};

/** Macros d'une quantité (en g / ml) d'un aliment défini pour 100 g / ml. */
export function macrosFor(f: FoodNutrients, quantity: number): Macros {
  const r = quantity / 100;
  return { kcal: f.kcal * r, protein: f.protein * r, carbs: f.carbs * r, fat: f.fat * r, fiber: (f.fiber ?? 0) * r };
}

export function addMacros(a: Macros, b: Macros): Macros {
  return { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat, fiber: a.fiber + b.fiber };
}

export function sumMacros(list: Macros[]) {
  return list.reduce(addMacros, ZERO_MACROS);
}

const nf = (d: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: d });
export const fmt = (n: number, d = 0) => nf(d).format(n);

/** « 150 g », « 2 portions (60 g) », « 1 tranche (30 g) » */
export function formatQuantity(f: FoodNutrients, quantity: number, inPortions: boolean) {
  const base = `${fmt(quantity, 1)} ${f.unit}`;
  if (inPortions && f.servingSize) {
    const n = quantity / f.servingSize;
    const label = f.servingLabel?.trim() || (n > 1 ? "portions" : "portion");
    return `${fmt(n, 2)} ${label} · ${base}`;
  }
  return base;
}

export const SLOT_LABEL: Record<string, string> = {
  breakfast: "Petit-déj",
  lunch: "Déjeuner",
  dinner: "Dîner",
  snack: "Collations",
};

/** Créneau par défaut selon l'heure (Paris). */
export function defaultSlot(now = new Date()) {
  const h = Number(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "numeric" }).format(now).replace(/\D/g, ""));
  if (h < 11) return "breakfast";
  if (h < 15) return "lunch";
  if (h >= 18 && h < 23) return "dinner";
  return "snack";
}

/* ------------------------------------------------------------------ */
/* Calculateur TDEE                                                    */
/* ------------------------------------------------------------------ */

export const ACTIVITY_LEVELS = [
  { value: 1.2, label: "Sédentaire", hint: "Bureau, peu ou pas de sport" },
  { value: 1.375, label: "Légèrement actif", hint: "1–3 séances / semaine" },
  { value: 1.55, label: "Actif", hint: "3–5 séances / semaine" },
  { value: 1.725, label: "Très actif", hint: "6–7 séances / semaine" },
  { value: 1.9, label: "Extrême", hint: "Sport 2×/jour ou boulot physique" },
] as const;

export const GOALS = [
  { value: -0.75, label: "Sèche rapide", hint: "−0,75 kg / sem." },
  { value: -0.5, label: "Sèche", hint: "−0,5 kg / sem." },
  { value: -0.25, label: "Sèche douce", hint: "−0,25 kg / sem." },
  { value: 0, label: "Maintien", hint: "Stable" },
  { value: 0.25, label: "Prise propre", hint: "+0,25 kg / sem." },
  { value: 0.5, label: "Prise de masse", hint: "+0,5 kg / sem." },
] as const;

export type TdeeInput = {
  sex: "male" | "female";
  age: number;
  heightCm: number;
  weightKg: number;
  bodyFat: number | null;
  activity: number;
  weeklyChange: number;
  proteinPerKg: number;
  fatPct: number;
};

/** ~7700 kcal par kg de masse corporelle. */
const KCAL_PER_KG = 7700;

export function computeTdee(i: TdeeInput) {
  // Katch-McArdle si on connaît le % de gras, sinon Mifflin-St Jeor
  const formula = i.bodyFat !== null && i.bodyFat > 3 && i.bodyFat < 60 ? "katch" : "mifflin";
  const bmr =
    formula === "katch"
      ? 370 + 21.6 * i.weightKg * (1 - i.bodyFat! / 100)
      : 10 * i.weightKg + 6.25 * i.heightCm - 5 * i.age + (i.sex === "male" ? 5 : -161);
  const tdee = bmr * i.activity;
  const adjustment = (i.weeklyChange * KCAL_PER_KG) / 7;
  // garde-fou : jamais sous le métabolisme de base
  const targetKcal = Math.max(Math.round(bmr), Math.round((tdee + adjustment) / 10) * 10);

  const protein = Math.round(i.proteinPerKg * i.weightKg);
  const fat = Math.round((targetKcal * (i.fatPct / 100)) / 9);
  const carbs = Math.max(0, Math.round((targetKcal - protein * 4 - fat * 9) / 4));

  return {
    formula,
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    adjustment: Math.round(adjustment),
    targetKcal,
    protein,
    fat,
    carbs,
    clamped: targetKcal === Math.round(bmr) && tdee + adjustment < bmr,
  };
}

export function ageFromBirthYear(year: number, now = new Date()) {
  return now.getFullYear() - year;
}

/** Aliment tel que manipulé côté client. */
export type FoodItem = FoodNutrients & {
  id: string;
  name: string;
  brand: string | null;
  barcode: string | null;
  imageUrl: string | null;
  sugars: number | null;
  salt: number | null;
  micros: Micros | null;
};

/** Brouillon Open Food Facts (pas encore dans la bibliothèque). */
export type FoodDraft = Omit<FoodItem, "id"> & {
  barcode: string;
  source: "off" | "manual";
};

export function normalizeText(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}
