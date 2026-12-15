"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Filtre de la bibliothèque, synchronisé avec ?q= dans l'URL. */
export function FoodSearch({ initial }: { initial: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(initial);
  useEffect(() => {
    const t = setTimeout(() => {
      if (q === initial) return;
      router.replace(q ? `${pathname}?q=${encodeURIComponent(q)}` : pathname, { scroll: false });
    }, 250);
    return () => clearTimeout(t);
  }, [q, initial, pathname, router]);
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Chercher dans mes aliments…"
        aria-label="Chercher dans mes aliments"
        className="h-11 w-full rounded-xl border border-line bg-surface pl-9 pr-3 focus:outline-none focus:border-accent/70"
      />
    </div>
  );
}
