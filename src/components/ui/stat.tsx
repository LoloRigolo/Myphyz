import type { ReactNode } from "react";
import { Card } from "./card";
import { cn } from "./cn";

/** Chiffre clé dans une carte. */
export function Stat({
  label,
  value,
  unit,
  sub,
  className,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  sub?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("p-4", className)}>
      <p className="text-label text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold tabular leading-none">
        {value}
        {unit && <span className="ml-1 text-base font-semibold text-muted">{unit}</span>}
      </p>
      {sub && <p className="mt-1.5 text-xs text-faint">{sub}</p>}
    </Card>
  );
}

/** Petit chiffre sur fond gris (récap de séance…). */
export function MiniStat({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) {
  return (
    <div className="rounded-control bg-surface-2 p-3">
      <p className="text-micro text-muted">{label}</p>
      <p className="font-display text-2xl font-bold tabular leading-none mt-1">
        {value}
        {unit && <span className="ml-0.5 text-sm text-muted">{unit}</span>}
      </p>
    </div>
  );
}
