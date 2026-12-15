"use client";

import { ArrowLeft, Plus, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { MetricBadgesInline } from "@/components/metric-badges-inline";
import { cn } from "@/components/ui";
import { createExercise } from "@/lib/actions/exercises";
import { type ExerciseMetrics, muscleLabel, MUSCLES, PRESETS } from "@/lib/units";

export type PickerExercise = { id: string; name: string; muscle: string; metrics: ExerciseMetrics };
export type CreatedExercise = PickerExercise & { defaultRestSec: number };

const PRESET_REST: Record<string, number> = { strength: 90, bodyweight: 60, timed: 45, cardio: 0 };

export function ExercisePicker({
  open,
  onClose,
  exercises,
  onPick,
  onCreated,
  multi = true,
}: {
  open: boolean;
  onClose: () => void;
  exercises: PickerExercise[];
  onPick: (ids: string[]) => void;
  /** Exo créé depuis le sélecteur : à ajouter à la bibliothèque locale avant onPick. */
  onCreated?: (ex: CreatedExercise) => void;
  multi?: boolean;
}) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const n = normalize(q);
    return exercises.filter(
      (e) => (!muscle || e.muscle === muscle) && (!n || normalize(e.name).includes(n)),
    );
  }, [exercises, q, muscle]);

  if (!open) return null;

  const musclesPresent = MUSCLES.filter((m) => exercises.some((e) => e.muscle === m.id));

  function close() {
    setSelected([]);
    setQ("");
    setCreating(false);
    onClose();
  }

  function created(ex: CreatedExercise) {
    onCreated?.(ex);
    onPick(multi ? [...selected, ex.id] : [ex.id]);
    close();
  }

  if (creating) {
    return (
      <Shell onClose={close}>
        <QuickCreate
          initialName={q.trim()}
          initialMuscle={muscle ?? "autre"}
          multiCount={multi ? selected.length : 0}
          onBack={() => setCreating(false)}
          onCreated={created}
        />
      </Shell>
    );
  }

  function toggle(id: string) {
    if (!multi) {
      onPick([id]);
      close();
      return;
    }
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  return (
    <Shell onClose={close}>
        <div className="flex shrink-0 items-center gap-3 border-b border-line p-4">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Chercher un exo…"
              className="h-11 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 focus:outline-none focus:border-accent/70"
            />
          </div>
          <button onClick={close} aria-label="Fermer" className="grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-surface-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex shrink-0 gap-1.5 overflow-x-auto scrollbar-none px-4 py-3 border-b border-line">
          <Chip active={!muscle} onClick={() => setMuscle(null)}>
            Tous
          </Chip>
          {musclesPresent.map((m) => (
            <Chip key={m.id} active={muscle === m.id} onClick={() => setMuscle(m.id)}>
              {m.label}
            </Chip>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          <button
            onClick={() => setCreating(true)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-accent transition-colors hover:bg-accent/10"
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-dashed border-accent/60">
              <Plus className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">
              {q.trim() ? <>Créer « {q.trim()} »</> : "Créer un nouvel exo"}
            </span>
          </button>
          {filtered.length === 0 && <p className="p-6 text-center text-sm text-muted">Aucun exo trouvé.</p>}
          {filtered.map((e) => {
            const on = selected.includes(e.id);
            return (
              <button
                key={e.id}
                onClick={() => toggle(e.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                  on ? "bg-accent/10" : "hover:bg-surface-2",
                )}
              >
                <span
                  className={cn(
                    "grid h-6 w-6 shrink-0 place-items-center rounded-md border text-xs font-bold",
                    on ? "border-accent bg-accent text-accent-ink" : "border-line text-transparent",
                  )}
                >
                  {on ? selected.indexOf(e.id) + 1 : ""}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{e.name}</span>
                  <span className="block text-xs text-faint">{muscleLabel(e.muscle)}</span>
                </span>
                <MetricBadgesInline metrics={e.metrics} />
              </button>
            );
          })}
        </div>

        {multi && (
          <div className="shrink-0 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button
              disabled={!selected.length}
              onClick={() => {
                onPick(selected);
                close();
              }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-accent-ink disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              Ajouter {selected.length ? `${selected.length} exo${selected.length > 1 ? "s" : ""}` : ""}
            </button>
          </div>
        )}
    </Shell>
  );
}

function Shell({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal>
      <button aria-label="Fermer" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex max-h-[88dvh] w-full flex-col rounded-t-3xl sm:max-w-lg sm:rounded-3xl border border-line bg-surface shadow-2xl">
        {children}
      </div>
    </div>
  );
}

function QuickCreate({
  initialName,
  initialMuscle,
  multiCount,
  onBack,
  onCreated,
}: {
  initialName: string;
  initialMuscle: string;
  multiCount: number;
  onBack: () => void;
  onCreated: (ex: CreatedExercise) => void;
}) {
  const [name, setName] = useState(initialName);
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [muscle, setMuscle] = useState(initialMuscle);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const input = { name, muscle, metrics: preset.metrics, defaultRestSec: PRESET_REST[preset.id] ?? 90, notes: null };
      const res = await createExercise(input);
      if (!res.ok) return setError(res.error);
      onCreated({ id: res.data.id, name: name.trim(), muscle, metrics: preset.metrics, defaultRestSec: input.defaultRestSec });
    });
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-line p-4">
        <button type="button" onClick={onBack} aria-label="Retour" className="grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-surface-2">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h2 className="font-display text-xl font-bold uppercase">Nouvel exo</h2>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        <div>
          <label htmlFor="quick-ex-name" className="mb-1.5 block text-sm font-medium">
            Nom
          </label>
          <input
            id="quick-ex-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="Ex : Tirage poitrine"
            className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3 focus:outline-none focus:border-accent/70"
          />
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium">Type</p>
          <div className="grid grid-cols-2 gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPresetId(p.id)}
                aria-pressed={presetId === p.id}
                className={cn(
                  "rounded-xl border p-3 text-left transition-colors",
                  presetId === p.id ? "border-accent bg-accent/10" : "border-line bg-surface-2 hover:border-faint",
                )}
              >
                <p className={cn("text-sm font-semibold", presetId === p.id && "text-accent")}>{p.label}</p>
                <p className="text-xs text-faint">{p.hint}</p>
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-faint">Unités personnalisées (lb, mètres, mesure libre…) : depuis la page Exos.</p>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium">Muscle</p>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLES.map((m) => (
              <Chip key={m.id} active={muscle === m.id} onClick={() => setMuscle(m.id)}>
                {m.label}
              </Chip>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}
      </div>

      <div className="shrink-0 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="submit"
          disabled={pending || !name.trim()}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-accent-ink disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
          {pending ? "Création…" : multiCount ? `Créer et ajouter (${multiCount + 1} exos)` : "Créer et ajouter"}
        </button>
      </div>
    </form>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1 text-sm transition-colors",
        active ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}
