import { describe, expect, it } from "vitest";
import { addMacros, computeTdee, defaultSlot, fmt, type FoodNutrients, formatQuantity, macrosFor, normalizeText, sumMacros, type TdeeInput } from "./nutrition";

const skyr: FoodNutrients = { unit: "g", kcal: 52, protein: 10, carbs: 3.6, fat: 0.2, fiber: null, servingSize: 150, servingLabel: "pot" };
const NNBSP = " ";

describe("macros", () => {
  it("calcule une quantité à partir des valeurs pour 100 g", () => {
    expect(macrosFor(skyr, 150)).toEqual({ kcal: 78, protein: 15, carbs: expect.closeTo(5.4, 5), fat: expect.closeTo(0.3, 5), fiber: 0 });
    expect(macrosFor(skyr, 0).kcal).toBe(0);
  });

  it("additionne les aliments d'un repas", () => {
    const a = macrosFor(skyr, 100);
    expect(addMacros(a, a).protein).toBe(20);
    expect(sumMacros([a, a, a]).kcal).toBe(156);
    expect(sumMacros([]).kcal).toBe(0);
  });

  it("affiche la quantité en grammes ou en portions", () => {
    expect(formatQuantity(skyr, 150, false)).toBe("150 g");
    expect(formatQuantity(skyr, 300, true)).toBe("2 pot · 300 g");
    expect(formatQuantity({ ...skyr, servingLabel: null }, 75, true)).toBe("0,5 portion · 75 g");
    expect(formatQuantity({ ...skyr, servingLabel: null }, 450, true)).toBe("3 portions · 450 g");
  });

  it("formate les nombres à la française", () => {
    expect(fmt(2230)).toBe(`2${NNBSP}230`);
    expect(fmt(6.25, 1)).toBe("6,3");
  });
});

describe("créneau par défaut selon l'heure de Paris", () => {
  const at = (h: number) => new Date(Date.UTC(2026, 11, 16, h - 1)); // décembre : Paris = UTC+1
  it("propose le repas en cours", () => {
    expect(defaultSlot(at(8))).toBe("breakfast");
    expect(defaultSlot(at(12))).toBe("lunch");
    expect(defaultSlot(at(16))).toBe("snack");
    expect(defaultSlot(at(20))).toBe("dinner");
    expect(defaultSlot(at(23))).toBe("snack");
  });
});

describe("calculateur TDEE", () => {
  const base: TdeeInput = { sex: "male", age: 30, heightCm: 180, weightKg: 80, bodyFat: null, activity: 1.55, weeklyChange: -0.5, proteinPerKg: 2, fatPct: 25 };

  it("Mifflin-St Jeor sans % de gras", () => {
    const r = computeTdee(base);
    expect(r.formula).toBe("mifflin");
    expect(r.bmr).toBe(1780); // 10×80 + 6,25×180 − 5×30 + 5
    expect(r.tdee).toBe(2759);
    expect(r.adjustment).toBe(-550); // −0,5 kg × 7700 / 7
    expect(r.targetKcal).toBe(2210); // arrondi à 10
  });

  it("répartit les macros : protéines par kg, lipides en %, glucides le reste", () => {
    const r = computeTdee(base);
    expect(r.protein).toBe(160);
    expect(r.fat).toBe(61);
    expect(r.carbs).toBe(255);
    // la somme retombe sur l'objectif (à l'arrondi près)
    expect(Math.abs(r.protein * 4 + r.carbs * 4 + r.fat * 9 - r.targetKcal)).toBeLessThan(10);
  });

  it("Katch-McArdle quand le % de gras est connu", () => {
    const r = computeTdee({ ...base, bodyFat: 15 });
    expect(r.formula).toBe("katch");
    expect(r.bmr).toBe(1839); // 370 + 21,6 × 68 kg de masse maigre
  });

  it("formule féminine", () => {
    expect(computeTdee({ ...base, sex: "female" }).bmr).toBe(1614);
  });

  it("ne descend jamais sous le métabolisme de base", () => {
    const r = computeTdee({ sex: "female", age: 30, heightCm: 165, weightKg: 60, bodyFat: null, activity: 1.2, weeklyChange: -0.75, proteinPerKg: 1.8, fatPct: 30 });
    expect(r.targetKcal).toBe(r.bmr);
    expect(r.clamped).toBe(true);
    expect(r.carbs).toBeGreaterThanOrEqual(0);
  });
});

describe("recherche", () => {
  it("ignore accents, casse et espaces autour", () => {
    expect(normalizeText("  Crème Fraîche ")).toBe("creme fraiche");
  });
});
