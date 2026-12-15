"use client";

import { Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui";
import { seedDefaultExercises } from "@/lib/actions/exercises";

export function SeedButton({ variant = "secondary" }: { variant?: "primary" | "secondary" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant={variant}
      disabled={pending}
      onClick={() =>
        start(async () => {
          await seedDefaultExercises();
          router.refresh();
        })
      }
    >
      <Sparkles className="h-4 w-4" />
      {pending ? "Ajout…" : "Ajouter les exos de base"}
    </Button>
  );
}
