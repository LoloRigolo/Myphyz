"use client";

import { Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui";
import { copyProgramFrom } from "@/lib/actions/programs";

export function CopyProgramButton({ programId }: { programId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await copyProgramFrom(programId);
          if (!res.ok) return alert(res.error);
          router.push(`/programs/${res.data.id}`);
        })
      }
    >
      <Copy className="h-3.5 w-3.5" /> {pending ? "Copie…" : "Copier"}
    </Button>
  );
}
