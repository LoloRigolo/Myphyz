import type { ReactNode } from "react";
import { cn } from "./cn";

const tones = {
  danger: "border-danger/30 bg-danger/10 text-danger",
  warn: "border-warn/30 bg-warn/10 text-warn",
};

/** Message d'erreur ou d'avertissement. Avec `onDismiss`, toucher le message le ferme. */
export function Alert({
  tone = "danger",
  className,
  onDismiss,
  children,
}: {
  tone?: keyof typeof tones;
  className?: string;
  onDismiss?: () => void;
  children: ReactNode;
}) {
  const cls = cn("rounded-control-sm border px-3 py-2 text-sm", tones[tone], className);
  if (onDismiss) {
    return (
      <button type="button" role="alert" onClick={onDismiss} className={cn(cls, "w-full text-left")}>
        {children}
      </button>
    );
  }
  return (
    <p role="alert" className={cls}>
      {children}
    </p>
  );
}
