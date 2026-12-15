import Link from "next/link";
import { Avatar } from "@/components/nav";
import { durationMinutes, formatMinutes, relativeDay } from "@/lib/dates";
import { formatVolume } from "@/lib/metrics";
import type { FeedItem } from "@/lib/queries";

const RATING = ["", "😵", "😮‍💨", "🙂", "💪", "🔥"];

export function FeedRow({ item, meId }: { item: FeedItem; meId: string }) {
  const min = durationMinutes(item.startedAt, item.endedAt);
  const vol = formatVolume(item.volume);
  const href = item.user.id === meId ? `/workout/${item.id}` : `/friends/${item.user.id}/workout/${item.id}`;
  return (
    <Link href={href} className="flex gap-3 px-4 py-3 hover:bg-surface-2 transition-colors">
      <Avatar name={item.user.name} />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-semibold">{item.user.id === meId ? "Toi" : item.user.name}</span>
          <span className="text-muted"> · {item.name}</span> {item.rating ? RATING[item.rating] : null}
        </p>
        <p className="truncate text-xs text-faint">
          {relativeDay(item.startedAt)}
          {min !== null && ` · ${formatMinutes(min)}`} · {item.setCount} séries
          {item.volume > 0 && ` · ${vol.value} ${vol.unit}`}
        </p>
        {item.exerciseNames.length > 0 && (
          <p className="mt-0.5 truncate text-xs text-muted">{item.exerciseNames.join(" · ")}</p>
        )}
      </div>
    </Link>
  );
}
