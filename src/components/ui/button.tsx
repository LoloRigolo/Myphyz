import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "./cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-ink hover:bg-accent-strong font-semibold shadow-glow",
  secondary: "bg-surface-2 text-fg hover:bg-surface-3 border border-line",
  outline: "border border-line text-fg hover:bg-surface-2",
  ghost: "text-muted hover:text-fg hover:bg-surface-2",
  danger: "bg-danger/10 text-danger hover:bg-danger/20 border border-danger/30",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-sm rounded-control-sm gap-1.5",
  md: "h-10 px-4 text-sm rounded-control gap-2",
  lg: "h-12 px-5 text-base rounded-control gap-2",
  icon: "h-10 w-10 rounded-control",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center whitespace-nowrap transition-colors disabled:opacity-50 disabled:pointer-events-none select-none active:scale-[0.98]",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({
  variant,
  size,
  className,
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function LinkButton({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

const iconSizes = {
  sm: "h-8 w-8 rounded-control-sm",
  md: "h-9 w-9 rounded-control-sm",
  lg: "h-10 w-10 rounded-control",
};

type IconButtonStyle = {
  size?: keyof typeof iconSizes;
  /** couleur au repos */
  tone?: "muted" | "faint";
  /** survol en rouge (supprimer, retirer) */
  destructive?: boolean;
  active?: boolean;
};

export function iconButtonClass({ size = "md", tone = "muted", destructive = false, active = false, className }: IconButtonStyle & { className?: string } = {}) {
  return cn(
    "grid shrink-0 place-items-center transition-colors disabled:opacity-25",
    iconSizes[size],
    active
      ? "text-accent"
      : cn(tone === "faint" ? "text-faint" : "text-muted", "hover:bg-surface-2", destructive ? "hover:text-danger" : "hover:text-fg"),
    className,
  );
}

/** Bouton carré avec seulement une icône ; `label` sert d'aria-label et d'info-bulle. */
export function IconButton({
  label,
  size,
  tone,
  destructive,
  active,
  className,
  type = "button",
  ...props
}: Omit<ComponentProps<"button">, "aria-label"> & IconButtonStyle & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={props.title ?? label}
      className={iconButtonClass({ size, tone, destructive, active, className })}
      {...props}
    />
  );
}
