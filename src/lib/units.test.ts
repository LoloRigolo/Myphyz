import { describe, expect, it } from "vitest";
import {
  activeMetrics,
  estimate1RM,
  type ExerciseMetrics,
  formatMetric,
  formatSeconds,
  formatSet,
  fromDisplay,
  hasAnyMetric,
  isSetEmpty,
  muscleLabel,
  PRESETS,
  type SetValues,
  toDisplay,
} from "./units";

const strength: ExerciseMetrics = { reps: true, weight: "kg", duration: null, distance: null, custom: null };
const strengthLb: ExerciseMetrics = { ...strength, weight: "lb" };
const cardio: ExerciseMetrics = { reps: false, weight: null, duration: "min", distance: "km", custom: null };
const custom: ExerciseMetrics = { reps: false, weight: null, duration: null, distance: null, custom: "cal" };
const set = (v: Partial<SetValues>): SetValues => ({ reps: null, weight: null, duration: null, distance: null, custom: null, ...v });
const NNBSP = " "; // séparateur de milliers fr-FR

describe("conversions d'unités", () => {
  it("stocke en kg / s / m et affiche dans l'unité de l'exo", () => {
    expect(toDisplay(strengthLb, "weight", 100)).toBe(220.46);
    expect(toDisplay(cardio, "duration", 90)).toBe(1.5);
    expect(toDisplay(cardio, "distance", 5200)).toBe(5.2);
    expect(toDisplay(strength, "weight", 80)).toBe(80);
    expect(toDisplay(strength, "weight", null)).toBeNull();
  });

  it("convertit la saisie vers les unités de base", () => {
    expect(fromDisplay(strengthLb, "weight", 220.46)).toBeCloseTo(100, 2);
    expect(fromDisplay(cardio, "duration", 1.5)).toBe(90);
    expect(fromDisplay(cardio, "distance", 5.2)).toBe(5200);
    expect(fromDisplay(strength, "reps", 9.6)).toBe(10);
    expect(fromDisplay(strength, "weight", Number.NaN)).toBeNull();
  });

  it("fait l'aller-retour sans dérive pour des charges courantes en lb", () => {
    for (const lb of [45, 135, 225]) {
      expect(toDisplay(strengthLb, "weight", fromDisplay(strengthLb, "weight", lb))).toBe(lb);
    }
  });
});

describe("métriques actives", () => {
  it("liste les mesures dans l'ordre d'affichage", () => {
    expect(activeMetrics(strength)).toEqual(["weight", "reps"]);
    expect(activeMetrics(cardio)).toEqual(["duration", "distance"]);
    expect(activeMetrics(custom)).toEqual(["custom"]);
  });

  it("refuse un exo sans aucune mesure", () => {
    expect(hasAnyMetric({ reps: false, weight: null, duration: null, distance: null, custom: null })).toBe(false);
    for (const p of PRESETS) expect(hasAnyMetric(p.metrics)).toBe(true);
  });
});

describe("formatage", () => {
  it("formate les durées", () => {
    expect(formatSeconds(45)).toBe("45 s");
    expect(formatSeconds(90)).toBe("1:30");
    expect(formatSeconds(3900)).toBe("1 h 05");
  });

  it("formate une valeur avec son unité", () => {
    expect(formatMetric(strength, "weight", 82.5)).toBe("82,5 kg");
    expect(formatMetric(cardio, "distance", 5200)).toBe("5,2 km");
    expect(formatMetric(strength, "reps", 1200)).toBe(`1${NNBSP}200`);
    expect(formatMetric(strength, "weight", null)).toBe("–");
  });

  it("résume une série", () => {
    expect(formatSet(strength, set({ reps: 10, weight: 80 }))).toBe("10 × 80 kg");
    expect(formatSet(strength, set({ reps: 12 }))).toBe("12 reps");
    expect(formatSet(cardio, set({ duration: 1500, distance: 5000 }))).toBe("25:00 · 5 km");
    expect(formatSet(custom, set({ custom: 12 }))).toBe("12 cal");
    expect(formatSet(strength, set({}))).toBe("–");
  });

  it("détecte une série vide", () => {
    expect(isSetEmpty(set({}))).toBe(true);
    expect(isSetEmpty(set({ reps: 0 }))).toBe(false);
  });

  it("traduit l'identifiant de muscle", () => {
    expect(muscleLabel("epaules")).toBe("Épaules");
    expect(muscleLabel("inconnu")).toBe("inconnu");
  });
});

describe("1RM estimé (Epley)", () => {
  it("vaut la charge à 1 rep et augmente avec les reps", () => {
    expect(estimate1RM(100, 1)).toBe(100);
    expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 2);
    expect(estimate1RM(100, 0)).toBe(0);
  });
});
