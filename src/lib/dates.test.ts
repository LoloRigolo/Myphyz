import { describe, expect, it } from "vitest";
import { addDays, dayKey, dayToDate, durationMinutes, formatMinutes, isDayKey, relativeDay, shiftDay, startOfDay, startOfWeek } from "./dates";

describe("jours au format YYYY-MM-DD (heure de Paris)", () => {
  it("prend le jour de Paris, pas celui d'UTC", () => {
    // 23 h 30 UTC le 31/12 = 00 h 30 à Paris le 1/1
    expect(dayKey(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    expect(dayKey(new Date("2026-06-15T21:59:00Z"))).toBe("2026-06-15");
    expect(dayKey(new Date("2026-06-15T22:01:00Z"))).toBe("2026-06-16");
  });

  it("décale d'un nombre de jours, fin de mois et année bissextile comprises", () => {
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDay("2028-03-01", -1)).toBe("2028-02-29");
    expect(shiftDay("2026-03-29", 7)).toBe("2026-04-05");
  });

  it("valide le format", () => {
    expect(isDayKey("2026-12-16")).toBe(true);
    expect(isDayKey("2026-13-40")).toBe(false);
    expect(isDayKey("16/12/2026")).toBe(false);
    expect(isDayKey(42)).toBe(false);
  });

  it("place le jour affiché à midi pour éviter les décalages", () => {
    expect(dayKey(dayToDate("2026-03-29"))).toBe("2026-03-29");
    expect(dayKey(dayToDate("2026-10-25"))).toBe("2026-10-25");
  });
});

describe("débuts de jour et de semaine", () => {
  it("minuit de Paris en hiver (UTC+1) et en été (UTC+2)", () => {
    expect(startOfDay(new Date("2026-01-15T12:00:00Z")).toISOString()).toBe("2026-01-14T23:00:00.000Z");
    expect(startOfDay(new Date("2026-07-15T12:00:00Z")).toISOString()).toBe("2026-07-14T22:00:00.000Z");
  });

  it("la semaine commence le lundi, y compris au passage à l'heure d'été", () => {
    // dimanche 29 mars 2026 : passage à l'heure d'été ; le lundi précédent est le 23
    expect(startOfWeek(new Date("2026-03-29T18:00:00Z")).toISOString()).toBe("2026-03-22T23:00:00.000Z");
    // un lundi reste son propre début de semaine
    expect(startOfWeek(new Date("2026-12-14T08:00:00Z")).toISOString()).toBe("2026-12-13T23:00:00.000Z");
  });

  it("ajoute des jours calendaires malgré le changement d'heure", () => {
    expect(addDays(new Date("2026-03-28T12:00:00Z"), 1).toISOString()).toBe("2026-03-28T23:00:00.000Z");
    expect(addDays(new Date("2026-03-29T12:00:00Z"), 1).toISOString()).toBe("2026-03-29T22:00:00.000Z");
  });
});

describe("durées et dates relatives", () => {
  const now = new Date("2026-12-16T12:00:00Z");

  it("dit aujourd'hui, hier, il y a n jours / semaines", () => {
    expect(relativeDay(new Date("2026-12-16T07:00:00Z"), now)).toBe("aujourd'hui");
    // 23 h 30 UTC le 15 = 0 h 30 le 16 à Paris
    expect(relativeDay(new Date("2026-12-15T23:30:00Z"), now)).toBe("aujourd'hui");
    expect(relativeDay(new Date("2026-12-15T22:30:00Z"), now)).toBe("hier");
    expect(relativeDay(new Date("2026-12-15T12:00:00Z"), now)).toBe("hier");
    expect(relativeDay(new Date("2026-12-12T12:00:00Z"), now)).toBe("il y a 4 j");
    expect(relativeDay(new Date("2026-12-01T12:00:00Z"), now)).toBe("il y a 2 sem.");
  });

  it("formate les minutes", () => {
    expect(durationMinutes(new Date(0), new Date(55 * 60000))).toBe(55);
    expect(durationMinutes(new Date(0), null)).toBeNull();
    expect(formatMinutes(55)).toBe("55 min");
    expect(formatMinutes(65)).toBe("1 h 05");
  });
});
