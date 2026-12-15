"use client";

import { Scale } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { NumInput } from "@/components/num-input";
import { Button, Card } from "@/components/ui";
import { logWeight } from "@/lib/actions/nutrition";
import { fmt } from "@/lib/nutrition";

/** Pesée du jour affiché. */
export function WeightCard({
  day,
  current,
  previous,
}: {
  day: string;
  current: number | null;
  previous: { day: string; weightKg: number } | null;
}) {
  const router = useRouter();
  const [value, setValue] = useState<number | null>(current);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const delta = current !== null && previous ? current - previous.weightKg : null;

  return (
    <Card className="flex flex-wrap items-center gap-3 p-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-accent">
        <Scale className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Pesée</p>
        <p className="text-sm">
          {current !== null ? (
            <>
              <span className="font-semibold tabular">{fmt(current, 1)} kg</span>
              {delta !== null && Math.abs(delta) >= 0.05 && (
                <span className="ml-2 text-xs text-muted tabular">
                  {delta > 0 ? "+" : "−"}
                  {fmt(Math.abs(delta), 1)} kg depuis le {previous!.day.slice(8, 10)}/{previous!.day.slice(5, 7)}
                </span>
              )}
            </>
          ) : (
            <span className="text-faint">Pas de pesée ce jour-là</span>
          )}
        </p>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (value === null) return;
          start(async () => {
            const res = await logWeight(day, value);
            if (!res.ok) return setError(res.error);
            setError(null);
            router.refresh();
          });
        }}
      >
        <NumInput value={value} onChange={setValue} placeholder="kg" ariaLabel="Poids en kg" className="w-20!" />
        <Button type="submit" size="sm" variant="secondary" disabled={pending || value === null || value === current}>
          OK
        </Button>
      </form>
    </Card>
  );
}
