import { cn } from "./cn";

/**
 * Barre de progression. `value` entre 0 et 1 ; la hauteur et les marges passent par className (ex. "h-2 mt-1.5").
 * Avec `label`, la barre est annoncée comme une jauge (role="meter").
 */
export function ProgressBar({
  value,
  tone = "accent",
  color,
  className,
  label,
  max,
  now,
}: {
  value: number;
  /** couleur de remplissage du thème ; `color` (CSS libre) l'emporte */
  tone?: "accent" | "warn";
  color?: string;
  className?: string;
  label?: string;
  max?: number;
  now?: number;
}) {
  const pct = Math.min(1, Math.max(0, value)) * 100;
  return (
    <div
      className={cn("overflow-hidden rounded-full bg-surface-3", className)}
      {...(label
        ? { role: "meter", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": max, "aria-valuenow": now }
        : { "aria-hidden": true })}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500", !color && (tone === "warn" ? "bg-warn" : "bg-accent"))}
        style={{ width: `${pct}%`, ...(color ? { background: color } : {}) }}
      />
    </div>
  );
}
