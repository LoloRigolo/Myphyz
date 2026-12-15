"use client";

import { ArrowDown, ArrowUp, Check, Plus, StickyNote, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ExercisePicker, type PickerExercise } from "@/components/exercise-picker";
import { NumInput } from "@/components/num-input";
import { Button, Card, cn, Input } from "@/components/ui";
import { FinishSheet } from "@/components/workout/finish-sheet";
import { type Rest, RestTimer } from "@/components/workout/rest-timer";
import {
  addSet,
  addWorkoutExercises,
  removeSet,
  removeWorkoutExercise,
  reorderWorkoutExercises,
  updateSet,
  updateWorkoutExerciseNotes,
  type WorkoutSetRow,
} from "@/lib/actions/workouts";
import type { PrevSet } from "@/lib/queries";
import {
  activeMetrics,
  type ExerciseMetrics,
  formatSet,
  fromDisplay,
  type MetricKey,
  metricName,
  muscleLabel,
  type SetValues,
  toDisplay,
  unitLabel,
} from "@/lib/units";

export type LibraryExercise = PickerExercise & { defaultRestSec: number; archived?: boolean };

export type RunnerItem = {
  id: string;
  exerciseId: string;
  restSec: number | null;
  notes: string | null;
  sets: WorkoutSetRow[];
};

export type RunnerWorkout = {
  id: string;
  name: string;
  startedAt: number;
  endedAt: number | null;
  notes: string | null;
  rating: number | null;
};

const TARGET: Record<MetricKey, keyof WorkoutSetRow> = {
  reps: "targetReps",
  weight: "targetWeight",
  duration: "targetDuration",
  distance: "targetDistance",
  custom: "targetCustom",
};

/** Appelé uniquement depuis des handlers d'événements. */
function msFromNow(sec: number) {
  return Date.now() + sec * 1000;
}

function values(s: WorkoutSetRow): SetValues {
  return { reps: s.reps, weight: s.weight, duration: s.duration, distance: s.distance, custom: s.custom };
}
function targets(s: WorkoutSetRow): SetValues {
  return {
    reps: s.targetReps,
    weight: s.targetWeight,
    duration: s.targetDuration,
    distance: s.targetDistance,
    custom: s.targetCustom,
  };
}

