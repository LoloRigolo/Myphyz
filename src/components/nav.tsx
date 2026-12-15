"use client";

import { Apple, BarChart3, Dumbbell, History, Home, ListChecks, LogOut, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn, Logo } from "@/components/ui";
import { signOut } from "@/lib/auth-client";

const LINKS = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/programs", label: "Programmes", icon: ListChecks },
  { href: "/exercises", label: "Exos", icon: Dumbbell },
  { href: "/nutrition", label: "Nutrition", icon: Apple },
  { href: "/history", label: "Historique", icon: History },
  { href: "/stats", label: "Stats", icon: BarChart3 },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export function TopBar({ userName }: { userName: string }) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Accueil">
          <Logo className="text-2xl" />
        </Link>
        <nav className="hidden md:flex items-center gap-1">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm transition-colors",
                isActive(pathname, href) ? "bg-surface-2 text-fg" : "text-muted hover:text-fg",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Link
            href="/friends"
            className={cn(
              "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors",
              isActive(pathname, "/friends") ? "bg-surface-2 text-fg" : "text-muted hover:text-fg",
            )}
          >
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">Potes</span>
          </Link>
          <span className="hidden sm:flex items-center gap-2 pl-2 text-sm text-muted">
            <Avatar name={userName} size="sm" />
          </span>
          <button
            type="button"
            title="Se déconnecter"
            aria-label="Se déconnecter"
            onClick={async () => {
              await signOut();
              router.replace("/login");
              router.refresh();
            }}
            className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  // pas de barre du bas pendant une séance : place au déroulé
  if (pathname.startsWith("/workout/")) return null;
  return (
    <nav className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg/90 backdrop-blur-xl pb-safe">
      <div className="grid grid-cols-6">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 py-2.5 text-[10px] font-medium tracking-tight transition-colors",
                active ? "text-accent" : "text-faint",
              )}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
              <span className="max-w-full truncate">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

const AVATAR_COLORS = ["#c6f432", "#5ab0ff", "#ff8a5b", "#c38bff", "#4fe0b6", "#ffcf4a", "#ff6b9a"];

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const color = AVATAR_COLORS[h % AVATAR_COLORS.length];
  const dims = { sm: "h-7 w-7 text-[11px]", md: "h-10 w-10 text-sm", lg: "h-16 w-16 text-xl" }[size];
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-display font-bold text-accent-ink", dims)}
      style={{ background: color }}
      aria-hidden
    >
      {initials || "?"}
    </span>
  );
}
