"use client";

import { Minus, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/components/ui";

export type Rest = { endAt: number; total: number; label: string };

/** Barre flottante de repos : compte à rebours, ±15 s, passer. Bip + vibration à la fin. */
export function RestTimer({ rest, onChange }: { rest: Rest | null; onChange: (r: Rest | null) => void }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!rest) return;
    let fired = false;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (!fired && t >= rest.endAt) {
        fired = true;
        signal();
        setTimeout(() => onChange(null), 2500);
      }
    }, 200);
    return () => clearInterval(id);
  }, [rest, onChange]);

  if (!rest) return null;
  const left = Math.max(0, Math.ceil((rest.endAt - now) / 1000));
  const ratio = rest.total > 0 ? Math.min(1, Math.max(0, (rest.endAt - now) / (rest.total * 1000))) : 0;
  const done = left === 0;

  const adjust = (d: number) =>
    onChange({ ...rest, endAt: Math.max(Date.now(), rest.endAt + d * 1000), total: Math.max(1, rest.total + d) });

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none">
      <div
        className={cn(
          "pointer-events-auto mx-auto max-w-md overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl transition-colors",
          done ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface/95",
        )}
        role="timer"
        aria-live="polite"
      >
        <div className="relative h-1 bg-surface-3">
          <div className="absolute inset-y-0 left-0 bg-accent transition-[width] duration-200" style={{ width: `${ratio * 100}%` }} />
        </div>
        <div className="flex items-center gap-2 p-3">
          <div className="min-w-0 flex-1">
            <p className={cn("text-[11px] uppercase tracking-wider", done ? "text-accent-ink/70" : "text-muted")}>
              {done ? "C'est reparti" : "Repos"} · <span className="normal-case">{rest.label}</span>
            </p>
            <p className="font-display text-4xl font-extrabold leading-none tabular">
              {done ? "GO !" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
            </p>
          </div>
          {!done && (
            <>
              <TimerBtn label="Moins 15 secondes" onClick={() => adjust(-15)}>
                <Minus className="h-4 w-4" />
                <span className="text-xs">15</span>
              </TimerBtn>
              <TimerBtn label="Plus 15 secondes" onClick={() => adjust(15)}>
                <Plus className="h-4 w-4" />
                <span className="text-xs">15</span>
              </TimerBtn>
            </>
          )}
          <TimerBtn label="Passer le repos" onClick={() => onChange(null)}>
            <X className="h-5 w-5" />
          </TimerBtn>
        </div>
      </div>
    </div>
  );
}

function TimerBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-11 min-w-11 items-center justify-center gap-0.5 rounded-xl bg-black/20 px-2 hover:bg-black/30"
    >
      {children}
    </button>
  );
}

function signal() {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {}
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.18, 0.36].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = i === 2 ? 1320 : 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.14);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.15);
    });
    setTimeout(() => ctx.close(), 800);
  } catch {}
}
