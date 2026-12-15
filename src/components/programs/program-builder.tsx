"use client";

import { ArrowDown, ArrowUp, Copy, Minus, Play, Plus, StickyNote, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ExercisePicker, type PickerExercise } from "@/components/exercise-picker";
import { NumInput } from "@/components/num-input";
import { Button, Card, cn, EmptyState, Field, Input, Textarea } from "@/components/ui";
import { deleteProgram, duplicateProgram, saveProgram } from "@/lib/actions/programs";
import { startWorkout } from "@/lib/actions/workouts";
import {
  activeMetrics,
  type ExerciseMetrics,
  fromDisplay,
  type MetricKey,
  metricName,
  muscleLabel,
  toDisplay,
  unitLabel,
} from "@/lib/units";
import type { ProgramItemInput } from "@/lib/validation";

type Item = ProgramItemInput & { key: string };

const TARGET: Record<MetricKey, keyof ProgramItemInput> = {
  reps: "targetReps",
  weight: "targetWeight",
  duration: "targetDuration",
  distance: "targetDistance",
  custom: "targetCustom",
};

export function ProgramBuilder({
  exercises,
  initial,
}: {
  exercises: (PickerExercise & { defaultRestSec: number })[];
  initial?: { id: string; name: string; description: string | null; items: ProgramItemInput[] };
}) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [items, setItems] = useState<Item[]>(
    () => initial?.items.map((i) => ({ ...i, key: crypto.randomUUID() })) ?? [],
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  // Exos créés à la volée depuis le sélecteur, en attendant le prochain rendu serveur
  const [created, setCreated] = useState<(PickerExercise & { defaultRestSec: number })[]>([]);
  const createdRef = useRef(new Map<string, PickerExercise & { defaultRestSec: number }>());
  const allExercises = [...exercises, ...created.filter((c) => !exercises.some((e) => e.id === c.id))];
  const byId = new Map(allExercises.map((e) => [e.id, e]));
  const lookup = (id: string) => byId.get(id) ?? createdRef.current.get(id);

  const update = (key: string, patch: Partial<Item>) => {
    setDirty(true);
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  };
  const move = (idx: number, dir: -1 | 1) => {
    setDirty(true);
    setItems((list) => {
      const next = [...list];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return list;
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });
  };

  function add(ids: string[]) {
    setDirty(true);
    setItems((list) => [
      ...list,
      ...ids.map((exerciseId) => ({
        key: crypto.randomUUID(),
        exerciseId,
        sets: lookup(exerciseId)?.metrics.distance ? 1 : 3,
        targetReps: lookup(exerciseId)?.metrics.reps ? 10 : null,
        targetWeight: null,
        targetDuration: null,
        targetDistance: null,
        targetCustom: null,
        restSec: null,
        notes: null,
      })),
    ]);
  }

  function payload() {
    return {
      name,
      description: description.trim() || null,
      items: items.map(({ key: _k, ...rest }) => rest),
    };
  }

  function save(thenStart = false) {
    setError(null);
    start(async () => {
      const res = await saveProgram(initial?.id ?? null, payload());
      if (!res.ok) return setError(res.error);
      setDirty(false);
      if (thenStart) {
        const w = await startWorkout(res.data.id);
        if (!w.ok) return setError(w.error);
        router.push(`/workout/${w.data.id}`);
        return;
      }
      if (!initial) router.replace(`/programs/${res.data.id}`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <Card className="p-5 space-y-4">
        <Field label="Nom du programme" htmlFor="pname">
          <Input
            id="pname"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setDirty(true);
            }}
            placeholder="Push, Jambes, Full body A…"
            maxLength={60}
          />
        </Field>
        <Field label="Description" htmlFor="pdesc">
          <Textarea
            id="pdesc"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setDirty(true);
            }}
            placeholder="Objectif, échauffement, consignes…"
            className="min-h-16"
            maxLength={500}
          />
        </Field>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          title="Aucun exo"
          action={
            <Button onClick={() => setPickerOpen(true)}>
              <Plus className="h-4 w-4" /> Ajouter des exos
            </Button>
          }
        >
          {exercises.length === 0
            ? "Ta bibliothèque est vide : crée tes exos directement depuis « Ajouter des exos »."
            : "Ajoute les exercices de la séance dans l'ordre où tu les fais."}
        </EmptyState>
      ) : (
        <ol className="space-y-3">
          {items.map((item, idx) => {
            const ex = byId.get(item.exerciseId);
            if (!ex) return null;
            return (
              <ProgramItemCard
                key={item.key}
                index={idx}
                count={items.length}
                item={item}
                exercise={ex}
                onChange={(p) => update(item.key, p)}
                onMove={(d) => move(idx, d)}
                onRemove={() => {
                  setDirty(true);
                  setItems((l) => l.filter((i) => i.key !== item.key));
                }}
              />
            );
          })}
        </ol>
      )}

      {items.length > 0 && (
        <Button variant="outline" className="w-full border-dashed" size="lg" onClick={() => setPickerOpen(true)}>
          <Plus className="h-4 w-4" /> Ajouter des exos
        </Button>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="sticky bottom-20 md:bottom-4 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface/95 p-2 backdrop-blur-xl">
        <Button size="lg" disabled={pending || !name.trim()} onClick={() => save(false)} className="flex-1 sm:flex-none">
          {pending ? "…" : initial ? (dirty ? "Enregistrer" : "Enregistré ✓") : "Créer le programme"}
        </Button>
        {items.length > 0 && (
          <Button
            size="lg"
            variant="secondary"
            disabled={pending || !name.trim()}
            onClick={() => save(true)}
            className="flex-1 sm:flex-none"
          >
            <Play className="h-4 w-4" /> Démarrer
          </Button>
        )}
        {initial && (
          <div className="ml-auto flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              title="Dupliquer"
              aria-label="Dupliquer"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await duplicateProgram(initial.id);
                  if (res.ok) router.push(`/programs/${res.data.id}`);
                })
              }
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title="Supprimer"
              aria-label="Supprimer le programme"
              disabled={pending}
              onClick={() => {
                if (!confirm("Supprimer ce programme ? Les séances déjà faites restent dans l'historique.")) return;
                start(async () => {
                  await deleteProgram(initial.id);
                  router.push("/programs");
                  router.refresh();
                });
              }}
            >
              <Trash2 className="h-4 w-4 text-danger" />
            </Button>
          </div>
        )}
      </div>

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        exercises={allExercises}
        onPick={add}
        onCreated={(ex) => {
          createdRef.current.set(ex.id, ex);
          setCreated((l) => [...l, ex]);
        }}
      />
    </div>
  );
}

