"use client";

import { ChevronRight, Leaf } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn, ProgressBar, Sheet } from "@/components/ui";
import { BASICS, formatMicro, MICRO_GROUPS, type NutrientKey, type NutrientTotal, NUTRIENTS } from "@/lib/micros";

const SECTIONS = [{ id: "basics", label: "Fibres, sucres, sel", keys: Object.keys(BASICS) }].concat(
  MICRO_GROUPS.map((g) => ({ id: g.id, label: g.label, keys: Object.keys(g.items) })),
);

/** Bouton discret qui ouvre le bilan des micronutriments de la journée. */
export function MicrosButton({
  nutrients,
  entries,
  bare,
  className,
}: {
  nutrients: NutrientTotal[];
  /** aliments saisis dans la journée */
  entries: number;
  /** aliments de la journée sans aucun micronutriment renseigné */
  bare: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const byKey = new Map(nutrients.map((n) => [n.key, n]));
  const micros = nutrients.filter((n) => !(n.key in BASICS)).length;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn("inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-fg", className)}
      >
        <Leaf className="h-4 w-4 text-accent" />
        Micronutriments
        {micros > 0 && <span className="text-faint tabular">· {micros}</span>}
        <ChevronRight className="h-4 w-4" />
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Micronutriments du jour">
        {entries === 0 ? (
          <p className="p-6 text-center text-sm text-muted">Rien de mangé ce jour-là : ajoute des aliments au journal pour voir leurs vitamines et minéraux.</p>
        ) : (
          <div className="space-y-5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <p className="text-sm text-muted">
              Total des valeurs renseignées dans tes aliments, en % des apports de référence des étiquettes.
              {bare > 0 && (
                <>
                  {" "}
                  <span className="text-warn">
                    {bare === entries ? "Aucun aliment du jour" : `${bare} aliment${bare > 1 ? "s" : ""} sur ${entries}`} sans micronutriments
                  </span>
                  {" : "}
                  ajoute-les dans <Link href="/nutrition/foods" className="text-accent underline-offset-2 hover:underline">tes aliments</Link>.
                </>
              )}
            </p>

            {SECTIONS.map((s) => {
              const rows = s.keys.map((k) => byKey.get(k as NutrientKey)).filter((n): n is NutrientTotal => !!n);
              if (!rows.length) return null;
              return (
                <section key={s.id}>
                  <h3 className="text-label text-muted mb-2">{s.label}</h3>
                  <ul className="space-y-3">
                    {rows.map((n) => (
                      <NutrientRow key={n.key} n={n} entries={entries} />
                    ))}
                  </ul>
                </section>
              );
            })}

            {micros === 0 && (
              <p className="rounded-control border border-dashed border-line p-4 text-sm text-muted">
                Pas encore de vitamines ni de minéraux : renseigne-les dans la fiche d&apos;un aliment, ou scanne-le, Open Food Facts les remplit
                quand il les connaît.
              </p>
            )}
          </div>
        )}
      </Sheet>
    </>
  );
}

function NutrientRow({ n, entries }: { n: NutrientTotal; entries: number }) {
  const d = NUTRIENTS[n.key];
  const limit = "limit" in d && d.limit;
  const over = limit && n.pct > 1;
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0">
          {d.label}
          {n.known < entries && (
            <span className="ml-1.5 text-xs text-faint" title="Aliments du jour qui renseignent ce nutriment">
              {n.known}/{entries} aliments
            </span>
          )}
        </span>
        <span className="shrink-0 tabular">
          <span className={cn("font-semibold", over && "text-warn")}>{formatMicro(n.amount, d.unit)}</span>
          <span className="text-faint">
            {" "}
            · {limit ? "max " : ""}
            {Math.round(n.pct * 100)} %
          </span>
        </span>
      </div>
      <ProgressBar
        className="mt-1.5 h-1.5"
        value={n.pct}
        tone={over ? "warn" : "accent"}
        label={d.label}
        max={d.ref}
        now={Math.round(n.amount * 100) / 100}
      />
    </li>
  );
}
