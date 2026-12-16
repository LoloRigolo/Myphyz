import type { ComponentProps } from "react";
import { cn } from "./cn";

/**
 * Pastille de filtre ou de choix rapide.
 * - accent : choix dans une liste (muscle, quantité)
 * - solid : filtre principal d'une page (période des stats)
 */
export function chipClass({
  active,
  variant = "accent",
  size = "sm",
  className,
}: {
  active: boolean;
  variant?: "accent" | "solid";
  size?: "sm" | "md";
  className?: string;
}) {
  return cn(
    "shrink-0 rounded-full border text-sm transition-colors",
    size === "md" ? "px-3.5 py-1.5" : "px-3 py-1",
    active
      ? variant === "solid"
        ? "border-fg bg-fg text-bg font-medium"
        : "border-accent bg-accent/10 text-accent"
      : "border-line text-muted hover:text-fg",
    className,
  );
}

export function Chip({
  active,
  variant,
  size,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { active: boolean; variant?: "accent" | "solid"; size?: "sm" | "md" }) {
  return <button type={type} aria-pressed={active} className={chipClass({ active, variant, size, className })} {...props} />;
}

/** Grande case à choisir (type d'exo, ressenti…). */
export function optionClass(active: boolean, className?: string) {
  return cn(
    "rounded-control border transition-colors",
    active ? "border-accent bg-accent/10" : "border-line bg-surface-2 hover:border-faint",
    className,
  );
}
