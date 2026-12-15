"use client";

import { Activity, Clock, Hash, Plus, Ruler, Weight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Segmented } from "@/components/segmented";
import { Button, Card, cn, Field, Input, Label, Textarea } from "@/components/ui";
import { createExercise, deleteExercise, updateExercise } from "@/lib/actions/exercises";
import {
  activeMetrics,
  type ExerciseMetrics,
  metricName,
  MUSCLES,
  PRESETS,
  unitLabel,
} from "@/lib/units";

type Initial = {
  id?: string;
  name: string;
  muscle: string;
  metrics: ExerciseMetrics;
  defaultRestSec: number;
  notes: string | null;
};

const DEFAULT: Initial = {
  name: "",
  muscle: "pectoraux",
  metrics: PRESETS[0].metrics,
  defaultRestSec: 90,
  notes: null,
};

const REST_CHOICES = [0, 30, 45, 60, 90, 120, 150, 180, 240];

export function ExerciseForm({ initial = DEFAULT }: { initial?: Initial }) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [muscle, setMuscle] = useState(initial.muscle);
  const [metrics, setMetrics] = useState<ExerciseMetrics>(initial.metrics);
  const [rest, setRest] = useState(initial.defaultRestSec);
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [customDraft, setCustomDraft] = useState(initial.metrics.custom ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const editing = Boolean(initial.id);

  const presetId = PRESETS.find((p) => JSON.stringify(p.metrics) === JSON.stringify(metrics))?.id ?? "custom";
  const set = (patch: Partial<ExerciseMetrics>) => setMetrics((m) => ({ ...m, ...patch }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = { name, muscle, metrics, defaultRestSec: rest, notes: notes.trim() || null };
    start(async () => {
      const res = editing ? await updateExercise(initial.id!, payload) : await createExercise(payload);
      if (!res.ok) return setError(res.error);
      router.push("/exercises");
      router.refresh();
    });
  }

  function remove() {
    if (!initial.id) return;
    if (!confirm("Supprimer cet exercice ? S'il a déjà été fait, il sera archivé pour garder ton historique.")) return;
    start(async () => {
      const res = await deleteExercise(initial.id!);
      if (!res.ok) return setError(res.error);
      router.push("/exercises");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Card className="p-5 space-y-5">
        <Field label="Nom" htmlFor="name">
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Développé couché, Gainage, Course…"
            required
            maxLength={60}
            autoFocus={!editing}
          />
        </Field>
        <div>
          <Label>Groupe musculaire</Label>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMuscle(m.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm transition-colors",
                  muscle === m.id
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-line text-muted hover:text-fg",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-display text-2xl font-bold uppercase">Ce que tu mesures</h2>
        <p className="text-sm text-muted">Pars d&apos;un modèle puis ajuste les unités comme tu veux.</p>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setMetrics(p.metrics);
                setCustomDraft("");
              }}
              className={cn(
                "rounded-xl border p-3 text-left transition-colors",
                presetId === p.id ? "border-accent bg-accent/10" : "border-line bg-surface-2 hover:border-faint",
              )}
            >
              <p className={cn("font-semibold text-sm", presetId === p.id && "text-accent")}>{p.label}</p>
              <p className="text-xs text-muted">{p.hint}</p>
            </button>
          ))}
        </div>

        <div className="mt-5 divide-y divide-line rounded-xl border border-line">
          <MetricRow icon={<Hash className="h-4 w-4" />} title="Répétitions" desc="Nombre de reps par série">
            <Segmented
              size="sm"
              ariaLabel="Répétitions"
              value={metrics.reps ? "on" : "off"}
              options={[
                { value: "off", label: "Non" },
                { value: "on", label: "Oui" },
              ]}
              onChange={(v) => set({ reps: v === "on" })}
            />
          </MetricRow>
          <MetricRow icon={<Weight className="h-4 w-4" />} title="Charge" desc="Poids soulevé">
            <Segmented
              size="sm"
              ariaLabel="Charge"
              value={metrics.weight ?? "off"}
              options={[
                { value: "off", label: "Non" },
                { value: "kg", label: "kg" },
                { value: "lb", label: "lb" },
              ]}
              onChange={(v) => set({ weight: v === "off" ? null : v })}
            />
          </MetricRow>
          <MetricRow icon={<Clock className="h-4 w-4" />} title="Durée" desc="Temps d'effort par série">
            <Segmented
              size="sm"
              ariaLabel="Durée"
              value={metrics.duration ?? "off"}
              options={[
                { value: "off", label: "Non" },
                { value: "s", label: "sec" },
                { value: "min", label: "min" },
              ]}
              onChange={(v) => set({ duration: v === "off" ? null : v })}
            />
          </MetricRow>
          <MetricRow icon={<Ruler className="h-4 w-4" />} title="Distance" desc="Course, rameur, vélo…">
            <Segmented
              size="sm"
              ariaLabel="Distance"
              value={metrics.distance ?? "off"}
              options={[
                { value: "off", label: "Non" },
                { value: "m", label: "m" },
                { value: "km", label: "km" },
              ]}
              onChange={(v) => set({ distance: v === "off" ? null : v })}
            />
          </MetricRow>
          <MetricRow
            icon={<Activity className="h-4 w-4" />}
            title="Mesure perso"
            desc="Calories, étages, tours, niveau…"
          >
            <div className="flex items-center gap-2">
              {metrics.custom !== null && (
                <Input
                  aria-label="Unité de la mesure perso"
                  value={customDraft}
                  maxLength={20}
                  onChange={(e) => {
                    setCustomDraft(e.target.value);
                    set({ custom: e.target.value.trim() || "unité" });
                  }}
                  placeholder="cal"
                  className="h-8 w-24 text-sm"
                />
              )}
              <Segmented
                size="sm"
                ariaLabel="Mesure perso"
                value={metrics.custom !== null ? "on" : "off"}
                options={[
                  { value: "off", label: "Non" },
                  { value: "on", label: "Oui" },
                ]}
                onChange={(v) => {
                  if (v === "off") set({ custom: null });
                  else set({ custom: customDraft.trim() || "unité" });
                }}
              />
            </div>
          </MetricRow>
        </div>

        <SetPreview metrics={metrics} />
      </Card>

      <Card className="p-5 space-y-5">
        <div>
          <Label>Repos par défaut entre les séries</Label>
          <div className="flex flex-wrap gap-1.5">
            {REST_CHOICES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setRest(s)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-sm tabular transition-colors",
                  rest === s ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-fg",
                )}
              >
                {s === 0 ? "Aucun" : s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`}
              </button>
            ))}
          </div>
        </div>
        <Field label="Notes" htmlFor="notes">
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Réglage machine, consignes de placement…"
            maxLength={500}
          />
        </Field>
      </Card>

      {error && (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" size="lg" disabled={pending} className="flex-1 sm:flex-none sm:min-w-48">
          {editing ? "Enregistrer" : (
            <>
              <Plus className="h-4 w-4" /> Créer l&apos;exercice
            </>
          )}
        </Button>
        {editing && (
          <Button type="button" variant="danger" size="lg" onClick={remove} disabled={pending}>
            Supprimer
          </Button>
        )}
      </div>
    </form>
  );
}

function MetricRow({
  icon,
  title,
  desc,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="flex items-center gap-3 min-w-0">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted">{icon}</span>
        <div className="min-w-0">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-faint">{desc}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function SetPreview({ metrics }: { metrics: ExerciseMetrics }) {
  const keys = activeMetrics(metrics);
  return (
    <div className="mt-5 rounded-xl border border-dashed border-line p-4">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted mb-2">Une série ressemblera à</p>
      {keys.length === 0 ? (
        <p className="text-sm text-danger">Choisis au moins une mesure.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {keys.map((k) => (
            <div key={k} className="rounded-lg bg-surface-2 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-faint">{metricName(metrics, k)}</p>
              <p className="font-display text-xl font-bold">
                {EXAMPLES[k](metrics)} <span className="text-sm text-muted">{unitLabel(metrics, k)}</span>
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const EXAMPLES: Record<string, (m: ExerciseMetrics) => string> = {
  reps: () => "10",
  weight: (m) => (m.weight === "lb" ? "135" : "60"),
  duration: (m) => (m.duration === "min" ? "25" : "45"),
  distance: (m) => (m.distance === "km" ? "5" : "500"),
  custom: () => "12",
};
