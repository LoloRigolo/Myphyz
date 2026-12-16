import { cn } from "./cn";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("heading font-extrabold tracking-tight leading-none", className)}>
      My<span className="text-accent">phyz</span>
    </span>
  );
}
