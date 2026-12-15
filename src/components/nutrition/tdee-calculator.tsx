"use client";

import { Info, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { NumInput } from "@/components/num-input";
import { Segmented } from "@/components/segmented";
import { Button, Card, cn, Field } from "@/components/ui";
import { saveProfile } from "@/lib/actions/nutrition";
import { ACTIVITY_LEVELS, computeTdee, fmt, GOALS } from "@/lib/nutrition";
import type { ProfileInput } from "@/lib/validation";
import { MACROS } from "./macro-ui";

type Draft = Omit<ProfileInput, "birthYear" | "heightCm" | "weightKg"> & {
  birthYear: number | null;
  heightCm: number | null;
  weightKg: number | null;
};

export function TdeeCalculator({ initial, currentYear, saved }: { initial: ProfileInput; currentYear: number; saved: boolean }) {
  const router = useRouter();
  const [d, setD] = useState<Draft>(initial);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDone(false);
    setD((x) => ({ ...x, [k]: v }));
  };

  const complete = d.birthYear !== null && d.heightCm !== null && d.weightKg !== null;
  const age = d.birthYear ? currentYear - d.birthYear : 0;
  const r = complete
    ? computeTdee({ ...d, age, heightCm: d.heightCm!, weightKg: d.weightKg! })
    : null;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <div className="space-y-5">
        <Card className="space-y-4 p-5">
          <h2 className="font-display text-2xl font-bold uppercase leading-none">Toi</h2>
          <Segmented
            value={d.sex}
            onChange={(v) => set("sex", v)}
            options={[
              { value: "male", label: "Homme" },
              { value: "female", label: "Femme" },
            ]}
            ariaLabel="Sexe"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Année de naissance" hint={age > 0 ? `${age} ans` : undefined}>
              <NumInput integer value={d.birthYear} onChange={(v) => set("birthYear", v)} ariaLabel="Année de naissance" placeholder="2000" />
            </Field>
            <Field label="Taille (cm)">
              <NumInput value={d.heightCm} onChange={(v) => set("heightCm", v)} ariaLabel="Taille en cm" placeholder="178" />
            </Field>
            <Field label="Poids (kg)">
              <NumInput value={d.weightKg} onChange={(v) => set("weightKg", v)} ariaLabel="Poids en kg" placeholder="75" />
            </Field>
            <Field label="% de gras" hint="optionnel">
              <NumInput value={d.bodyFat} onChange={(v) => set("bodyFat", v)} ariaLabel="Pourcentage de masse grasse" placeholder="—" />
            </Field>
          </div>
        </Card>

        <Card className="space-y-3 p-5">
          <h2 className="font-display text-2xl font-bold uppercase leading-none">Activité</h2>
          <div role="radiogroup" aria-label="Niveau d'activité" className="grid gap-2 sm:grid-cols-2">
            {ACTIVITY_LEVELS.map((a) => (
              <button
                key={a.value}
                type="button"
                role="radio"
                aria-checked={d.activity === a.value}
                onClick={() => set("activity", a.value)}
                className={cn(
                  "rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                  d.activity === a.value ? "border-accent/60 bg-accent/10" : "border-line hover:bg-surface-2",
                )}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">{a.label}</span>
                  <span className="text-xs text-faint tabular">×{a.value}</span>
                </span>
                <span className="block text-xs text-muted">{a.hint}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card className="space-y-3 p-5">
          <h2 className="font-display text-2xl font-bold uppercase leading-none">Objectif</h2>
          <div role="radiogroup" aria-label="Objectif" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {GOALS.map((g) => (
              <button
                key={g.value}
                type="button"
                role="radio"
                aria-checked={d.weeklyChange === g.value}
                onClick={() => set("weeklyChange", g.value)}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-left transition-colors",
                  d.weeklyChange === g.value ? "border-accent/60 bg-accent/10" : "border-line hover:bg-surface-2",
                )}
              >
                <span className="block font-medium">{g.label}</span>
                <span className="block text-xs text-muted tabular">{g.hint}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card className="space-y-5 p-5">
          <h2 className="font-display text-2xl font-bold uppercase leading-none">Répartition</h2>
          <Slider
            label="Protéines"
            value={d.proteinPerKg}
            min={1.2}
            max={3}
            step={0.1}
            display={`${fmt(d.proteinPerKg, 1)} g / kg`}
            hint="1,6 à 2,2 g/kg pour garder ou prendre du muscle"
            onChange={(v) => set("proteinPerKg", v)}
          />
          <Slider
            label="Lipides"
            value={d.fatPct}
            min={20}
            max={40}
            step={1}
            display={`${d.fatPct} % des calories`}
            hint="Les glucides complètent le reste"
            onChange={(v) => set("fatPct", v)}
          />
        </Card>
      </div>

      <Card className="space-y-5 p-5 lg:sticky lg:top-20">
        {r ? (
          <>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Objectif du jour</p>
              <p className="font-display text-6xl font-extrabold leading-none text-accent tabular">
                {fmt(r.targetKcal)}
                <span className="ml-1 text-xl font-semibold text-muted">kcal</span>
              </p>
              {r.clamped && <p className="mt-2 text-xs text-warn">Plafonné à ton métabolisme de base : vise un rythme plus doux.</p>}
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-surface-2 p-3">
                <dt className="text-xs text-muted">Métabolisme de base</dt>
                <dd className="font-display text-2xl font-bold tabular">{fmt(r.bmr)}</dd>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <dt className="text-xs text-muted">Maintien (TDEE)</dt>
                <dd className="font-display text-2xl font-bold tabular">{fmt(r.tdee)}</dd>
              </div>
            </dl>

            <div>
              {/* barre empilée : part des calories par macro, 2 px d'écart entre segments */}
              <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Répartition des calories par macro">
                {MACROS.map((m) => {
                  const kcal = r[m.key] * (m.key === "fat" ? 9 : 4);
                  return <div key={m.key} style={{ flexGrow: kcal, background: m.color }} />;
                })}
              </div>
              <ul className="mt-3 space-y-2">
                {MACROS.map((m) => {
                  const kcal = r[m.key] * (m.key === "fat" ? 9 : 4);
                  return (
                    <li key={m.key} className="flex items-center gap-2 text-sm">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} aria-hidden />
                      <span className="flex-1 text-muted">{m.label}</span>
                      <span className="font-semibold tabular">{fmt(r[m.key])} g</span>
                      <span className="w-12 text-right text-xs text-faint tabular">{fmt((kcal / r.targetKcal) * 100)} %</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <p className="flex gap-2 text-xs text-faint">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {r.formula === "katch" ? "Formule Katch-McArdle (avec ton % de gras)" : "Formule Mifflin-St Jeor"}
                {r.adjustment !== 0 && <>, {r.adjustment > 0 ? "+" : "−"}{fmt(Math.abs(r.adjustment))} kcal/jour pour ton objectif</>}. C&apos;est une estimation : ajuste après 2–3 semaines selon ta pesée.
              </span>
            </p>

            {error && <p className="text-sm text-danger">{error}</p>}
            <Button
              size="lg"
              className="w-full"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await saveProfile(d);
                  if (!res.ok) return setError(res.error);
                  setError(null);
                  setDone(true);
                  router.refresh();
                })
              }
            >
              <Save className="h-4 w-4" />
              {done ? "Objectifs enregistrés ✓" : saved ? "Mettre à jour mes objectifs" : "Enregistrer mes objectifs"}
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted">Renseigne ton année de naissance, ta taille et ton poids.</p>
        )}
      </Card>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  hint?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-semibold tabular">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-[var(--color-accent)]"
      />
      {hint && <span className="text-xs text-faint">{hint}</span>}
    </label>
  );
}
