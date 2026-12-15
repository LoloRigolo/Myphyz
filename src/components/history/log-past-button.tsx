"use client";

import { CalendarPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Field, Input, Select } from "@/components/ui";
import { startWorkout } from "@/lib/actions/workouts";

/** Ajouter après coup une séance oubliée. */
export function LogPastButton({ programs }: { programs: { id: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [when, setWhen] = useState("");
  const [programId, setProgramId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    const d = new Date(when);
    if (!when || Number.isNaN(d.getTime())) return setError("Choisis une date.");
    if (d.getTime() > Date.now()) return setError("La date doit être passée.");
    start(async () => {
      const res = await startWorkout(programId || null, { startedAt: d.toISOString() });
      if (!res.ok) return setError(res.error);
      router.push(`/workout/${res.data.id}?edit=1`);
    });
  }

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <CalendarPlus className="h-4 w-4" /> <span className="hidden sm:inline">Séance passée</span>
      </Button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal>
      <button aria-label="Fermer" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="relative w-full space-y-4 rounded-t-3xl border border-line bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-sm sm:rounded-3xl">
        <div className="flex items-start justify-between">
          <h2 className="font-display text-3xl font-bold uppercase leading-none">Séance oubliée</h2>
          <button onClick={() => setOpen(false)} aria-label="Fermer" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-surface-2">
            <X className="h-5 w-5" />
          </button>
        </div>
        <Field label="Quand ?" htmlFor="pastwhen">
          <Input id="pastwhen" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>
        <Field label="Programme" htmlFor="pastprog">
          <Select id="pastprog" value={programId} onChange={(e) => setProgramId(e.target.value)}>
            <option value="">Séance libre</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        {error && <p className="text-sm text-danger">{error}</p>}
        <Button size="lg" className="w-full" onClick={submit} disabled={pending}>
          {pending ? "…" : "Créer et remplir"}
        </Button>
      </div>
    </div>
  );
}
