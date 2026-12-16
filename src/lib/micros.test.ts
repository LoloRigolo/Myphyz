import { describe, expect, it } from "vitest";
import { cleanMicros, formatMicro, MICRO_KEYS, microMax, microsFromOff, NUTRIENTS, sumNutrients } from "./micros";
import { foodInput } from "./validation";

const entry = (quantity: number, micros: Record<string, number> | null, basics: { fiber?: number; sugars?: number; salt?: number } = {}) => ({
  quantity,
  micros,
  fiber: basics.fiber ?? null,
  sugars: basics.sugars ?? null,
  salt: basics.salt ?? null,
});

describe("micronutriments d'un aliment", () => {
  it("garde seulement les valeurs renseignées", () => {
    expect(cleanMicros({ vitaminC: 12, iron: null, calcium: undefined, inconnu: 3 } as never)).toEqual({ vitaminC: 12 });
    expect(cleanMicros({ vitaminC: -1 })).toBeNull();
    expect(cleanMicros(null)).toBeNull();
  });

  it("convertit les valeurs Open Food Facts (en g) dans l'unité de chaque nutriment", () => {
    expect(microsFromOff({ "vitamin-c_100g": 0.0108, "vitamin-d_100g": "0,0000025", "calcium_100g": 0.12, "saturated-fat_100g": 10.6, "iron_100g": -1 })).toEqual({
      vitaminC: 10.8,
      vitaminD: 2.5,
      calcium: 120,
      saturatedFat: 10.6,
    });
    expect(microsFromOff({ "energy-kcal_100g": 500 })).toBeNull();
  });

  it("chaque nutriment a un libellé, une unité, une référence et un plafond", () => {
    for (const k of MICRO_KEYS) {
      expect(NUTRIENTS[k].ref).toBeGreaterThan(0);
      expect(microMax(k)).toBeGreaterThanOrEqual(100);
    }
  });

  it("est accepté par la validation des aliments, vide compris", () => {
    const base = { name: "Kiwi", brand: null, barcode: null, unit: "g", kcal: 61, protein: 1.1, carbs: 15, fat: 0.5, fiber: 3, sugars: 9, salt: 0, servingSize: null, servingLabel: null, imageUrl: null, source: "manual" };
    expect(foodInput.parse({ ...base, micros: { vitaminC: 93, iron: null } }).micros).toEqual({ vitaminC: 93 });
    expect(foodInput.parse({ ...base, micros: {} }).micros).toBeNull();
    expect(foodInput.parse(base).micros).toBeNull();
    expect(foodInput.safeParse({ ...base, micros: { vitaminC: -5 } }).success).toBe(false);
  });
});

describe("bilan du jour", () => {
  it("additionne selon la quantité mangée et compte les aliments renseignés", () => {
    const totals = sumNutrients([entry(150, { vitaminC: 93 }, { fiber: 3 }), entry(200, { vitaminC: 10, calcium: 120 }), entry(100, null, { salt: 1.2 })]);
    const by = Object.fromEntries(totals.map((t) => [t.key, t]));
    expect(by.vitaminC).toMatchObject({ amount: 159.5, known: 2 });
    expect(by.vitaminC.pct).toBeCloseTo(159.5 / 80);
    expect(by.calcium).toMatchObject({ amount: 240, pct: 0.3, known: 1 });
    expect(by.fiber).toMatchObject({ amount: 4.5, known: 1 });
    expect(by.salt.amount).toBe(1.2);
    expect(by.salt.pct).toBeCloseTo(0.2);
    expect(by.iron).toBeUndefined();
  });

  it("ne liste rien sans données", () => {
    expect(sumNutrients([entry(100, null)])).toEqual([]);
  });

  it("formate selon l'ordre de grandeur", () => {
    expect(formatMicro(159.5, "mg")).toBe("160 mg");
    expect(formatMicro(12.34, "µg")).toBe("12,3 µg");
    expect(formatMicro(1.234, "g")).toBe("1,23 g");
  });
});
