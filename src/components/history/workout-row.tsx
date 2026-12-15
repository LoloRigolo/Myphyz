import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { durationMinutes, formatMinutes, formatShort, formatTime } from "@/lib/dates";
import { formatVolume } from "@/lib/metrics";
import type { WorkoutListItem } from "@/lib/queries";

const RATING = ["", "😵", "😮‍💨", "🙂", "💪", "🔥"];
const DOW = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "short" });

export function WorkoutRow({ w, href }: { w: WorkoutListItem; href?: string }) {
  const min = durationMinutes(w.startedAt, w.endedAt);
  const vol = formatVolume(w.volume);
  return (
    <Link href={href ?? `/workout/${w.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-surface-2 transition-colors">
      <div className="w-11 shrink-0 text-center">
        <p className="text-[10px] uppercase tracking-wider text-faint">{DOW.format(w.startedAt).replace(".", "")}</p>
        <p className="font-display text-2xl font-bold leading-none">{formatShort(w.startedAt).split(" ")[0]}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          {w.name} {w.rating ? <span className="ml-1">{RATING[w.rating]}</span> : null}
        </p>
        <p className="truncate text-xs text-faint">
          {formatTime(w.startedAt)}
          {min !== null && ` · ${formatMinutes(min)}`} · {w.setCount} séries
          {w.volume > 0 && ` · ${vol.value} ${vol.unit}`}
        </p>
        {w.exerciseNames.length > 0 && (
          <p className="mt-0.5 truncate text-xs text-muted">{w.exerciseNames.join(" · ")}</p>
        )}
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-faint" />
    </Link>
  );
}
