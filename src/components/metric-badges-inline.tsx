import { Badge } from "@/components/ui";
import { activeMetrics, type ExerciseMetrics, metricName, unitLabel } from "@/lib/units";

export function MetricBadgesInline({ metrics }: { metrics: ExerciseMetrics }) {
  return (
    <span className="flex flex-wrap justify-end gap-1">
      {activeMetrics(metrics).map((k) => (
        <Badge key={k}>
          {k === "reps" ? "reps" : k === "custom" ? metricName(metrics, k) : unitLabel(metrics, k)}
        </Badge>
      ))}
    </span>
  );
}
