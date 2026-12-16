"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { IconButton } from "./button";
import { cn } from "./cn";

/** Échap ferme la fenêtre ; la page derrière ne défile plus tant qu'elle est ouverte. */
export function useModal(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
}

const widths = { sm: "sm:max-w-sm", md: "sm:max-w-md", lg: "sm:max-w-lg" };

/**
 * Fenêtre modale nue : glisse du bas sur mobile, centrée sur desktop.
 * Le contenu (en-tête, défilement, marges) est libre ; voir Sheet pour la version standard.
 */
export function Modal({
  open,
  onClose,
  width = "lg",
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  width?: keyof typeof widths;
  className?: string;
  children: ReactNode;
}) {
  useModal(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal>
      <button aria-label="Fermer" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={cn("relative w-full rounded-t-sheet border border-line bg-surface shadow-2xl sm:rounded-sheet", widths[width], className)}>
        {children}
      </div>
    </div>
  );
}

/** Bouton « fermer » des modales. */
export function CloseButton({ onClick, size = "md" }: { onClick: () => void; size?: "md" | "lg" }) {
  return (
    <IconButton label="Fermer" size={size} onClick={onClick}>
      <X className="h-5 w-5" />
    </IconButton>
  );
}

/** Feuille modale standard : titre + bouton fermer, contenu qui défile, pied optionnel. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <Modal open={open} onClose={onClose} className={cn("flex max-h-[90dvh] flex-col", className)}>
      {title !== undefined && (
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0 flex-1 font-display text-xl font-bold uppercase leading-tight">{title}</div>
          <CloseButton onClick={onClose} />
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      {footer && <div className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
    </Modal>
  );
}

/** Pied collant des modales (bouton principal), avec la marge de l'encoche iPhone. */
export function ModalFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("shrink-0 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]", className)}>{children}</div>;
}
