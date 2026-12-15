"use client";

import { ArrowLeft, Globe, Loader2, Plus, ScanBarcode, Search, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useMemo, useState, useTransition } from "react";
import { NumInput } from "@/components/num-input";
import { Segmented } from "@/components/segmented";
import { Sheet } from "@/components/sheet";
import { Badge, Button, cn } from "@/components/ui";
import { lookupBarcode, saveOffFood, searchOpenFoodFacts } from "@/lib/actions/nutrition";
import { fmt, type FoodDraft, type FoodItem, macrosFor, normalizeText } from "@/lib/nutrition";
import { BarcodeScanner } from "./barcode-scanner";
import { MacroLine } from "./macro-ui";

export type PickerMeal = { id: string; name: string; kcal: number; count: number };
type Tab = "library" | "meals" | "off";

/**
 * Feuille « ajouter un aliment » : bibliothèque, repas types, Open Food Facts et scan,
 * puis choix de la quantité. Les produits OFF choisis entrent dans la bibliothèque.
 */
export function FoodPicker({
  open,
  onClose,
  title,
  foods,
  meals,
  header,
  onAddFood,
  onAddMeal,
  submitLabel = "Ajouter",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  foods: FoodItem[];
  meals?: PickerMeal[];
  header?: ReactNode;
  onAddFood: (food: FoodItem, quantity: number, inPortions: boolean) => Promise<void> | void;
  onAddMeal?: (mealId: string) => Promise<void> | void;
  submitLabel?: string;
}) {
  const [tab, setTab] = useState<Tab>("library");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<FoodItem | null>(null);
  const [scanning, setScanning] = useState(false);
  const [offResults, setOffResults] = useState<FoodDraft[] | null>(null);
  const [offQuery, setOffQuery] = useState("");
  const [notFound, setNotFound] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const n = normalizeText(q);
    if (!n) return foods;
    return foods.filter((f) => normalizeText(`${f.name} ${f.brand ?? ""}`).includes(n));
  }, [foods, q]);

  function reset() {
    setPicked(null);
    setQ("");
    setTab("library");
    setOffResults(null);
    setOffQuery("");
    setNotFound(null);
    setError(null);
  }

  function close() {
    reset();
    onClose();
  }

  function searchOff(query = q) {
    setTab("off");
    setOffQuery(query);
    setError(null);
    if (query.trim().length < 2) return setOffResults(null);
    start(async () => {
      const res = await searchOpenFoodFacts(query);
      if (!res.ok) return setError(res.error);
      setOffResults(res.data);
    });
  }

  function pickDraft(d: FoodDraft) {
    setBusyId(d.barcode);
    setError(null);
    start(async () => {
      const res = await saveOffFood(d);
      setBusyId(null);
      if (!res.ok) return setError(res.error);
      setPicked(res.data);
    });
  }

  function onScanned(code: string) {
    setScanning(false);
    setError(null);
    setNotFound(null);
    start(async () => {
      const res = await lookupBarcode(code);
      if (!res.ok) return setError(res.error);
      const r = res.data;
      if (r.kind === "library") setPicked(r.food);
      else if (r.kind === "off") {
        const saved = await saveOffFood(r.draft);
        if (!saved.ok) return setError(saved.error);
        setPicked(saved.data);
      } else setNotFound(r.barcode);
    });
  }

  const tabs: { value: Tab; label: string }[] = [
    { value: "library", label: "Mes aliments" },
    ...(meals ? [{ value: "meals" as Tab, label: "Repas" }] : []),
    { value: "off", label: "Open Food Facts" },
  ];

  return (
    <>
      <Sheet open={open && !scanning} onClose={close} title={picked ? picked.name : title}>
        {picked ? (
          <QuantityStep
            food={picked}
            submitLabel={submitLabel}
            onBack={() => setPicked(null)}
            onSubmit={async (quantity, inPortions) => {
              await onAddFood(picked, quantity, inPortions);
              close();
            }}
          />
        ) : (
          <div className="flex flex-col">
            <div className="sticky top-0 z-10 space-y-3 border-b border-line bg-surface p-4">
              {header}
              <div className="flex gap-2">
                <form
                  className="relative flex-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (tab === "off") searchOff();
                  }}
                >
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder={tab === "off" ? "Produit, marque… puis Entrée" : "Chercher un aliment…"}
                    enterKeyHint="search"
                    aria-label="Rechercher"
                    className="h-11 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 focus:outline-none focus:border-accent/70"
                  />
                </form>
                <Button variant="primary" size="icon" onClick={() => setScanning(true)} aria-label="Scanner un code-barres" title="Scanner un code-barres">
                  <ScanBarcode className="h-5 w-5" />
                </Button>
              </div>
              <Segmented size="sm" value={tab} options={tabs} onChange={(t) => (t === "off" ? searchOff() : setTab(t))} ariaLabel="Source" />
            </div>

            {(error || notFound) && (
              <div className="mx-4 mt-3 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-sm text-warn" role="alert">
                {error ?? (
                  <>
                    Code {notFound} inconnu d&apos;Open Food Facts.{" "}
                    <Link href={`/nutrition/foods/new?barcode=${notFound}`} className="underline">
                      Créer l&apos;aliment
                    </Link>
                  </>
                )}
              </div>
            )}

            {pending && !offResults && tab !== "off" && (
              <p className="flex items-center gap-2 p-4 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin" /> Recherche du produit…
              </p>
            )}

            {tab === "library" && (
              <ul className="divide-y divide-line">
                {filtered.map((f) => (
                  <li key={f.id}>
                    <button type="button" onClick={() => setPicked(f)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                      <FoodThumb food={f} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{f.name}</span>
                        <span className="block truncate text-xs text-faint">
                          {f.brand ? `${f.brand} · ` : ""}
                          {fmt(f.kcal)} kcal / 100 {f.unit}
                        </span>
                      </span>
                      <Plus className="h-4 w-4 text-faint" />
                    </button>
                  </li>
                ))}
                {filtered.length === 0 && (
                  <li className="space-y-3 p-6 text-center text-sm text-muted">
                    <p>{foods.length ? "Rien dans ta bibliothèque." : "Ta bibliothèque est vide : scanne un produit ou cherche-le."}</p>
                    {q.trim().length >= 2 && (
                      <Button variant="secondary" onClick={() => searchOff()}>
                        <Globe className="h-4 w-4" /> Chercher « {q.trim()} » sur Open Food Facts
                      </Button>
                    )}
                  </li>
                )}
                <li className="p-3">
                  <Link href="/nutrition/foods/new" className="flex items-center justify-center gap-2 rounded-xl py-2 text-sm text-muted hover:text-fg">
                    <Plus className="h-4 w-4" /> Créer un aliment à la main
                  </Link>
                </li>
              </ul>
            )}

            {tab === "meals" && meals && (
              <ul className="divide-y divide-line">
                {meals.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        start(async () => {
                          await onAddMeal?.(m.id);
                          close();
                        })
                      }
                      className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2 disabled:opacity-50"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-accent">
                        <UtensilsCrossed className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{m.name}</span>
                        <span className="block text-xs text-faint">
                          {m.count} aliment{m.count > 1 ? "s" : ""} · {fmt(m.kcal)} kcal
                        </span>
                      </span>
                      <Plus className="h-4 w-4 text-faint" />
                    </button>
                  </li>
                ))}
                {meals.length === 0 && (
                  <li className="p-6 text-center text-sm text-muted">
                    Aucun repas type.{" "}
                    <Link href="/nutrition/meals/new" className="text-accent underline">
                      Créer un repas
                    </Link>
                  </li>
                )}
              </ul>
            )}

            {tab === "off" && (
              <div>
                {pending && (
                  <p className="flex items-center gap-2 p-4 text-sm text-muted">
                    <Loader2 className="h-4 w-4 animate-spin" /> Recherche sur Open Food Facts…
                  </p>
                )}
                {!pending && offResults === null && (
                  <p className="p-6 text-center text-sm text-muted">Tape un produit ou une marque, puis Entrée. Ou scanne le code-barres.</p>
                )}
                {!pending && offResults?.length === 0 && <p className="p-6 text-center text-sm text-muted">Aucun résultat pour « {offQuery} ».</p>}
                <ul className="divide-y divide-line">
                  {offResults?.map((d) => (
                    <li key={d.barcode}>
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => pickDraft(d)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2 disabled:opacity-60"
                      >
                        <FoodThumb food={d} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{d.name}</span>
                          <span className="block truncate text-xs text-faint">
                            {d.brand ? `${d.brand} · ` : ""}
                            {fmt(d.kcal)} kcal / 100 {d.unit}
                          </span>
                          <MacroLine m={d} className="mt-0.5" />
                        </span>
                        {busyId === d.barcode ? <Loader2 className="h-4 w-4 animate-spin text-faint" /> : <Plus className="h-4 w-4 text-faint" />}
                      </button>
                    </li>
                  ))}
                </ul>
                {offResults && offResults.length > 0 && (
                  <p className="px-4 py-3 text-[11px] text-faint">Données Open Food Facts (ODbL), vérifie les valeurs sur l&apos;emballage.</p>
                )}
              </div>
            )}
          </div>
        )}
      </Sheet>
      {open && scanning && <BarcodeScanner onDetected={onScanned} onClose={() => setScanning(false)} />}
    </>
  );
}

