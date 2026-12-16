import { cn } from "./cn";

/** Nombre de couleurs --color-avatar-N définies dans src/styles/theme.css */
const AVATAR_COLORS = 7;
const dims = { sm: "h-7 w-7 text-[11px]", md: "h-10 w-10 text-sm", lg: "h-16 w-16 text-xl" };

/** Pastille avec les initiales ; la couleur dépend du nom, donc reste stable. */
export function Avatar({ name, size = "md" }: { name: string; size?: keyof typeof dims }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-display font-bold text-accent-ink", dims[size])}
      style={{ background: `var(--color-avatar-${(h % AVATAR_COLORS) + 1})` }}
      aria-hidden
    >
      {initials || "?"}
    </span>
  );
}
