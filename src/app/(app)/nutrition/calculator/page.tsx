import { LineChart } from "@/components/charts/charts";
import { TdeeCalculator } from "@/components/nutrition/tdee-calculator";
import { Card } from "@/components/ui";
import { dayKey, dayToDate, shiftDay } from "@/lib/dates";
import { fmt } from "@/lib/nutrition";
import { getProfile, latestWeight, weightSeries } from "@/lib/nutrition-queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Calculateur TDEE" };

const tipFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris" });

export default async function CalculatorPage() {
  const user = await requireUser();
  const today = dayKey();
  const [profile, last, series] = await Promise.all([
    getProfile(user.id),
    latestWeight(user.id),
    weightSeries(user.id, shiftDay(today, -180)),
  ]);
  const currentYear = Number(today.slice(0, 4));

  const initial = {
    sex: profile?.sex ?? "male",
    birthYear: profile?.birthYear ?? currentYear - 25,
    heightCm: profile?.heightCm ?? 178,
    // le poids le plus récent (pesée) l'emporte sur celui du dernier calcul
    weightKg: last?.weightKg ?? profile?.weightKg ?? 75,
    bodyFat: profile?.bodyFat ?? null,
    activity: profile?.activity ?? 1.55,
    weeklyChange: profile?.weeklyChange ?? 0,
    proteinPerKg: profile?.proteinPerKg ?? 2,
    fatPct: profile?.fatPct ?? 25,
  } as const;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase leading-none">Calculateur TDEE</h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Ta dépense calorique du jour, puis tes objectifs de calories et de macros selon ton objectif. Ils s&apos;affichent dans ton journal.
        </p>
      </div>
      <TdeeCalculator initial={{ ...initial }} currentYear={currentYear} saved={Boolean(profile)} />
      {series.length >= 2 && (
        <Card className="p-4">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold uppercase leading-none">Poids</h2>
            <p className="text-sm text-muted tabular">
              {fmt(series[0].weightKg, 1)} → <span className="font-semibold text-fg">{fmt(series.at(-1)!.weightKg, 1)} kg</span>
            </p>
          </div>
          <LineChart
            ariaLabel="Évolution du poids"
            unit={{ factor: 1, suffix: "kg" }}
            points={series.map((w) => ({
              key: w.day,
              x: dayToDate(w.day).getTime(),
              y: w.weightKg,
              value: `${fmt(w.weightKg, 1)} kg`,
              label: tipFmt.format(dayToDate(w.day)),
            }))}
          />
        </Card>
      )}
    </div>
  );
}
