import type { ReactNode } from "react";
import { cn } from "./cn";

const tones = {
  danger: "border-danger/30 bg-danger/10 text-danger",
  warn: "border-warn/30 bg-warn/10 text-warn",
  info: "border-transparent bg-info/10 text-info",
};

/**
 * Message d'erreur, d'avertissement ou d'info.
 * Avec `onDismiss`, toucher le message le ferme. `role="status"` pour une info non urgente.
 */
export function Alert({
  tone = "danger",
  role = "alert",
  className,
  onDismiss,
  children,
}: {
  tone?: keyof typeof tones;
  role?: "alert" | "status";
  className?: string;
  onDismiss?: () => void;
  children: ReactNode;
}) {
  const cls = cn("rounded-control-sm border px-3 py-2 text-sm", tones[tone], className);
  if (onDismiss) {
    return (
      <button type="button" role={role} onClick={onDismiss} className={cn(cls, "w-full text-left")}>
        {children}
      </button>
    );
  }
  return (
    <p role={role} className={cls}>
      {children}
    </p>
  );
}
