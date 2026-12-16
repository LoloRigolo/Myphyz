import type { ReactNode } from "react";
import { cn } from "./cn";

const sizes = {
  sm: "h-8 w-8 rounded-control-sm",
  md: "h-10 w-10 rounded-control",
  lg: "h-12 w-12 rounded-2xl",
};
const tones = {
  neutral: "bg-surface-2 text-accent",
  muted: "bg-surface-2 text-muted",
  soft: "bg-accent/10 text-accent",
  solid: "bg-accent text-accent-ink",
};

/** Pastille carrée qui porte une icône décorative. */
export function IconTile({
  children,
  size = "md",
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  size?: keyof typeof sizes;
  tone?: keyof typeof tones;
  className?: string;
}) {
  return (
    <span className={cn("grid shrink-0 place-items-center", sizes[size], tones[tone], className)} aria-hidden>
      {children}
    </span>
  );
}
