import { cn } from "./cn";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("font-display font-extrabold uppercase tracking-tight leading-none", className)}>
      My<span className="text-accent">phyz</span>
    </span>
  );
}
