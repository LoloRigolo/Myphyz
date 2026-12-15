"use client";

import { Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { MetricBadgesInline } from "@/components/metric-badges-inline";
import { cn } from "@/components/ui";
import { type ExerciseMetrics, muscleLabel, MUSCLES } from "@/lib/units";

export type PickerExercise = { id: string; name: string; muscle: string; metrics: ExerciseMetrics };

export function ExercisePicker({
  open,
  onClose,
  exercises,
  onPick,
  multi = true,
}: {
  open: boolean;
  onClose: () => void;
  exercises: PickerExercise[];
  onPick: (ids: string[]) => void;
  multi?: boolean;
}) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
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
    onClose();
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal>
      <button aria-label="Fermer" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={close} />
      <div className="relative flex max-h-[88dvh] w-full flex-col rounded-t-3xl sm:max-w-lg sm:rounded-3xl border border-line bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line p-4">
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

        <div className="flex gap-1.5 overflow-x-auto scrollbar-none px-4 py-3 border-b border-line">
          <Chip active={!muscle} onClick={() => setMuscle(null)}>
            Tous
          </Chip>
          {musclesPresent.map((m) => (
            <Chip key={m.id} active={muscle === m.id} onClick={() => setMuscle(m.id)}>
              {m.label}
            </Chip>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {filtered.length === 0 && (
            <p className="p-6 text-center text-sm text-muted">
              Aucun exo trouvé.{" "}
              <Link href="/exercises/new" className="text-accent hover:underline">
                Créer un exercice
              </Link>
            </p>
          )}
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
          <div className="border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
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
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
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
