"use client";

import { Keyboard, ScanBarcode, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Input } from "@/components/ui";

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"] as const;

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Détecteur natif si dispo (Chrome Android…), sinon le polyfill WebAssembly (iPhone, Firefox). */
async function createDetector(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: { new (o: object): Detector; getSupportedFormats?: () => Promise<string[]> } })
    .BarcodeDetector;
  if (Native?.getSupportedFormats) {
    const supported = await Native.getSupportedFormats().catch(() => [] as string[]);
    if (supported.includes("ean_13")) return new Native({ formats: FORMATS });
  }
  const { BarcodeDetector } = await import("barcode-detector/ponyfill");
  return new BarcodeDetector({ formats: [...FORMATS] });
}

/**
 * Plein écran caméra arrière : lit EAN-13 / EAN-8 / UPC et renvoie le code.
 * Saisie manuelle possible (caméra refusée, étiquette abîmée…).
 */
export function BarcodeScanner({ onDetected, onClose }: { onDetected: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState("");
  const doneRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  useEffect(() => {
    onDetectedRef.current = onDetected;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    // deux lectures identiques d'affilée avant de valider : évite les faux positifs
    let last = "";

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no-camera");
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        const detector = await createDetector();
        if (cancelled) return;
        setStatus("scanning");

        const tick = async () => {
          if (cancelled || doneRef.current) return;
          try {
            if (video.readyState >= 2) {
              const [hit] = await detector.detect(video);
              const value = hit?.rawValue?.replace(/\D/g, "");
              if (value && value.length >= 8) {
                if (value === last) {
                  doneRef.current = true;
                  navigator.vibrate?.(60);
                  onDetectedRef.current(value);
                  return;
                }
                last = value;
              }
            }
          } catch {
            // image pas prête : on réessaie au prochain tour
          }
          timer = setTimeout(tick, 120);
        };
        tick();
      } catch (e) {
        if (cancelled) return;
        setStatus("error");
        setManual(true);
        const name = (e as Error).name;
        setError(
          name === "NotAllowedError"
            ? "Accès à la caméra refusé. Autorise-le dans ton navigateur, ou tape le code."
            : "Caméra indisponible ici. Tape le code sous le code-barres.",
        );
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const validCode = /^\d{8,14}$/.test(code);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black" role="dialog" aria-modal aria-label="Scanner un code-barres">
      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        {/* viseur */}
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="relative h-40 w-[78%] max-w-sm rounded-2xl shadow-[0_0_0_100vmax_rgb(0_0_0/0.55)]">
            {["left-0 top-0 border-l-4 border-t-4 rounded-tl-2xl", "right-0 top-0 border-r-4 border-t-4 rounded-tr-2xl", "left-0 bottom-0 border-l-4 border-b-4 rounded-bl-2xl", "right-0 bottom-0 border-r-4 border-b-4 rounded-br-2xl"].map((c) => (
              <span key={c} className={`absolute h-8 w-8 border-accent ${c}`} />
            ))}
            {status === "scanning" && <span className="absolute inset-x-4 top-1/2 h-0.5 animate-pulse rounded bg-accent/80" />}
          </div>
        </div>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <span className="flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-sm text-white backdrop-blur">
            <ScanBarcode className="h-4 w-4 text-accent" />
            {status === "starting" ? "Ouverture de la caméra…" : status === "scanning" ? "Vise le code-barres" : "Caméra indisponible"}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le scanner"
            className="grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white backdrop-blur"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="border-t border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {error && <p className="mb-3 text-sm text-warn">{error}</p>}
        {manual ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (validCode && !doneRef.current) {
                doneRef.current = true;
                onDetected(code);
              }
            }}
          >
            <Input
              autoFocus
              inputMode="numeric"
              placeholder="3017620422003"
              aria-label="Code-barres"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 14))}
              className="font-mono tracking-wider"
            />
            <Button type="submit" disabled={!validCode}>
              Chercher
            </Button>
          </form>
        ) : (
          <Button variant="ghost" className="w-full" onClick={() => setManual(true)}>
            <Keyboard className="h-4 w-4" /> Taper le code à la main
          </Button>
        )}
      </div>
    </div>
  );
}
