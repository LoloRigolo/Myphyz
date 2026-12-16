"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert, Button, Card, Field, IconButton, Input, Sheet, Textarea } from "@/components/ui";
import { deleteMeal, saveMeal } from "@/lib/actions/nutrition";
import { fmt, type FoodItem, formatQuantity, macrosFor, sumMacros } from "@/lib/nutrition";
import { FoodPicker, FoodThumb, QuantityStep } from "./food-picker";
import { MacroLine } from "./macro-ui";

type Item = { key: string; food: FoodItem; quantity: number; inPortions: boolean };

let seq = 0;
const nextKey = () => `i${++seq}`;

export function MealBuilder({
  id,
  initial,
  foods,
}: {
  id?: string;
  initial: { name: string; notes: string | null; items: Omit<Item, "key">[] };
  foods: FoodItem[];
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [items, setItems] = useState<Item[]>(() => initial.items.map((i) => ({ ...i, key: nextKey() })));
  const [library, setLibrary] = useState(foods);
  const [picker, setPicker] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const totals = sumMacros(items.map((i) => macrosFor(i.food, i.quantity)));

  function save() {
    setError(null);
    start(async () => {
      const res = await saveMeal(id ?? null, {
        name,
        notes: notes.trim() || null,
        items: items.map((i) => ({ foodId: i.food.id, quantity: i.quantity, inPortions: i.inPortions })),
      });
      if (!res.ok) return setError(res.error);
      router.push("/nutrition/meals");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5 pb-24">
      <Card className="space-y-4 p-5">
        <Field label="Nom du repas" htmlFor="meal-name">
          <Input id="meal-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Petit-déj de base" />
        </Field>
        <Field label="Notes" htmlFor="meal-notes" hint="optionnel">
          <Textarea id="meal-notes" value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </Card>

      <Card className="p-5">
        <p className="text-label text-muted">Total</p>
        <p className="font-display text-5xl font-extrabold leading-none tabular">
          {fmt(totals.kcal)}
          <span className="ml-1 text-xl font-semibold text-muted">kcal</span>
        </p>
        <MacroLine m={totals} className="mt-2 text-sm" />
      </Card>

      <Card className="overflow-hidden">
        <ul className="divide-y divide-line">
          {items.map((it) => {
            const m = macrosFor(it.food, it.quantity);
            return (
              <li key={it.key} className="flex items-center gap-2 pr-2">
                <button type="button" onClick={() => setEditing(it)} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                  <FoodThumb food={it.food} className="h-9 w-9" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{it.food.name}</span>
                    <span className="block truncate text-xs text-faint">{formatQuantity(it.food, it.quantity, it.inPortions)}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-semibold tabular">{fmt(m.kcal)}</span>
                    <MacroLine m={m} className="text-[10px]" />
                  </span>
                </button>
                <IconButton
                  label={`Retirer ${it.food.name}`}
                  tone="faint"
                  destructive
                  onClick={() => setItems((xs) => xs.filter((x) => x.key !== it.key))}
                >
                  <X className="h-4 w-4" />
                </IconButton>
              </li>
            );
          })}
          {items.length === 0 && <li className="p-6 text-center text-sm text-muted">Ajoute les aliments de ce repas.</li>}
        </ul>
        <div className="border-t border-line p-3">
          <Button variant="secondary" className="w-full" onClick={() => setPicker(true)}>
            <Plus className="h-4 w-4" /> Ajouter un aliment
          </Button>
        </div>
      </Card>

      {error && <Alert>{error}</Alert>}

      <div className="sticky bottom-20 z-20 flex gap-2 rounded-2xl border border-line bg-surface/95 p-2 backdrop-blur-xl md:bottom-4">
        {id && (
          <Button
            variant="danger"
            size="lg"
            disabled={pending}
            aria-label="Supprimer le repas"
            onClick={() => {
              if (!confirm("Supprimer ce repas type ? Ton journal ne change pas.")) return;
              start(async () => {
                await deleteMeal(id);
                router.push("/nutrition/meals");
                router.refresh();
              });
            }}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
        <Button size="lg" className="flex-1" disabled={pending || !name.trim()} onClick={save}>
          {id ? "Enregistrer" : "Créer le repas"}
        </Button>
      </div>

      <FoodPicker
        open={picker}
        onClose={() => setPicker(false)}
        title="Ajouter au repas"
        foods={library}
        onAddFood={(food, quantity, inPortions) => {
          setItems((xs) => [...xs, { key: nextKey(), food, quantity, inPortions }]);
          // un produit OFF fraîchement ajouté rejoint aussi la liste locale
          setLibrary((l) => (l.some((f) => f.id === food.id) ? l : [food, ...l]));
        }}
      />

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing?.food.name}>
        {editing && (
          <QuantityStep
            key={editing.key}
            food={editing.food}
            initial={editing}
            submitLabel="Valider"
            onSubmit={(quantity, inPortions) => {
              setItems((xs) => xs.map((x) => (x.key === editing.key ? { ...x, quantity, inPortions } : x)));
              setEditing(null);
            }}
          />
        )}
      </Sheet>
    </div>
  );
}
