"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui";
import { restoreExercise } from "@/lib/actions/exercises";

export function RestoreButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      className="mb-4"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await restoreExercise(id);
          router.refresh();
        })
      }
    >
      Restaurer cet exercice
    </Button>
  );
}
