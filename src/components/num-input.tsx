"use client";

import { useState } from "react";
import { cn } from "@/components/ui";

/**
 * Champ numérique adapté au mobile : accepte « 12,5 » et, pour les durées, « 1:30 ».
 * `value` / `onChange` sont exprimés dans l'unité affichée.
 */
export function NumInput({
  value,
  onChange,
  placeholder,
  clock = false,
  integer = false,
  className,
  ariaLabel,
  onFocus,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  placeholder?: string;
  /** autorise la saisie m:ss (valeur rendue en minutes décimales si unit=min, sinon en secondes) */
  clock?: "s" | "min" | false;
  integer?: boolean;
  className?: string;
  ariaLabel?: string;
  onFocus?: () => void;
}) {
  // brouillon pendant la saisie ; hors focus on affiche toujours la valeur (ex. ✓ qui recopie l'objectif)
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? format(value);

  return (
    <input
      type="text"
      inputMode={integer ? "numeric" : "decimal"}
      enterKeyHint="next"
      autoComplete="off"
      aria-label={ariaLabel}
      value={text}
      placeholder={placeholder}
      onFocus={(e) => {
        setDraft(format(value));
        e.currentTarget.select();
        onFocus?.();
      }}
      onBlur={() => {
        const raw = parse(text, clock);
        const v = integer && raw !== null ? Math.round(raw) : raw;
        setDraft(null);
        if (v !== value) onChange(v);
      }}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,:]/g, "");
        setDraft(t);
        const v = parse(t, clock);
        if (v !== null || t === "") onChange(integer && v !== null ? Math.round(v) : v);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.currentTarget as HTMLInputElement).blur();
      }}
      className={cn(
        "h-10 w-full min-w-0 rounded-lg border border-line bg-surface-2 px-2 text-center font-display text-lg font-semibold tabular placeholder:text-faint placeholder:font-normal focus:outline-none focus:border-accent/70 focus:ring-2 focus:ring-accent/20",
        className,
      )}
    />
  );
}

function format(v: number | null) {
  if (v === null || v === undefined) return "";
  return String(Math.round(v * 1000) / 1000).replace(".", ",");
}

function parse(t: string, clock: "s" | "min" | false): number | null {
  const s = t.trim();
  if (!s) return null;
  if (clock && s.includes(":")) {
    const [m, sec] = s.split(":");
    const total = (Number(m) || 0) * 60 + (Number((sec || "0").replace(",", ".")) || 0);
    return clock === "min" ? total / 60 : total;
  }
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
