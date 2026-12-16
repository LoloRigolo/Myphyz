"use client";

import { useState } from "react";
import { Button, Card, Chip, LinkTabs, NumInput, optionClass, Segmented, Sheet } from "@/components/ui";

export function DesignDemo() {
  const [seg, setSeg] = useState("a");
  const [chip, setChip] = useState(1);
  const [opt, setOpt] = useState(0);
  const [num, setNum] = useState<number | null>(12.5);
  const [open, setOpen] = useState(false);
  return (
    <Card className="space-y-5 p-5">
      <LinkTabs label="Exemple" tabs={[{ href: "/design", label: "Onglet actif" }, { href: "/design/x", label: "Autre onglet" }]} />
      <Segmented value={seg} onChange={setSeg} options={[{ value: "a", label: "Choix A" }, { value: "b", label: "Choix B" }, { value: "c", label: "Choix C" }]} ariaLabel="Exemple" />
      <div className="flex flex-wrap gap-1.5">
        {["Pectoraux", "Dos", "Jambes"].map((c, i) => (
          <Chip key={c} active={chip === i} onClick={() => setChip(i)}>
            {c}
          </Chip>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {["Muscu", "Cardio"].map((o, i) => (
          <button key={o} type="button" aria-pressed={opt === i} onClick={() => setOpt(i)} className={optionClass(opt === i, "p-3 text-left")}>
            <p className="text-sm font-semibold">{o}</p>
            <p className="text-xs text-faint">Case à choisir</p>
          </button>
        ))}
      </div>
      <div className="w-28">
        <NumInput value={num} onChange={setNum} ariaLabel="Nombre" />
      </div>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Ouvrir une feuille
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Feuille" footer={<Button className="w-full" onClick={() => setOpen(false)}>OK</Button>}>
        <p className="p-4 text-sm text-muted">Contenu de la feuille modale.</p>
      </Sheet>
    </Card>
  );
}
