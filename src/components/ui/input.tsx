import { Search } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "./cn";

export const inputClass =
  "w-full h-11 rounded-control bg-surface-2 border border-line px-3.5 text-fg placeholder:text-faint focus:outline-none focus:border-accent/70 focus:ring-2 focus:ring-accent/20 transition";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(inputClass, "h-auto min-h-24 py-2.5 resize-y", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(inputClass, "appearance-none pr-8", className)} {...props} />;
}

/** Champ de recherche avec loupe. `wrapperClassName` place le bloc (ex. flex-1). */
export function SearchInput({ className, wrapperClassName, ...props }: ComponentProps<"input"> & { wrapperClassName?: string }) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
      <input className={cn(inputClass, "pl-9 pr-3", className)} {...props} />
    </div>
  );
}
