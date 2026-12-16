"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SearchInput } from "@/components/ui";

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
    <SearchInput
      value={q}
      onChange={(e) => setQ(e.target.value)}
      placeholder="Chercher dans mes aliments…"
      aria-label="Chercher dans mes aliments"
      className="bg-surface"
    />
  );
}
