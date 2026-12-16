"use client";

import { CalendarPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, CloseButton, Field, Input, Modal, Select } from "@/components/ui";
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

  const close = () => setOpen(false);

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-label="Ajouter une séance passée">
        <CalendarPlus className="h-4 w-4" /> <span className="hidden sm:inline">Séance passée</span>
      </Button>
      <Modal open={open} onClose={close} width="sm" className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between">
          <h2 className="font-display text-3xl font-bold uppercase leading-none">Séance oubliée</h2>
          <CloseButton onClick={close} />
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
      </Modal>
    </>
  );
}
