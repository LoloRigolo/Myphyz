import { describe, expect, it } from "vitest";
import { formatNumberInput, parseNumberInput } from "./number-input";

describe("parseNumberInput", () => {
  it("accepte la virgule et le point", () => {
    expect(parseNumberInput("12,5")).toBe(12.5);
    expect(parseNumberInput(" 12.5 ")).toBe(12.5);
    expect(parseNumberInput("80")).toBe(80);
  });

  it("renvoie null pour un champ vide ou illisible", () => {
    expect(parseNumberInput("")).toBeNull();
    expect(parseNumberInput("   ")).toBeNull();
    expect(parseNumberInput("abc")).toBeNull();
  });

  it("lit m:ss en secondes ou en minutes selon l'unité", () => {
    expect(parseNumberInput("1:30", "s")).toBe(90);
    expect(parseNumberInput("1:30", "min")).toBe(1.5);
    expect(parseNumberInput("0:45", "s")).toBe(45);
  });

  it("ignore les deux-points quand l'exo ne mesure pas de durée", () => {
    expect(parseNumberInput("1:30")).toBeNull();
  });
});

describe("formatNumberInput", () => {
  it("affiche une virgule et arrondit à 3 décimales", () => {
    expect(formatNumberInput(12.5)).toBe("12,5");
    expect(formatNumberInput(1 / 3)).toBe("0,333");
    expect(formatNumberInput(80)).toBe("80");
  });

  it("affiche un champ vide sans valeur", () => {
    expect(formatNumberInput(null)).toBe("");
    expect(formatNumberInput(undefined)).toBe("");
  });

  it("fait l'aller-retour avec parseNumberInput", () => {
    for (const v of [0, 2.5, 102.75, 1000]) expect(parseNumberInput(formatNumberInput(v))).toBe(v);
  });
});
