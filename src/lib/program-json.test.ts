import { describe, expect, it } from "vitest";
import { aiPrompt, fallbackMetrics, parseProgramsJson, programsToJson, targetsToBase } from "./program-json";
import type { ExerciseMetrics } from "./units";

const push = {
  name: "Push",
  exercises: [
    {
      name: "Développé couché",
      muscle: "Pectoraux",
      measures: { reps: true, weight: "kg" },
      sets: 4,
      target: { reps: 8, weight: "62,5" },
      rest: "2:30",
    },
    { name: "Gainage", muscle: "abdos", target: { duration: "1:15" } },
  ],
};

function ok(text: string) {
  const r = parseProgramsJson(text);
  if (!r.ok) throw new Error(r.error);
  return r.programs;
}

describe("import JSON des programmes", () => {
  it("accepte un programme seul, un tableau ou { programs: [...] }", () => {
    expect(ok(JSON.stringify(push))).toHaveLength(1);
    expect(ok(JSON.stringify([push, push]))).toHaveLength(2);
    expect(ok(JSON.stringify({ version: 1, programs: [push] }))).toHaveLength(1);
  });

  it("retire les balises ```json ajoutées par les IA", () => {
    expect(ok("```json\n" + JSON.stringify(push) + "\n```")[0].name).toBe("Push");
  });

  it("normalise les valeurs : virgules, m:ss, muscles par libellé, séries par défaut", () => {
    const [bench, plank] = ok(JSON.stringify(push))[0].items;
    expect(bench.muscle).toBe("pectoraux");
    expect(bench.target.weight).toBe(62.5);
    expect(bench.restSec).toBe(150);
    expect(bench.metrics).toEqual({ reps: true, weight: "kg", duration: null, distance: null, custom: null });
    expect(plank.sets).toBe(3);
    expect(plank.metrics).toBeNull();
    expect(plank.target.duration).toEqual({ clock: 75 });
  });

  it("explique les erreurs avec leur emplacement", () => {
    const empty = parseProgramsJson("");
    expect(empty.ok).toBe(false);
    const bad = parseProgramsJson("{ pas du json");
    expect(!bad.ok && bad.error).toMatch(/^JSON illisible/);
    const noEx = parseProgramsJson(JSON.stringify({ programs: [{ name: "Vide", exercises: [] }] }));
    expect(!noEx.ok && noEx.error).toMatch(/programs › #1 › exercises/);
    const neg = parseProgramsJson(JSON.stringify({ name: "X", exercises: [{ name: "A", target: { reps: -3 } }] }));
    expect(neg.ok).toBe(false);
  });

  it("devine les mesures quand le JSON n'en donne pas", () => {
    const items = ok(
      JSON.stringify({
        name: "Mix",
        exercises: [
          { name: "Course", target: { distance: 5, duration: 25 } },
          { name: "Planche", target: { duration: 45 } },
          { name: "Pompes", target: { reps: 20 } },
          { name: "Inconnu" },
        ],
      }),
    )[0].items;
    expect(items.map((i) => fallbackMetrics(i))).toEqual([
      { reps: false, weight: null, duration: "min", distance: "km", custom: null },
      { reps: false, weight: null, duration: "s", distance: null, custom: null },
      { reps: true, weight: null, duration: null, distance: null, custom: null },
      { reps: true, weight: "kg", duration: null, distance: null, custom: null },
    ]);
  });

  it("convertit les objectifs vers les unités de base", () => {
    const [item] = ok(JSON.stringify({ name: "Cardio", exercises: [{ name: "Rameur", target: { duration: 10, distance: 2 } }] }))[0].items;
    const source: ExerciseMetrics = { reps: false, weight: null, duration: "min", distance: "km", custom: null };
    expect(targetsToBase(item, source)).toMatchObject({ targetDuration: 600, targetDistance: 2000, targetReps: null });
    const [plank] = ok(JSON.stringify(push))[0].items.slice(1);
    expect(targetsToBase(plank, fallbackMetrics(plank)).targetDuration).toBe(75);
  });
});

describe("export JSON", () => {
  it("ré-importe ce qu'il exporte sans perte", () => {
    const metrics: ExerciseMetrics = { reps: true, weight: "lb", duration: null, distance: null, custom: null };
    const json = programsToJson([
      {
        name: "Haut",
        description: "Test",
        items: [
          {
            sets: 5,
            targetReps: 5,
            targetWeight: 102.0582, // 225 lb
            targetDuration: null,
            targetDistance: null,
            targetCustom: null,
            restSec: null,
            notes: "lourd",
            exercise: { name: "Squat", muscle: "jambes", metrics, defaultRestSec: 180 },
          },
        ],
      },
    ]);
    const [p] = ok(json);
    expect(p).toMatchObject({ name: "Haut", description: "Test" });
    expect(p.items[0]).toMatchObject({ name: "Squat", muscle: "jambes", sets: 5, restSec: 180, notes: "lourd", metrics });
    expect(p.items[0].target.weight).toBe(225);
    expect(targetsToBase(p.items[0], metrics).targetWeight).toBeCloseTo(102.0582, 3);
  });

  it("le prompt IA contient un exemple valide et les exos existants", () => {
    const prompt = aiPrompt(["Squat", "Tractions"]);
    expect(prompt).toContain("Squat, Tractions");
    const example = prompt.slice(prompt.indexOf("EXEMPLE :") + "EXEMPLE :".length);
    expect(ok(example)[0].items).toHaveLength(3);
  });
});
