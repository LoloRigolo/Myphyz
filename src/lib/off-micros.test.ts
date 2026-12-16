import { describe, expect, it } from "vitest";
import { MICRO_KEYS, MICROS, microMax, microsFromOff, sumNutrients } from "./micros";
import { toDraft } from "./off";
import { foodInput } from "./validation";

/** Céréales enrichies : la fiche OFF type qui donne des vitamines et minéraux (valeurs en g / 100 g). */
const cereales = {
  code: "5053827201234",
  product_name_fr: "Céréales enrichies",
  brands: "Marque",
  quantity: "375 g",
  nutriments: {
    "energy-kcal_100g": 378,
    proteins_100g: 8,
    carbohydrates_100g: 80,
    fat_100g: 1.5,
    fiber_100g: 4.5,
    sugars_100g: 12,
    salt_100g: 0.8,
    "saturated-fat_100g": 0.3,
    "vitamin-d_100g": 0.0000042,
    "vitamin-b1_100g": 0.00077,
    "vitamin-b2_100g": 0.00098,
    "vitamin-pp_100g": 0.0112,
    "pantothenic-acid_100g": 0.0042,
    "vitamin-b6_100g": 0.00098,
    "vitamin-b9_100g": 0.00014,
    "vitamin-b12_100g": 0.00000175,
    iron_100g: 0.008,
    calcium_100g: "0,45",
  },
};

describe("micronutriments importés d'Open Food Facts", () => {
  it("récupère les vitamines et minéraux d'un produit enrichi, dans la bonne unité", () => {
    expect(toDraft(cereales)?.micros).toEqual({
      vitaminD: 4.2, // µg
      vitaminB1: 0.77, // mg
      vitaminB2: 0.98,
      vitaminB3: 11.2, // clé OFF « vitamin-pp »
      vitaminB5: 4.2, // clé OFF « pantothenic-acid »
      vitaminB6: 0.98,
      vitaminB9: 140, // µg
      vitaminB12: 1.75, // µg
      iron: 8, // mg
      calcium: 450, // virgule décimale acceptée
      saturatedFat: 0.3, // g
    });
  });

  it("garde fibres, sucres et sel dans leurs colonnes, pas dans les micros", () => {
    const d = toDraft(cereales);
    expect(d).toMatchObject({ fiber: 4.5, sugars: 12, salt: 0.8 });
    expect(d?.micros).not.toHaveProperty("fiber");
    expect(d?.micros).not.toHaveProperty("salt");
  });

  it("donne un aliment accepté par la validation, micros compris", () => {
    const parsed = foodInput.parse(toDraft(cereales));
    expect(parsed.micros).toEqual(toDraft(cereales)?.micros);
  });

  it("met micros à null quand la fiche n'en donne pas (cas le plus courant)", () => {
    const d = toDraft({ ...cereales, nutriments: { "energy-kcal_100g": 52, carbohydrates_100g: 14, sugars_100g: 10 } });
    expect(d).not.toBeNull();
    expect(d?.micros).toBeNull();
  });

  it("lit chaque nutriment depuis sa clé OFF et le convertit selon son unité", () => {
    const perGram = { g: 1, mg: 1_000, "µg": 1_000_000 } as const;
    for (const k of MICRO_KEYS) {
      const { off, unit } = MICROS[k];
      expect(microsFromOff({ [`${off}_100g`]: 0.001 })).toEqual({ [k]: 0.001 * perGram[unit] });
    }
  });

  it("chaque nutriment a sa propre clé OFF", () => {
    const keys = MICRO_KEYS.map((k) => MICROS[k].off);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("ignore les valeurs vides, illisibles ou négatives", () => {
    expect(microsFromOff({ "vitamin-c_100g": "", "iron_100g": "abc", "zinc_100g": -0.01, "calcium_100g": null, "iodine_100g": {} })).toBeNull();
    // une chaîne vide n'est pas un zéro
    expect(microsFromOff({ "vitamin-c_100g": "" })).toBeNull();
    expect(microsFromOff({ "vitamin-c_100g": 0 })).toEqual({ vitaminC: 0 });
  });

  it("un champ vide ne compte pas comme 0 pour les fibres, sucres et sel non plus", () => {
    const d = toDraft({ ...cereales, nutriments: { "energy-kcal_100g": 52, fiber_100g: "", sugars_100g: " ", salt_100g: "0,2" } });
    expect(d).toMatchObject({ fiber: null, sugars: null, salt: 0.2 });
  });

  it("ne lit que les valeurs pour 100 g, pas par portion", () => {
    expect(microsFromOff({ "vitamin-c_serving": 0.05, "vitamin-c": 0.05 })).toBeNull();
  });

  it("arrondit à 3 chiffres significatifs et borne les valeurs aberrantes", () => {
    expect(microsFromOff({ "vitamin-c_100g": 0.0123456 })).toEqual({ vitaminC: 12.3 });
    expect(microsFromOff({ "vitamin-b12_100g": 0.000001234 })).toEqual({ vitaminB12: 1.23 });
    expect(microsFromOff({ "calcium_100g": 500 })).toEqual({ calcium: microMax("calcium") });
  });

  it("le scan alimente le bilan du jour", () => {
    const d = toDraft(cereales)!;
    // 40 g de céréales : 40 % des valeurs pour 100 g
    const totals = Object.fromEntries(sumNutrients([{ quantity: 40, ...d }]).map((t) => [t.key, t]));
    expect(totals.vitaminD.amount).toBeCloseTo(1.68);
    expect(totals.iron.amount).toBeCloseTo(3.2);
    expect(totals.iron.pct).toBeCloseTo(3.2 / 14);
    expect(totals.fiber.amount).toBeCloseTo(1.8);
    expect(totals.vitaminC).toBeUndefined();
  });
});