export function FoodThumb({ food, className }: { food: { imageUrl: string | null; name: string }; className?: string }) {
  return food.imageUrl ? (
    // vignettes OFF : domaine externe, pas besoin de next/image ici
    // eslint-disable-next-line @next/next/no-img-element
    <img src={food.imageUrl} alt="" loading="lazy" className={cn("h-10 w-10 shrink-0 rounded-xl bg-white object-contain", className)} />
  ) : (
    <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-2 font-display text-lg font-bold uppercase text-muted", className)} aria-hidden>
      {food.name.charAt(0)}
    </span>
  );
}

/** Choix de la quantité (g/ml ou portions) avec macros en direct. */
export function QuantityStep({
  food,
  initial,
  submitLabel,
  onSubmit,
  onBack,
  extra,
  danger,
}: {
  food: FoodItem;
  initial?: { quantity: number; inPortions: boolean };
  submitLabel: string;
  onSubmit: (quantity: number, inPortions: boolean) => Promise<void> | void;
  onBack?: () => void;
  extra?: ReactNode;
  danger?: ReactNode;
}) {
  const hasServing = Boolean(food.servingSize);
  const [inPortions, setInPortions] = useState(initial?.inPortions ?? hasServing);
  // valeur affichée : portions ou g/ml
  const [value, setValue] = useState<number | null>(() => {
    if (initial) return initial.inPortions && food.servingSize ? round(initial.quantity / food.servingSize) : initial.quantity;
    return hasServing ? 1 : 100;
  });
  const [pending, start] = useTransition();
  const quantity = value === null ? 0 : inPortions && food.servingSize ? value * food.servingSize : value;
  const m = macrosFor(food, quantity);
  const chips = inPortions ? [0.5, 1, 2, 3] : [50, 100, 150, 200, 250];

  function switchMode(p: boolean) {
    if (p === inPortions || !food.servingSize) return;
    setValue((v) => (v === null ? null : p ? round(v / food.servingSize!) : Math.round(v * food.servingSize!)));
    setInPortions(p);
  }

  return (
    <form
      className="space-y-5 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (quantity > 0) start(async () => onSubmit(Math.round(quantity * 10) / 10, inPortions));
      }}
    >
      <div className="flex items-center gap-3">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Retour" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg">
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <FoodThumb food={food} />
        <div className="min-w-0 flex-1 text-sm">
          {food.brand && <p className="truncate text-muted">{food.brand}</p>}
          <p className="text-faint">
            {fmt(food.kcal)} kcal / 100 {food.unit}
            {food.servingSize ? ` · portion ${fmt(food.servingSize, 1)} ${food.unit}` : ""}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {hasServing && (
          <Segmented
            value={inPortions ? "p" : "g"}
            onChange={(v) => switchMode(v === "p")}
            options={[
              { value: "g", label: food.unit },
              { value: "p", label: food.servingLabel?.trim() ? `Portion (${food.servingLabel.trim()})` : "Portions" },
            ]}
            ariaLabel="Unité"
          />
        )}
        <div className="flex items-center gap-3">
          <NumInput
            value={value}
            onChange={setValue}
            ariaLabel="Quantité"
            className="h-14! flex-1 rounded-xl! px-4! text-3xl! font-bold!"
          />
          <span className="w-20 text-muted">{inPortions ? "portion(s)" : food.unit}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setValue(c)}
              className={cn("rounded-full border px-3 py-1 text-sm tabular transition-colors", value === c ? "border-accent/60 bg-accent/10 text-accent" : "border-line text-muted hover:text-fg")}
            >
              {fmt(c, 1)}
              {inPortions ? "" : ` ${food.unit}`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-end justify-between rounded-2xl bg-surface-2 p-4">
        <div>
          <p className="font-display text-4xl font-bold leading-none tabular">
            {fmt(m.kcal)}
            <span className="ml-1 text-base text-muted">kcal</span>
          </p>
          <MacroLine m={m} className="mt-2 text-sm" />
        </div>
        {inPortions && food.servingSize && <Badge>{fmt(quantity, 1)} {food.unit}</Badge>}
      </div>

      {extra}

      <div className="flex gap-2">
        {danger}
        <Button type="submit" size="lg" className="flex-1" disabled={pending || quantity <= 0}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function round(x: number) {
  return Math.round(x * 100) / 100;
}