export function WorkoutRunner({
  workout,
  initialItems,
  initialPrev,
  library,
}: {
  workout: RunnerWorkout;
  initialItems: RunnerItem[];
  initialPrev: Record<string, PrevSet[]>;
  library: LibraryExercise[];
}) {
  const router = useRouter();
  const active = workout.endedAt === null;
  const [items, setItems] = useState(initialItems);
  const [prev, setPrev] = useState(initialPrev);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(0);
  // Exos créés à la volée depuis le sélecteur, en attendant le prochain rendu serveur
  const [created, setCreated] = useState<LibraryExercise[]>([]);
  const lib = new Map([...created, ...library].map((e) => [e.id, e]));

  /* ---------------- sauvegarde différée des séries ---------------- */
  const pending = useRef(new Map<string, SetValues & { done: boolean }>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const flush = useCallback(async (id: string) => {
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.delete(id);
    const payload = pending.current.get(id);
    if (!payload) return;
    pending.current.delete(id);
    setSaving((n) => n + 1);
    const res = await updateSet(id, payload);
    setSaving((n) => n - 1);
    if (!res.ok) setError(res.error);
  }, []);

  const flushAll = useCallback(async () => {
    await Promise.all([...pending.current.keys()].map(flush));
  }, [flush]);

  const queue = useCallback(
    (s: WorkoutSetRow, immediate = false) => {
      pending.current.set(s.id, { ...values(s), done: s.done });
      const t = timers.current.get(s.id);
      if (t) clearTimeout(t);
      if (immediate) void flush(s.id);
      else timers.current.set(s.id, setTimeout(() => void flush(s.id), 600));
    },
    [flush],
  );

  // le téléphone se verrouille / on change d'appli : on sauvegarde tout de suite
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && void flushAll();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flushAll);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flushAll);
    };
  }, [flushAll]);

  /* ---------------- chrono de repos (persisté si on recharge) ---------------- */
  const restKey = `myphyz:rest:${workout.id}`;
  const [rest, setRestState] = useState<Rest | null>(null);
  useEffect(() => {
    if (!active) return;
    try {
      const saved = JSON.parse(localStorage.getItem(restKey) ?? "null") as Rest | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restauration unique depuis localStorage
      if (saved && saved.endAt > Date.now()) setRestState(saved);
    } catch {}
  }, [active, restKey]);
  const setRest = useCallback(
    (r: Rest | null) => {
      setRestState(r);
      if (r) localStorage.setItem(restKey, JSON.stringify(r));
      else localStorage.removeItem(restKey);
    },
    [restKey],
  );

  /* ---------------- écran toujours allumé pendant la séance ---------------- */
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request("screen");
      } catch {}
    };
    void acquire();
    const onVis = () => document.visibilityState === "visible" && void acquire();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release();
    };
  }, [active]);

  /* ---------------- mutations ---------------- */
  const patchSet = (itemId: string, setId: string, patch: Partial<WorkoutSetRow>, immediate = false) => {
    const current = items.find((it) => it.id === itemId)?.sets.find((s) => s.id === setId);
    if (!current) return;
    // on part de la dernière version en attente pour ne pas perdre une saisie non encore rendue
    const queued = pending.current.get(setId);
    queue({ ...current, ...(queued ?? {}), ...patch }, immediate);
    setItems((list) =>
      list.map((it) =>
        it.id !== itemId ? it : { ...it, sets: it.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) },
      ),
    );
  };

  function toggleDone(item: RunnerItem, set: WorkoutSetRow, idx: number) {
    const ex = lib.get(item.exerciseId);
    if (!ex) return;
    if (set.done) return patchSet(item.id, set.id, { done: false }, true);
    // ✓ = « fait comme prévu » : chaque champ laissé vide reprend l'objectif
    const v = values(set);
    const t = targets(set);
    const fill: SetValues = {
      reps: v.reps ?? t.reps,
      weight: v.weight ?? t.weight,
      duration: v.duration ?? t.duration,
      distance: v.distance ?? t.distance,
      custom: v.custom ?? t.custom,
    };
    patchSet(item.id, set.id, { ...fill, done: true }, true);
    const restSec = item.restSec ?? ex.defaultRestSec;
    const isLastSetOfWorkout =
      items.at(-1)?.id === item.id && item.sets.every((s, i) => i === idx || s.done);
    if (active && restSec > 0 && !isLastSetOfWorkout) {
      setRest({ endAt: msFromNow(restSec), total: restSec, label: ex.name });
    }
  }

  async function onAddSet(item: RunnerItem) {
    const res = await addSet(item.id);
    if (!res.ok) return setError(res.error);
    setItems((list) => list.map((it) => (it.id === item.id ? { ...it, sets: [...it.sets, res.data] } : it)));
  }

  async function onRemoveSet(item: RunnerItem, set: WorkoutSetRow, idx: number) {
    if (!confirm(`Supprimer la série ${idx + 1} ?`)) return;
    pending.current.delete(set.id);
    setItems((list) => list.map((it) => (it.id === item.id ? { ...it, sets: it.sets.filter((s) => s.id !== set.id) } : it)));
    const res = await removeSet(set.id);
    if (!res.ok) setError(res.error);
  }

  async function onRemoveItem(item: RunnerItem) {
    const ex = lib.get(item.exerciseId);
    if (!confirm(`Retirer ${ex?.name ?? "cet exo"} de la séance ?`)) return;
    item.sets.forEach((s) => pending.current.delete(s.id));
    setItems((list) => list.filter((it) => it.id !== item.id));
    const res = await removeWorkoutExercise(item.id);
    if (!res.ok) setError(res.error);
  }

  async function onMove(idx: number, dir: -1 | 1) {
    const j = idx + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[idx], next[j]] = [next[j], next[idx]];
    setItems(next);
    const res = await reorderWorkoutExercises(workout.id, next.map((i) => i.id));
    if (!res.ok) setError(res.error);
  }

  async function onAddExercises(ids: string[]) {
    const res = await addWorkoutExercises(workout.id, ids);
    if (!res.ok) return setError(res.error);
    setItems((list) => [
      ...list,
      ...res.data.items.map((we) => ({ id: we.id, exerciseId: we.exerciseId, restSec: we.restSec, notes: we.notes, sets: we.sets })),
    ]);
    setPrev((p) => ({ ...res.data.prev, ...p }));
  }

  const allSets = items.flatMap((i) => i.sets);
  const doneCount = allSets.filter((s) => s.done).length;

  return (
    <div className="pb-32">
      <WorkoutHeader
        workout={workout}
        active={active}
        doneCount={doneCount}
        totalCount={allSets.length}
        saving={saving > 0}
        onFinish={async () => {
          await flushAll();
          setFinishOpen(true);
        }}
      />

      {error && (
        <button
          onClick={() => setError(null)}
          className="mb-4 w-full rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-left text-sm text-danger"
        >
          {error} — toucher pour fermer
        </button>
      )}

      <div className="space-y-4">
        {items.map((item, idx) => {
          const ex = lib.get(item.exerciseId);
          if (!ex) return null;
          return (
            <ExerciseBlock
              key={item.id}
              item={item}
              ex={ex}
              prev={prev[item.exerciseId] ?? []}
              first={idx === 0}
              last={idx === items.length - 1}
              onMove={(d) => onMove(idx, d)}
              onRemove={() => onRemoveItem(item)}
              onNotes={(notes) => {
                setItems((l) => l.map((it) => (it.id === item.id ? { ...it, notes } : it)));
                void updateWorkoutExerciseNotes(item.id, notes);
              }}
              onPatch={(setId, patch) => patchSet(item.id, setId, patch)}
              onToggle={(set, i) => toggleDone(item, set, i)}
              onAddSet={() => onAddSet(item)}
              onRemoveSet={(set, i) => onRemoveSet(item, set, i)}
            />
          );
        })}
      </div>

      <Button variant="outline" size="lg" className="mt-4 w-full border-dashed" onClick={() => setPickerOpen(true)}>
        <Plus className="h-4 w-4" /> Ajouter un exo
      </Button>

      <Button size="lg" className="mt-3 w-full" onClick={async () => { await flushAll(); setFinishOpen(true); }}>
        <Check className="h-5 w-5" /> {active ? "Terminer la séance" : "Enregistrer les modifs"}
      </Button>

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        exercises={[...lib.values()].filter((e) => !e.archived)}
        onPick={onAddExercises}
        onCreated={(ex) => setCreated((l) => [...l, ex])}
      />

      <FinishSheet
        open={finishOpen}
        onClose={() => setFinishOpen(false)}
        workout={workout}
        items={items.map((i) => ({ sets: i.sets.map((s) => ({ ...values(s), done: s.done })) }))}
        onDone={(id) => {
          setRest(null);
          router.push(`/workout/${id}`);
          router.refresh();
        }}
        onDiscard={() => {
          setRest(null);
          router.push("/");
          router.refresh();
        }}
      />

      {active && <RestTimer rest={rest} onChange={setRest} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function WorkoutHeader({
  workout,
  active,
  doneCount,
  totalCount,
  saving,
  onFinish,
}: {
  workout: RunnerWorkout;
  active: boolean;
  doneCount: number;
  totalCount: number;
  saving: boolean;
  onFinish: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

  const elapsed = Math.max(0, Math.floor(((active ? now : workout.endedAt!) - workout.startedAt) / 1000));
  const h = Math.floor(elapsed / 3600);
  const m = Math.floor((elapsed % 3600) / 60);
  const s = elapsed % 60;
  const clock = h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  const pct = totalCount ? (doneCount / totalCount) * 100 : 0;

  return (
    <div className="sticky top-14 z-20 -mx-4 mb-5 border-b border-line/70 bg-bg/90 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-accent">
            {active ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> En cours
              </span>
            ) : (
              "Modification"
            )}
            <span className="ml-2 text-faint normal-case tracking-normal">{saving ? "enregistrement…" : "✓ enregistré"}</span>
          </p>
          <h1 className="truncate font-display text-3xl font-bold uppercase leading-none">{workout.name}</h1>
        </div>
        <div className="text-right">
          <p className="font-display text-3xl font-bold tabular leading-none">{clock}</p>
          <p className="text-xs text-muted tabular">
            {doneCount}/{totalCount} séries
          </p>
        </div>
        {active && (
          <Button size="md" onClick={onFinish}>
            Terminer
          </Button>
        )}
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-3">
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function ExerciseBlock({
  item,
  ex,
  prev,
  first,
  last,
  onMove,
  onRemove,
  onNotes,
  onPatch,
  onToggle,
  onAddSet,
  onRemoveSet,
}: {
  item: RunnerItem;
  ex: LibraryExercise;
  prev: PrevSet[];
  first: boolean;
  last: boolean;
  onMove: (d: -1 | 1) => void;
  onRemove: () => void;
  onNotes: (n: string | null) => void;
  onPatch: (setId: string, patch: Partial<WorkoutSetRow>) => void;
  onToggle: (set: WorkoutSetRow, idx: number) => void;
  onAddSet: () => void;
  onRemoveSet: (set: WorkoutSetRow, idx: number) => void;
}) {
  const m: ExerciseMetrics = ex.metrics;
  const keys = activeMetrics(m);
  const [showNotes, setShowNotes] = useState(Boolean(item.notes));
  const [notes, setNotes] = useState(item.notes ?? "");
  const allDone = item.sets.length > 0 && item.sets.every((s) => s.done);
  const cols = `1.75rem minmax(0,1fr) repeat(${keys.length}, minmax(3.25rem, 5rem)) 2.75rem`;

  return (
    <Card className={cn("overflow-hidden transition-colors", allDone && "border-accent/40")}>
      <div className="flex items-start gap-2 px-4 pt-4">
        <div className="min-w-0 flex-1">
          <h2 className={cn("font-semibold text-lg leading-tight", allDone && "text-accent")}>{ex.name}</h2>
          <p className="text-xs text-faint">
            {muscleLabel(ex.muscle)} · repos {item.restSec ?? ex.defaultRestSec} s
          </p>
        </div>
        <div className="flex shrink-0">
          <MiniBtn label="Notes" active={showNotes} onClick={() => setShowNotes((v) => !v)}>
            <StickyNote className="h-4 w-4" />
          </MiniBtn>
          <MiniBtn label="Monter" disabled={first} onClick={() => onMove(-1)}>
            <ArrowUp className="h-4 w-4" />
          </MiniBtn>
          <MiniBtn label="Descendre" disabled={last} onClick={() => onMove(1)}>
            <ArrowDown className="h-4 w-4" />
          </MiniBtn>
          <MiniBtn label="Retirer l'exo" onClick={onRemove}>
            <Trash2 className="h-4 w-4" />
          </MiniBtn>
        </div>
      </div>

      {showNotes && (
        <div className="px-4 pt-3">
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => notes !== (item.notes ?? "") && onNotes(notes.trim() || null)}
            placeholder="Sensations, réglages…"
            className="h-9 text-sm"
            maxLength={300}
          />
        </div>
      )}

      <div className="mt-3 px-2 sm:px-3">
        <div
          className="grid items-center gap-1.5 px-1 pb-1 text-[10px] font-medium uppercase tracking-wider text-faint"
          style={{ gridTemplateColumns: cols }}
        >
          <span className="text-center">#</span>
          <span>Précédent</span>
          {keys.map((k) => (
            <span key={k} className="truncate text-center">
              {k === "reps" ? "Reps" : k === "custom" ? metricName(m, k) : unitLabel(m, k)}
            </span>
          ))}
          <span className="text-center">✓</span>
        </div>

        {item.sets.map((set, i) => (
          <div
            key={set.id}
            className={cn(
              "grid items-center gap-1.5 rounded-xl px-1 py-1 transition-colors",
              set.done && "bg-accent/[0.07]",
            )}
            style={{ gridTemplateColumns: cols }}
          >
            <button
              type="button"
              title="Supprimer la série"
              onClick={() => onRemoveSet(set, i)}
              className="grid h-7 w-7 place-items-center rounded-lg bg-surface-2 font-display text-sm font-bold text-muted hover:bg-danger/20 hover:text-danger"
            >
              {i + 1}
            </button>
            <span className="truncate text-xs text-faint tabular">{prev[i] ? formatSet(m, prev[i]) : "–"}</span>
            {keys.map((k) => (
              <NumInput
                key={k}
                ariaLabel={`${metricName(m, k)} série ${i + 1}`}
                value={toDisplay(m, k, set[k])}
                placeholder={formatPlaceholder(m, k, set[TARGET[k]] as number | null)}
                onChange={(v) => onPatch(set.id, { [k]: fromDisplay(m, k, v) })}
                integer={k === "reps" || (k === "duration" && m.duration === "s")}
                clock={k === "duration" ? (m.duration ?? "s") : false}
                className={cn(set.done && "border-accent/30 bg-transparent")}
              />
            ))}
            <button
              type="button"
              aria-label={set.done ? `Annuler la série ${i + 1}` : `Valider la série ${i + 1}`}
              aria-pressed={set.done}
              onClick={() => onToggle(set, i)}
              className={cn(
                "grid h-10 w-full place-items-center rounded-lg border transition-all active:scale-90",
                set.done
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line bg-surface-2 text-faint hover:text-fg",
              )}
            >
              <Check className="h-5 w-5" strokeWidth={3} />
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onAddSet}
        className="mt-1 flex w-full items-center justify-center gap-1.5 border-t border-line py-2.5 text-sm text-muted hover:bg-surface-2 hover:text-fg"
      >
        <Plus className="h-4 w-4" /> Série
      </button>
    </Card>
  );
}

function formatPlaceholder(m: ExerciseMetrics, k: MetricKey, base: number | null) {
  const d = toDisplay(m, k, base);
  if (d === null) return "–";
  if (k === "duration" && m.duration === "s" && d >= 60) {
    return `${Math.floor(d / 60)}:${String(Math.round(d % 60)).padStart(2, "0")}`;
  }
  return String(d).replace(".", ",");
}

function MiniBtn({
  label,
  onClick,
  disabled,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "grid h-8 w-8 place-items-center rounded-lg transition-colors disabled:opacity-25",
        active ? "text-accent" : "text-faint hover:bg-surface-2 hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}
