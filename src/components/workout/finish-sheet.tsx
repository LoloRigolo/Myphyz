"use client";

import { X } from "lucide-react";
import { useState, useTransition } from "react";
import { Button, cn, Field, Input, Textarea } from "@/components/ui";
import { deleteWorkout, finishWorkout, updateWorkoutMeta } from "@/lib/actions/workouts";
import { formatVolume, volumeOf } from "@/lib/metrics";
import { isSetEmpty, type SetValues } from "@/lib/units";
import type { RunnerWorkout } from "./workout-runner";

const RATINGS = [
  { v: 1, emoji: "😵", label: "Galère" },
  { v: 2, emoji: "😮‍💨", label: "Dur" },
  { v: 3, emoji: "🙂", label: "Correct" },
  { v: 4, emoji: "💪", label: "Bien" },
  { v: 5, emoji: "🔥", label: "Énorme" },
];

/** Valeur pour <input type="datetime-local"> dans le fuseau du navigateur. */
function toInput(ms: number) {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// la feuille n'est rendue qu'à l'ouverture : l'heure courante suffit pour la durée affichée
const nowMs = () => Date.now();

export function FinishSheet({
  open,
  onClose,
  workout,
  items,
  onDone,
  onDiscard,
}: {
  open: boolean;
  onClose: () => void;
  workout: RunnerWorkout;
  items: { sets: (SetValues & { done: boolean })[] }[];
  onDone: (id: string) => void;
  onDiscard: () => void;
}) {
  const active = workout.endedAt === null;
  const [name, setName] = useState(workout.name);
  const [rating, setRating] = useState<number | null>(workout.rating);
  const [notes, setNotes] = useState(workout.notes ?? "");
  const [start, setStart] = useState(() => toInput(workout.startedAt));
  const [end, setEnd] = useState(() => toInput(workout.endedAt ?? nowMs()));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!open) return null;

  // ce qui sera gardé : séries validées + séries remplies
  const kept = items.flatMap((i) => i.sets.filter((s) => s.done || !isSetEmpty(s)));
  const vol = formatVolume(volumeOf(kept));
  const reps = kept.reduce((n, s) => n + (s.reps ?? 0), 0);
  const minutes = Math.round(((active ? nowMs() : workout.endedAt!) - workout.startedAt) / 60000);

  function submit() {
    setError(null);
    startTransition(async () => {
      const meta: Record<string, unknown> = { name: name.trim() || workout.name };
      if (!active) {
        const s = new Date(start);
        const e = new Date(end);
        if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) {
          setError("Vérifie les horaires de début et de fin.");
          return;
        }
        meta.startedAt = s.toISOString();
        meta.endedAt = e.toISOString();
      }
      const m = await updateWorkoutMeta(workout.id, meta);
      if (!m.ok) return setError(m.error);
      const res = await finishWorkout(workout.id, { notes, rating });
      if (!res.ok) return setError(res.error);
      onDone(res.data.id);
    });
  }

  function discard() {
    const msg = active
      ? "Abandonner la séance ? Tout ce qui a été saisi sera supprimé."
      : "Supprimer définitivement cette séance de l'historique ?";
    if (!confirm(msg)) return;
    startTransition(async () => {
      await deleteWorkout(workout.id);
      onDiscard();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal>
      <button aria-label="Fermer" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent">
              {active ? "Fin de séance" : "Modifier la séance"}
            </p>
            <h2 className="font-display text-4xl font-extrabold uppercase leading-none">
              {active ? "Bien joué" : "Enregistrer"}
            </h2>
          </div>
          <button onClick={onClose} aria-label="Fermer" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-surface-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <Mini label="Durée" value={`${minutes}`} unit="min" />
          <Mini label="Séries" value={`${kept.length}`} />
          {volumeOf(kept) > 0 ? <Mini label="Volume" value={vol.value} unit={vol.unit} /> : <Mini label="Reps" value={`${reps}`} />}
        </div>

        <div className="mt-5 space-y-4">
          <Field label="Nom" htmlFor="wname">
            <Input id="wname" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          </Field>

          {!active && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Début" htmlFor="wstart">
                <Input id="wstart" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} className="text-sm" />
              </Field>
              <Field label="Fin" htmlFor="wend">
                <Input id="wend" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} className="text-sm" />
              </Field>
            </div>
          )}

          <div>
            <p className="mb-1.5 text-xs font-medium uppercase tracking-wider text-muted">Ressenti</p>
            <div className="grid grid-cols-5 gap-1.5">
              {RATINGS.map((r) => (
                <button
                  key={r.v}
                  type="button"
                  onClick={() => setRating(rating === r.v ? null : r.v)}
                  aria-pressed={rating === r.v}
                  className={cn(
                    "flex flex-col items-center gap-0.5 rounded-xl border py-2 transition-colors",
                    rating === r.v ? "border-accent bg-accent/10" : "border-line bg-surface-2 hover:border-faint",
                  )}
                >
                  <span className="text-xl">{r.emoji}</span>
                  <span className={cn("text-[10px]", rating === r.v ? "text-accent" : "text-muted")}>{r.label}</span>
                </button>
              ))}
            </div>
          </div>

          <Field label="Notes" htmlFor="wnotes">
            <Textarea
              id="wnotes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Forme du jour, douleurs, objectifs pour la prochaine…"
              className="min-h-20"
              maxLength={1000}
            />
          </Field>
        </div>

        {active && (
          <p className="mt-4 text-xs text-faint">
            Les séries remplies sont validées automatiquement, les séries vides sont retirées.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <Button size="lg" className="mt-5 w-full" onClick={submit} disabled={pending}>
          {pending ? "…" : active ? "Terminer la séance" : "Enregistrer"}
        </Button>
        <button
          type="button"
          onClick={discard}
          disabled={pending}
          className="mt-3 w-full py-2 text-sm text-danger/80 hover:text-danger"
        >
          {active ? "Abandonner la séance" : "Supprimer la séance"}
        </button>
      </div>
    </div>
  );
}

function Mini({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted">{label}</p>
      <p className="font-display text-2xl font-bold tabular leading-none mt-1">
        {value}
        {unit && <span className="ml-0.5 text-sm text-muted">{unit}</span>}
      </p>
    </div>
  );
}