function ProgramItemCard({
  index,
  count,
  item,
  exercise,
  onChange,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  item: Item;
  exercise: PickerExercise & { defaultRestSec: number };
  onChange: (p: Partial<Item>) => void;
  onMove: (d: -1 | 1) => void;
  onRemove: () => void;
}) {
  const [showNotes, setShowNotes] = useState(Boolean(item.notes));
  const m: ExerciseMetrics = exercise.metrics;
  const keys = activeMetrics(m);

  return (
    <li>
      <Card className="p-4">
        <div className="flex items-start gap-3">
          <span className="font-display text-3xl font-extrabold leading-none text-faint tabular w-7">{index + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold truncate">{exercise.name}</p>
            <p className="text-xs text-faint">{muscleLabel(exercise.muscle)}</p>
          </div>
          <div className="flex shrink-0 items-center">
            <IconBtn label="Monter" disabled={index === 0} onClick={() => onMove(-1)}>
              <ArrowUp className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Descendre" disabled={index === count - 1} onClick={() => onMove(1)}>
              <ArrowDown className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Notes" onClick={() => setShowNotes((s) => !s)} active={showNotes}>
              <StickyNote className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Retirer" onClick={onRemove}>
              <Trash2 className="h-4 w-4" />
            </IconBtn>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-muted">Séries</p>
            <div className="flex items-center rounded-lg border border-line bg-surface-2">
              <button
                type="button"
                aria-label="Moins de séries"
                onClick={() => onChange({ sets: Math.max(1, item.sets - 1) })}
                className="grid h-10 w-9 place-items-center text-muted hover:text-fg"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-7 text-center font-display text-xl font-bold tabular">{item.sets}</span>
              <button
                type="button"
                aria-label="Plus de séries"
                onClick={() => onChange({ sets: Math.min(20, item.sets + 1) })}
                className="grid h-10 w-9 place-items-center text-muted hover:text-fg"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
          <span className="pb-2 text-faint">×</span>
          {keys.map((k) => (
            <div key={k} className="w-20">
              <p className="mb-1 truncate text-[10px] font-medium uppercase tracking-wider text-muted">
                {metricName(m, k)} <span className="normal-case text-faint">{k !== "reps" && k !== "custom" ? unitLabel(m, k) : ""}</span>
              </p>
              <NumInput
                ariaLabel={`Objectif ${metricName(m, k)}`}
                value={toDisplay(m, k, item[TARGET[k]] as number | null)}
                onChange={(v) => onChange({ [TARGET[k]]: fromDisplay(m, k, v) })}
                integer={k === "reps" || (k === "duration" && m.duration === "s")}
                clock={k === "duration" ? (m.duration ?? "s") : false}
                placeholder="–"
              />
            </div>
          ))}
          <div className="w-24">
            <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-muted">Repos (s)</p>
            <NumInput
              ariaLabel="Repos en secondes"
              value={item.restSec}
              onChange={(v) => onChange({ restSec: v === null ? null : Math.round(v) })}
              integer
              clock="s"
              placeholder={String(exercise.defaultRestSec)}
            />
          </div>
        </div>

        {showNotes && (
          <Input
            className="mt-3 h-10 text-sm"
            value={item.notes ?? ""}
            onChange={(e) => onChange({ notes: e.target.value || null })}
            placeholder="Tempo 3-1-1, dernière série en dégressif…"
            maxLength={300}
          />
        )}
      </Card>
    </li>
  );
}

function IconBtn({
  label,
  children,
  onClick,
  disabled,
  active,
}: {
  label: string;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid h-8 w-8 place-items-center rounded-lg transition-colors disabled:opacity-25",
        active ? "text-accent" : "text-faint hover:bg-surface-2 hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}
