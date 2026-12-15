"use client";

import { Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui";
import { startWorkout } from "@/lib/actions/workouts";

export function StartButton({
  programId,
  label = "Démarrer",
  variant = "primary",
  size = "md",
  className,
}: {
  programId: string | null;
  label?: string;
  variant?: "primary" | "secondary" | "outline";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await startWorkout(programId);
          if (!res.ok) return alert(res.error);
          if (res.data.resumed && !confirm("Tu as déjà une séance en cours. La reprendre ?")) return;
          router.push(`/workout/${res.data.id}`);
        })
      }
    >
      <Play className="h-4 w-4" fill="currentColor" />
      {pending ? "…" : label}
    </Button>
  );
}
