import { Badge } from "@/components/ui";
import { activeMetrics, type ExerciseMetrics, metricName, unitLabel } from "@/lib/units";

export function MetricBadges({ metrics }: { metrics: ExerciseMetrics }) {
  return (
    <span className="flex flex-wrap gap-1">
      {activeMetrics(metrics).map((k) => (
        <Badge key={k}>
          {k === "reps" ? "reps" : k === "custom" ? metricName(metrics, k) : unitLabel(metrics, k)}
        </Badge>
      ))}
    </span>
  );
}
