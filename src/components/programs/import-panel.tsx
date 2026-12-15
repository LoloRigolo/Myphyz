"use client";

import { FileUp, Sparkles, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { CopyButton } from "@/components/copy-button";
import { Badge, Button, Card, Textarea } from "@/components/ui";
import { importPrograms, type ImportPreview, previewImport } from "@/lib/actions/import";

export function ImportPanel({ prompt }: { prompt: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  function analyze(value = text) {
    setError(null);
    setPreview(null);
    start(async () => {
      const res = await previewImport(value);
      if (!res.ok) return setError(res.error);
      setPreview(res.data);
    });
  }

  function confirm() {
    setError(null);
    start(async () => {
      const res = await importPrograms(text);
      if (!res.ok) return setError(res.error);
      router.push(res.data.ids.length === 1 ? `/programs/${res.data.ids[0]}` : "/programs");
      router.refresh();
    });
  }

  const totalItems = preview?.programs.reduce((n, p) => n + p.items.length, 0) ?? 0;

  return (
    <div className="space-y-5">
      <Card className="relative overflow-hidden p-5">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-accent/10 blur-2xl" />
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-bold uppercase leading-tight">Fais-le écrire par une IA</h2>
            <ol className="mt-2 space-y-1 text-sm text-muted">
              <li>
                <span className="text-fg">1.</span> Copie le prompt (il contient le format JSON exact).
              </li>
              <li>
                <span className="text-fg">2.</span> Colle-le dans ChatGPT, Claude… et complète tes infos (objectif, niveau, matos).
              </li>
              <li>
                <span className="text-fg">3.</span> Colle sa réponse juste en dessous.
              </li>
            </ol>
          </div>
        </div>
        <CopyButton text={prompt} label="Copier le prompt pour l'IA" copiedLabel="Prompt copié" variant="primary" className="mt-4 w-full sm:w-auto" />
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold uppercase">Coller le JSON</h2>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json,.txt"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const content = await f.text();
              setText(content);
              analyze(content);
              e.target.value = "";
            }}
          />
          <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
            <FileUp className="h-4 w-4" /> Fichier .json
          </Button>
        </div>
        <Textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setPreview(null);
          }}
          placeholder='{ "programs": [ { "name": "Push", "exercises": [ … ] } ] }'
          className="min-h-56 font-mono text-xs"
          spellCheck={false}
        />
        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        {!preview && (
          <Button className="mt-3 w-full sm:w-auto" variant="secondary" disabled={pending || !text.trim()} onClick={() => analyze()}>
            {pending ? "…" : "Vérifier"}
          </Button>
        )}
      </Card>

      {preview && (
        <div className="space-y-3">
          <h2 className="font-display text-2xl font-bold uppercase">
            Aperçu <span className="text-faint">· {preview.programs.length} prog · {totalItems} exos</span>
          </h2>
          {preview.newExercises.length > 0 && (
            <p className="text-sm text-muted">
              {preview.newExercises.length} exo{preview.newExercises.length > 1 ? "s" : ""} seront créés dans ta bibliothèque
              (marqués <Badge tone="accent">nouveau</Badge>), les autres réutilisent les tiens.
            </p>
          )}
          {preview.programs.map((p, i) => (
            <Card key={i} className="p-4">
              <h3 className="font-display text-2xl font-bold uppercase leading-none">{p.name}</h3>
              {p.description && <p className="mt-1 text-sm text-muted">{p.description}</p>}
              <ol className="mt-3 divide-y divide-line">
                {p.items.map((it, j) => (
                  <li key={j} className="flex items-center gap-3 py-2 text-sm">
                    <span className="w-5 text-faint tabular">{j + 1}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {it.name} {it.isNew && <Badge tone="accent">nouveau</Badge>}
                    </span>
                    <span className="shrink-0 text-right text-muted tabular">
                      {it.sets} × {it.target === "–" ? "libre" : it.target}
                      {it.rest !== null && <span className="block text-[11px] text-faint">repos {it.rest} s</span>}
                    </span>
                  </li>
                ))}
              </ol>
            </Card>
          ))}
          <div className="sticky bottom-20 md:bottom-4 z-20 flex gap-2 rounded-2xl border border-line bg-surface/95 p-2 backdrop-blur-xl">
            <Button size="lg" className="flex-1" disabled={pending} onClick={confirm}>
              <Upload className="h-4 w-4" />
              {pending ? "Import…" : `Importer ${preview.programs.length > 1 ? `les ${preview.programs.length} programmes` : "le programme"}`}
            </Button>
            <Button size="lg" variant="ghost" disabled={pending} onClick={() => setPreview(null)}>
              Modifier
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
