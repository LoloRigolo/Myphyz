import type { ReactNode } from "react";
import { Card } from "./card";

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="border-dashed p-8 sm:p-10 text-center flex flex-col items-center">
      {icon && <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-surface-2 text-accent">{icon}</div>}
      <h3 className="font-display text-2xl font-semibold uppercase">{title}</h3>
      {children && <p className="mt-1.5 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </Card>
  );
}
