import { cn } from "@/components/ui";
import { fmt, type Macros } from "@/lib/nutrition";

export const MACROS = [
  { key: "protein", label: "Protéines", short: "P", color: "var(--color-protein)" },
  { key: "carbs", label: "Glucides", short: "G", color: "var(--color-carbs)" },
  { key: "fat", label: "Lipides", short: "L", color: "var(--color-fat)" },
] as const;

/** « P 32 · G 40 · L 12 » avec pastilles de couleur. */
export function MacroLine({ m, className }: { m: Pick<Macros, "protein" | "carbs" | "fat">; className?: string }) {
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted tabular", className)}>
      {MACROS.map((x) => (
        <span key={x.key} className="inline-flex items-center gap-1" title={x.label}>
          <span className="h-2 w-2 rounded-full" style={{ background: x.color }} aria-hidden />
          <span className="text-faint">{x.short}</span>
          {fmt(m[x.key], m[x.key] < 10 ? 1 : 0)}
        </span>
      ))}
    </span>
  );
}

/** Barre de progression d'une macro par rapport à l'objectif. */
export function MacroMeter({
  label,
  color,
  value,
  target,
  unit = "g",
}: {
  label: string;
  color: string;
  value: number;
  target: number | null;
  unit?: string;
}) {
  const pct = target ? Math.min(1, value / target) : 0;
  const over = target !== null && value > target * 1.05;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5 text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: color }} aria-hidden />
          {label}
        </span>
        <span className="tabular">
          <span className={cn("font-semibold", over && "text-warn")}>{fmt(value)}</span>
          {target !== null && <span className="text-faint"> / {fmt(target)} {unit}</span>}
        </span>
      </div>
      <div
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={target ?? undefined}
        aria-valuenow={Math.round(value)}
      >
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct * 100}%`, background: color }} />
      </div>
    </div>
  );
}
