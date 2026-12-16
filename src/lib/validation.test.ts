import { describe, expect, it } from "vitest";
import { dayKeySchema, exerciseInput, firstError, logEntryInput, metricsSchema, profileInput } from "./validation";

describe("validation des formulaires", () => {
  it("un exo doit mesurer au moins une chose", () => {
    const none = metricsSchema.safeParse({ reps: false, weight: null, duration: null, distance: null, custom: null });
    expect(none.success).toBe(false);
    expect(!none.success && firstError(none.error)).toBe("Choisis au moins une mesure");
  });

  it("nettoie le nom d'un exo et exige un nom", () => {
    const base = { muscle: "dos", metrics: { reps: true, weight: "kg", duration: null, distance: null, custom: null }, defaultRestSec: 90, notes: null };
    const parsed = exerciseInput.parse({ ...base, name: "  Tirage  " });
    expect(parsed.name).toBe("Tirage");
    const empty = exerciseInput.safeParse({ ...base, name: "   " });
    expect(!empty.success && firstError(empty.error)).toBe("Nom requis");
  });

  it("refuse une quantité nulle dans le journal", () => {
    const r = logEntryInput.safeParse({ foodId: "x", quantity: 0, inPortions: false });
    expect(!r.success && firstError(r.error)).toBe("Quantité invalide");
  });

  it("borne le profil du calculateur", () => {
    const ok = { sex: "male", birthYear: 1995, heightCm: 180, weightKg: 80, bodyFat: null, activity: 1.55, weeklyChange: 0, proteinPerKg: 2, fatPct: 25 };
    expect(profileInput.safeParse(ok).success).toBe(true);
    expect(profileInput.safeParse({ ...ok, weightKg: 20 }).success).toBe(false);
    expect(profileInput.safeParse({ ...ok, fatPct: 60 }).success).toBe(false);
  });

  it("vérifie le format des jours", () => {
    expect(dayKeySchema.safeParse("2026-12-16").success).toBe(true);
    expect(!dayKeySchema.safeParse("16/12").success).toBe(true);
  });
});
