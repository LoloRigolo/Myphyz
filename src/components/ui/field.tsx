import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

/** Style des libellés de champ ; aussi pour titrer un groupe de boutons (<p className={labelClass}>). */
export const labelClass = "block text-xs font-medium uppercase tracking-wider text-muted mb-1.5";

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn(labelClass, className)} {...props} />;
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor?: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-faint">{hint}</p>}
    </div>
  );
}
