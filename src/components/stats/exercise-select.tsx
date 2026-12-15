"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui";

export function ExerciseSelect({ options, value }: { options: { id: string; name: string }[]; value: string | null }) {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <Select
      aria-label="Exercice"
      value={value ?? ""}
      onChange={(e) => {
        const next = new URLSearchParams(params);
        if (e.target.value) next.set("exercise", e.target.value);
        else next.delete("exercise");
        router.push(`/stats?${next.toString()}`, { scroll: false });
      }}
      className="sm:max-w-xs"
    >
      <option value="">Choisir un exercice…</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </Select>
  );
}
