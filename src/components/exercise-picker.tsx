"use client";

import { ArrowLeft, Plus } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { MetricBadgesInline } from "@/components/metric-badges-inline";
import { Button, Chip, CloseButton, cn, Field, IconButton, Input, labelClass, Modal, ModalFooter, optionClass, SearchInput } from "@/components/ui";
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

  const filtered = useMemo(() => {
    const n = normalize(q);
    return exercises.filter(
      (e) => (!muscle || e.muscle === muscle) && (!n || normalize(e.name).includes(n)),
    );
  }, [exercises, q, muscle]);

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
      <Modal open={open} onClose={close} className={PANEL}>
      <QuickCreate
        initialName={q.trim()}
        initialMuscle={muscle ?? "autre"}
        multiCount={multi ? selected.length : 0}
        onBack={() => setCreating(false)}
        onCreated={created}
      />
      </Modal>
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
    <Modal open={open} onClose={close} className={PANEL}>
      <div className="flex shrink-0 items-center gap-3 border-b border-line p-4">
        <SearchInput wrapperClassName="flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un exo…" aria-label="Chercher un exo" />
        <CloseButton size="lg" onClick={close} />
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
        <ModalFooter>
          <Button
            size="lg"
            className="w-full"
            disabled={!selected.length}
            onClick={() => {
              onPick(selected);
              close();
            }}
          >
            <Plus className="h-4 w-4" />
            Ajouter {selected.length ? `${selected.length} exo${selected.length > 1 ? "s" : ""}` : ""}
          </Button>
        </ModalFooter>
      )}
    </Modal>
  );
}

const PANEL = "flex max-h-[88dvh] flex-col";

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
        <IconButton label="Retour" size="lg" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </IconButton>
        <h2 className="font-display text-xl font-bold uppercase">Nouvel exo</h2>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        <Field label="Nom" htmlFor="quick-ex-name">
          <Input id="quick-ex-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Ex : Tirage poitrine" />
        </Field>

        <div>
          <p className={labelClass}>Type</p>
          <div className="grid grid-cols-2 gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPresetId(p.id)}
                aria-pressed={presetId === p.id}
                className={optionClass(presetId === p.id, "p-3 text-left")}
              >
                <p className={cn("text-sm font-semibold", presetId === p.id && "text-accent")}>{p.label}</p>
                <p className="text-xs text-faint">{p.hint}</p>
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-faint">Unités personnalisées (lb, mètres, mesure libre…) : depuis la page Exos.</p>
        </div>

        <div>
          <p className={labelClass}>Muscle</p>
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

      <ModalFooter>
        <Button type="submit" size="lg" className="w-full" disabled={pending || !name.trim()}>
          <Plus className="h-4 w-4" />
          {pending ? "Création…" : multiCount ? `Créer et ajouter (${multiCount + 1} exos)` : "Créer et ajouter"}
        </Button>
      </ModalFooter>
    </form>
  );
}

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}
