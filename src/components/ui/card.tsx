import type { ComponentProps } from "react";
import { cn } from "./cn";

export const cardClass = "rounded-card bg-surface border border-line";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn(cardClass, className)} {...props} />;
}

/** Ligne cliquable d'une liste dans une carte (liens, boutons). */
export const rowClass = "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2";
