"use client";

import { ChevronDown, Loader2, ScanBarcode, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert, Button, Card, cn, Field, Input, labelClass, NumInput, Segmented } from "@/components/ui";
import { createFood, deleteFood, lookupBarcode, updateFood } from "@/lib/actions/nutrition";
import { cleanMicros, MICRO_GROUPS, type MicroKey, type Micros } from "@/lib/micros";
import { fmt } from "@/lib/nutrition";
import type { FoodInput } from "@/lib/validation";
import { BarcodeScanner } from "./barcode-scanner";
import { FoodThumb } from "./food-picker";
import { MACROS } from "./macro-ui";

type Draft = Omit<FoodInput, "kcal" | "protein" | "carbs" | "fat"> & {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
};

const EMPTY_FOOD: Draft = {
  name: "",
  brand: null,
  barcode: null,
  unit: "g",
  kcal: null,
  protein: null,
  carbs: null,
  fat: null,
  fiber: null,
  sugars: null,
  salt: null,
  micros: null,
  servingSize: null,
  servingLabel: null,
  imageUrl: null,
  source: "manual",
};

export function FoodForm({ id, initial, barcode = null }: { id?: string; initial?: Draft; barcode?: string | null }) {
  const router = useRouter();
  const [d, setD] = useState<Draft>(initial ?? { ...EMPTY_FOOD, barcode });
  const [scanning, setScanning] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const u = d.unit;

  // kcal recalculées depuis les macros (4/4/9), pour repérer une faute de frappe
  const computed = (d.protein ?? 0) * 4 + (d.carbs ?? 0) * 4 + (d.fat ?? 0) * 9;
  const mismatch = d.kcal !== null && computed > 0 && Math.abs(computed - d.kcal) > Math.max(25, d.kcal * 0.15);

  function fromBarcode(code: string) {
    setScanning(false);
    setInfo(null);
    setError(null);
    start(async () => {
      const res = await lookupBarcode(code);
      if (!res.ok) return setError(res.error);
      const r = res.data;
      if (r.kind === "library" && r.food.id !== id) {
        setInfo(`« ${r.food.name} » est déjà dans ta bibliothèque.`);
        set("barcode", code);
      } else if (r.kind === "off") {
        setD({ ...r.draft, source: "off" });
        setInfo("Rempli avec Open Food Facts : vérifie avec l'emballage.");
      } else {
        set("barcode", code);
        setInfo("Produit inconnu d'Open Food Facts : remplis les valeurs de l'étiquette.");
      }
    });
  }

  function submit() {
    setError(null);
    if (d.kcal === null || d.protein === null || d.carbs === null || d.fat === null)
      return setError("Renseigne les calories et les 3 macros (0 si aucune).");
    const payload: FoodInput = {
      ...d,
      kcal: d.kcal,
      protein: d.protein,
      carbs: d.carbs,
      fat: d.fat,
      brand: d.brand?.trim() || null,
      barcode: d.barcode?.trim() || null,
      servingLabel: d.servingSize ? d.servingLabel?.trim() || null : null,
    };
    start(async () => {
      const res = id ? await updateFood(id, payload) : await createFood(payload);
      if (!res.ok) return setError(res.error);
      router.push("/nutrition/foods");
      router.refresh();
    });
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Card className="space-y-4 p-5">
        <div className="flex items-center gap-3">
          <FoodThumb food={{ imageUrl: d.imageUrl, name: d.name || "?" }} className="h-14 w-14" />
          <Button type="button" variant="secondary" onClick={() => setScanning(true)} disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanBarcode className="h-4 w-4" />}
            Scanner pour remplir
          </Button>
        </div>
        {info && (
          <Alert tone="info" role="status">
            {info}
          </Alert>
        )}
        <Field label="Nom" htmlFor="food-name">
          <Input id="food-name" required maxLength={80} value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="Skyr nature" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Marque" htmlFor="food-brand" hint="optionnel">
            <Input id="food-brand" maxLength={60} value={d.brand ?? ""} onChange={(e) => set("brand", e.target.value || null)} />
          </Field>
          <Field label="Code-barres" htmlFor="food-barcode" hint="optionnel">
            <Input
              id="food-barcode"
              inputMode="numeric"
              value={d.barcode ?? ""}
              onChange={(e) => set("barcode", e.target.value.replace(/\D/g, "").slice(0, 14) || null)}
              className="font-mono"
            />
          </Field>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-title leading-none">Pour 100 {u}</h2>
          <Segmented
            size="sm"
            value={u}
            onChange={(v) => set("unit", v)}
            options={[
              { value: "g", label: "Solide (g)" },
              { value: "ml", label: "Liquide (ml)" },
            ]}
            ariaLabel="Unité"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Calories (kcal)">
            <NumInput value={d.kcal} onChange={(v) => set("kcal", v)} ariaLabel="Calories pour 100" placeholder="0" />
          </Field>
          {MACROS.map((m) => (
            <Field key={m.key} label={`${m.label} (g)`}>
              <NumInput value={d[m.key]} onChange={(v) => set(m.key, v)} ariaLabel={`${m.label} pour 100`} placeholder="0" />
            </Field>
          ))}
        </div>
        {mismatch && (
          <p className="text-xs text-warn">
            D&apos;après les macros on attendrait ~{fmt(computed)} kcal.{" "}
            <button type="button" className="underline" onClick={() => set("kcal", Math.round(computed))}>
              Utiliser {fmt(computed)}
            </button>
          </p>
        )}
        <div className="grid grid-cols-3 gap-3">
          <Field label="Fibres (g)" hint="optionnel">
            <NumInput value={d.fiber} onChange={(v) => set("fiber", v)} ariaLabel="Fibres pour 100" />
          </Field>
          <Field label="Sucres (g)" hint="optionnel">
            <NumInput value={d.sugars} onChange={(v) => set("sugars", v)} ariaLabel="Sucres pour 100" />
          </Field>
          <Field label="Sel (g)" hint="optionnel">
            <NumInput value={d.salt} onChange={(v) => set("salt", v)} ariaLabel="Sel pour 100" />
          </Field>
        </div>
      </Card>

      <MicrosCard unit={u} value={d.micros} onChange={(m) => set("micros", m)} />

      <Card className="space-y-3 p-5">
        <h2 className="text-title leading-none">Portion</h2>
        <p className="text-sm text-muted">Pour saisir « 1 pot » ou « 2 tranches » au lieu de peser.</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Taille (${u})`}>
            <NumInput value={d.servingSize} onChange={(v) => set("servingSize", v)} ariaLabel="Taille de la portion" placeholder="—" />
          </Field>
          <Field label="Nom de la portion" htmlFor="food-serving">
            <Input id="food-serving" maxLength={30} value={d.servingLabel ?? ""} onChange={(e) => set("servingLabel", e.target.value || null)} placeholder="1 pot" />
          </Field>
        </div>
      </Card>

      {error && (
        <Alert>{error}</Alert>
      )}
      <div className="flex gap-2">
        {id && (
          <Button
            type="button"
            variant="danger"
            size="lg"
            disabled={pending}
            onClick={() => {
              if (!confirm("Supprimer cet aliment ? S'il est déjà dans ton journal, il sera archivé pour le garder.")) return;
              start(async () => {
                const res = await deleteFood(id);
                if (!res.ok) return setError(res.error);
                router.push("/nutrition/foods");
                router.refresh();
              });
            }}
          >
            <Trash2 className="h-4 w-4" /> Supprimer
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-1" disabled={pending}>
          {id ? "Enregistrer" : "Créer l'aliment"}
        </Button>
      </div>

      {scanning && <BarcodeScanner onDetected={fromBarcode} onClose={() => setScanning(false)} />}
    </form>
  );
}

/** Vitamines, minéraux… repliés par défaut (ouverts s'il y a déjà des valeurs). */
function MicrosCard({ unit, value, onChange }: { unit: string; value: Micros | null; onChange: (m: Micros | null) => void }) {
  const filled = Object.keys(value ?? {}).length;
  const [open, setOpen] = useState(filled > 0);
  const setOne = (k: MicroKey, v: number | null) => onChange(cleanMicros({ ...value, [k]: v }));

  return (
    <Card className="p-5">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 text-left">
        <span>
          <span className="text-title block leading-none">Micronutriments</span>
          <span className="mt-1.5 block text-sm text-muted">
            {filled ? `${filled} renseigné${filled > 1 ? "s" : ""}` : "Vitamines, minéraux, acides gras saturés : optionnel"}
          </span>
        </span>
        <ChevronDown className={cn("h-5 w-5 shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-5 space-y-5">
          <p className="text-sm text-muted">Pour 100 {unit}, comme sur l&apos;étiquette. Laisse vide ce que tu ne connais pas.</p>
          {MICRO_GROUPS.map((g) => (
            <div key={g.id}>
              <p className={labelClass}>{g.label}</p>
              <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
                {(Object.entries(g.items) as [MicroKey, { label: string; unit: string }][]).map(([k, m]) => (
                  <div key={k}>
                    <span className="mb-1 block text-xs text-muted">
                      {m.label} <span className="text-faint">({m.unit})</span>
                    </span>
                    <NumInput value={value?.[k] ?? null} onChange={(v) => setOne(k, v)} ariaLabel={`${m.label} pour 100, en ${m.unit}`} placeholder="—" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
