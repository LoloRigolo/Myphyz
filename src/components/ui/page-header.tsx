import type { ReactNode } from "react";

export function PageHeader({ title, kicker, action }: { title: ReactNode; kicker?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        {kicker && <p className="text-kicker text-accent mb-1">{kicker}</p>}
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase leading-none truncate">{title}</h1>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
