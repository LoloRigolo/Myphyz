import { describe, expect, it } from "vitest";
import { bestScore, formatPrimary, formatVolume, primaryOf, scoreSet, volumeOf } from "./metrics";
import type { ExerciseMetrics, SetValues } from "./units";

const set = (v: Partial<SetValues>): SetValues => ({ reps: null, weight: null, duration: null, distance: null, custom: null, ...v });
const m = (v: Partial<ExerciseMetrics>): ExerciseMetrics => ({ reps: false, weight: null, duration: null, distance: null, custom: null, ...v });
const NNBSP = " ";

describe("mesure de progression", () => {
  it("choisit la bonne mesure selon l'exo", () => {
    expect(primaryOf(m({ reps: true, weight: "kg" }))).toBe("e1rm");
    expect(primaryOf(m({ weight: "kg" }))).toBe("weight");
    expect(primaryOf(m({ duration: "min", distance: "km" }))).toBe("distance");
    expect(primaryOf(m({ reps: true }))).toBe("reps");
    expect(primaryOf(m({ duration: "s" }))).toBe("duration");
    expect(primaryOf(m({ custom: "cal" }))).toBe("custom");
  });

  it("note une série et garde la meilleure", () => {
    expect(scoreSet("e1rm", set({ weight: 100, reps: 1 }))).toBe(100);
    expect(scoreSet("e1rm", set({ weight: 100 }))).toBeNull();
    const sets = [set({ weight: 100, reps: 5 }), set({ weight: 90, reps: 10 }), set({})];
    expect(bestScore("e1rm", sets)).toBeCloseTo(120, 5);
    expect(bestScore("reps", [set({}), set({})])).toBeNull();
  });

  it("formate la valeur de progression", () => {
    expect(formatPrimary(m({ reps: true, weight: "kg" }), "e1rm", 120)).toBe("120 kg");
    expect(formatPrimary(m({ reps: true }), "reps", 12.4)).toBe("12 reps");
    expect(formatPrimary(m({ duration: "s" }), "duration", 75)).toBe("1:15");
    expect(formatPrimary(m({}), "custom", null)).toBe("–");
  });
});

describe("volume", () => {
  it("additionne charge × reps des séries complètes", () => {
    expect(volumeOf([set({ weight: 80, reps: 10 }), set({ weight: 80 }), set({ reps: 12 }), set({ weight: 60, reps: 5 })])).toBe(1100);
  });

  it("passe en tonnes à partir de 10 t", () => {
    expect(formatVolume(1800)).toEqual({ value: `1${NNBSP}800`, unit: "kg" });
    expect(formatVolume(12_400)).toEqual({ value: "12,4", unit: "t" });
  });
});
