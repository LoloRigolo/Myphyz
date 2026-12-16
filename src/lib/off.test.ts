import { describe, expect, it } from "vitest";
import { toDraft } from "./off";
import { foodInput } from "./validation";

const nutella = {
  code: "3017620422003",
  product_name_fr: "Nutella",
  brands: "Ferrero,Nutella",
  nutriments: { "energy-kcal_100g": 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9, sugars_100g: 56.3, salt_100g: 0.107, "saturated-fat_100g": 10.6, calcium_100g: 0.108 },
  serving_quantity: "15",
  serving_size: "15 g",
  quantity: "400 g",
  image_front_small_url: "https://images.openfoodfacts.org/nutella.jpg",
};

describe("fiche Open Food Facts → aliment", () => {
  it("reprend les valeurs pour 100 g", () => {
    expect(toDraft(nutella)).toMatchObject({
      name: "Nutella",
      brand: "Ferrero",
      barcode: "3017620422003",
      unit: "g",
      kcal: 539,
      protein: 6.3,
      carbs: 57.5,
      fat: 30.9,
      fiber: null,
      salt: 0.1,
      micros: { saturatedFat: 10.6, calcium: 108 },
      servingSize: 15,
      servingLabel: "15 g",
      source: "off",
    });
  });

  it("produit un aliment accepté par la validation", () => {
    expect(foodInput.safeParse(toDraft(nutella)).success).toBe(true);
  });

  it("calcule les kcal depuis les kJ si besoin", () => {
    const d = toDraft({ ...nutella, nutriments: { "energy-kj_100g": 2255, proteins_100g: "6,3" } });
    expect(d?.kcal).toBe(539);
    expect(d?.protein).toBe(6.3);
  });

  it("détecte les liquides et nettoie la marque", () => {
    const d = toDraft({ ...nutella, quantity: "1 L", brands: ["xx:Netto"] });
    expect(d?.unit).toBe("ml");
    expect(d?.brand).toBe("Netto");
  });

  it("rejette les fiches inutilisables", () => {
    expect(toDraft({ ...nutella, product_name_fr: "", product_name: "" })).toBeNull();
    expect(toDraft({ ...nutella, code: "12" })).toBeNull();
    expect(toDraft({ ...nutella, nutriments: {} })).toBeNull();
  });

  it("n'accepte que les images en https et borne les valeurs", () => {
    const d = toDraft({ ...nutella, image_front_small_url: "http://x/y.jpg", nutriments: { "energy-kcal_100g": 5000, fat_100g: 140 } });
    expect(d?.imageUrl).toBeNull();
    expect(d?.kcal).toBe(950);
    expect(d?.fat).toBe(100);
  });
});
