"use client";

import { BookmarkPlus, Plus, ScanBarcode, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Segmented } from "@/components/segmented";
import { Sheet } from "@/components/sheet";
import { Button, Card, Input } from "@/components/ui";
import {
  addLogEntries,
  addMealToLog,
  deleteLogEntry,
  saveSlotAsMeal,
  updateLogEntry,
} from "@/lib/actions/nutrition";
import { defaultSlot, fmt, type FoodItem, formatQuantity, SLOT_LABEL, sumMacros } from "@/lib/nutrition";
import type { LogEntry } from "@/lib/nutrition-queries";
import { FoodPicker, FoodThumb, type PickerMeal, QuantityStep } from "./food-picker";
import { MacroLine } from "./macro-ui";

type Slot = LogEntry["slot"];
const SLOTS: Slot[] = ["breakfast", "lunch", "dinner", "snack"];
const SLOT_OPTIONS = SLOTS.map((s) => ({ value: s, label: SLOT_LABEL[s] }));

export function DayLog({
  day,
  isToday,
  entries,
  foods,
  meals,
}: {
  day: string;
  isToday: boolean;
  entries: LogEntry[];
  foods: FoodItem[];
  meals: PickerMeal[];
}) {
  const router = useRouter();
  const [pickerSlot, setPickerSlot] = useState<Slot | null>(null);
  const [editing, setEditing] = useState<LogEntry | null>(null);
  const [editSlot, setEditSlot] = useState<Slot>("breakfast");
  const [saveAs, setSaveAs] = useState<Slot | null>(null);
  const [mealName, setMealName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function run(p: Promise<{ ok: boolean; error?: string }>) {
    const res = await p;
    if (!res.ok) {
      setError(res.error ?? "Erreur");
      return false;
    }
    setError(null);
    router.refresh();
    return true;
  }

  const openPicker = (slot?: Slot) => setPickerSlot(slot ?? (isToday ? (defaultSlot() as Slot) : "lunch"));

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {SLOTS.map((slot) => {
        const list = entries.filter((e) => e.slot === slot);
        const total = sumMacros(list.map((e) => e.macros));
        return (
          <Card key={slot} className="overflow-hidden">
            <div className="flex items-center gap-2 px-4 pt-3 pb-2">
              <h2 className="font-display text-2xl font-bold uppercase leading-none">{SLOT_LABEL[slot]}</h2>
              {list.length > 0 && <span className="text-sm text-muted tabular">{fmt(total.kcal)} kcal</span>}
              <div className="ml-auto flex items-center gap-1">
                {list.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMealName(`${SLOT_LABEL[slot]} type`);
                      setSaveAs(slot);
                    }}
                    title="Enregistrer comme repas type"
                    aria-label={`Enregistrer ${SLOT_LABEL[slot]} comme repas type`}
                    className="grid h-9 w-9 place-items-center rounded-lg text-faint hover:bg-surface-2 hover:text-fg"
                  >
                    <BookmarkPlus className="h-4 w-4" />
                  </button>
                )}
                <Button size="sm" variant="secondary" onClick={() => openPicker(slot)} aria-label={`Ajouter au ${SLOT_LABEL[slot]}`}>
                  <Plus className="h-4 w-4" /> Ajouter
                </Button>
              </div>
            </div>
            {list.length > 0 ? (
              <ul className="divide-y divide-line border-t border-line">
                {list.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditSlot(e.slot);
                        setEditing(e);
                      }}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-2"
                    >
                      <FoodThumb food={e.food} className="h-9 w-9" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{e.food.name}</span>
                        <span className="block truncate text-xs text-faint">{formatQuantity(e.food, e.quantity, e.inPortions)}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-sm font-semibold tabular">{fmt(e.macros.kcal)}</span>
                        <MacroLine m={e.macros} className="text-[10px]" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 pb-3 text-sm text-faint">Rien pour l&apos;instant.</p>
            )}
          </Card>
        );
      })}

      {/* bouton flottant : scanner / ajouter vite */}
      <button
        type="button"
        onClick={() => openPicker()}
        className="fixed bottom-24 right-4 z-20 flex h-14 items-center gap-2 rounded-full bg-accent px-5 font-semibold text-accent-ink shadow-[0_8px_30px_-6px_rgb(198_244_50/0.6)] md:bottom-6 md:right-6"
      >
        <ScanBarcode className="h-5 w-5" /> Ajouter
      </button>

      <FoodPicker
        open={pickerSlot !== null}
        onClose={() => setPickerSlot(null)}
        title={`Ajouter · ${SLOT_LABEL[pickerSlot ?? "lunch"]}`}
        foods={foods}
        meals={meals}
        header={
          <Segmented size="sm" value={pickerSlot ?? "lunch"} options={SLOT_OPTIONS} onChange={setPickerSlot} ariaLabel="Repas" className="w-full justify-between" />
        }
        onAddFood={async (food, quantity, inPortions) => {
          await run(addLogEntries(day, pickerSlot, [{ foodId: food.id, quantity, inPortions }]));
        }}
        onAddMeal={async (mealId) => {
          await run(addMealToLog(day, pickerSlot, mealId));
        }}
      />

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing?.food.name}>
        {editing && (
          <QuantityStep
            key={editing.id}
            food={editing.food}
            initial={{ quantity: editing.quantity, inPortions: editing.inPortions }}
            submitLabel="Enregistrer"
            extra={<Segmented size="sm" value={editSlot} options={SLOT_OPTIONS} onChange={setEditSlot} ariaLabel="Repas" className="w-full justify-between" />}
            danger={
              <Button
                type="button"
                size="lg"
                variant="danger"
                aria-label="Supprimer"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    if (await run(deleteLogEntry(editing.id))) setEditing(null);
                  })
                }
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            }
            onSubmit={async (quantity, inPortions) => {
              if (await run(updateLogEntry(editing.id, { quantity, inPortions, slot: editSlot }))) setEditing(null);
            }}
          />
        )}
      </Sheet>

      <Sheet open={saveAs !== null} onClose={() => setSaveAs(null)} title="Enregistrer comme repas type">
        <form
          className="space-y-4 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await saveSlotAsMeal(day, saveAs, mealName);
              if (!res.ok) return setError(res.error);
              setSaveAs(null);
              router.refresh();
            });
          }}
        >
          <p className="text-sm text-muted">
            Les aliments de « {SLOT_LABEL[saveAs ?? "lunch"]} » deviennent un repas réutilisable en un tap.
          </p>
          <Input autoFocus value={mealName} onChange={(e) => setMealName(e.target.value)} maxLength={60} aria-label="Nom du repas" />
          <Button type="submit" size="lg" className="w-full" disabled={pending || !mealName.trim()}>
            Enregistrer
          </Button>
        </form>
      </Sheet>
    </div>
  );
}
