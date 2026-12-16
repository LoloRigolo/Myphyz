import type { ReactNode } from "react";
import { Card } from "./card";
import { IconTile } from "./icon-tile";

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
      {icon && (
        <IconTile size="lg" className="mb-4">
          {icon}
        </IconTile>
      )}
      <h3 className="font-display text-2xl font-semibold uppercase">{title}</h3>
      {children && <p className="mt-1.5 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </Card>
  );
}
