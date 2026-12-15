"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";

const TABS = [
  { href: "/nutrition", label: "Journal" },
  { href: "/nutrition/foods", label: "Aliments" },
  { href: "/nutrition/meals", label: "Repas" },
  { href: "/nutrition/calculator", label: "Calcul TDEE" },
];

export function NutritionTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Nutrition" className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="inline-flex gap-1 rounded-xl border border-line bg-surface p-1">
        {TABS.map((t) => {
          const active = t.href === "/nutrition" ? pathname === t.href : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                active ? "bg-accent text-accent-ink" : "text-muted hover:text-fg",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
