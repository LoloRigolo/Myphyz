import { ChevronLeft, ChevronRight, Calculator } from "lucide-react";
import Link from "next/link";
import { ColumnChart } from "@/components/charts/charts";
import { DayLog } from "@/components/nutrition/day-log";
import { MacroMeter, MACROS } from "@/components/nutrition/macro-ui";
import { MicrosButton } from "@/components/nutrition/micros-sheet";
import { WeightCard } from "@/components/nutrition/weight-card";
import { Card, cn, iconButtonClass, LinkButton, ProgressBar } from "@/components/ui";
import { dayKey, dayToDate, isDayKey, shiftDay } from "@/lib/dates";
import { fmt } from "@/lib/nutrition";
import { dayLog, foodLibrary, getProfile, kcalByDay, mealList } from "@/lib/nutrition-queries";
import { db } from "@/db";
import { bodyWeight } from "@/db/schema";
import { and, desc, eq, lt } from "drizzle-orm";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Nutrition" };

const weekdayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "Europe/Paris" });
const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });
const dateYearFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
const shortFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "Europe/Paris" });
const tipFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "short", timeZone: "Europe/Paris" });

export default async function NutritionPage({ searchParams }: PageProps<"/nutrition">) {
  const user = await requireUser();
  const today = dayKey();
  const raw = (await searchParams).day;
  const day = isDayKey(raw) && raw <= today ? raw : today;
  const isToday = day === today;
  const weekFrom = shiftDay(day, -6);

  const [profile, log, foods, meals, week, weights] = await Promise.all([
    getProfile(user.id),
    dayLog(user.id, day),
    foodLibrary(user.id),
    mealList(user.id),
    kcalByDay(user.id, weekFrom, day),
    db
      .select({ day: bodyWeight.day, weightKg: bodyWeight.weightKg })
      .from(bodyWeight)
      .where(and(eq(bodyWeight.userId, user.id), lt(bodyWeight.day, shiftDay(day, 1))))
      .orderBy(desc(bodyWeight.day))
      .limit(2),
  ]);

  const t = log.totals;
  const current = weights[0]?.day === day ? weights[0] : null;
  const previous = current ? (weights[1] ?? null) : (weights[0] ?? null);
  const remaining = profile ? profile.targetKcal - t.kcal : null;
  const kcalPct = profile ? Math.min(1, t.kcal / profile.targetKcal) : 0;
  // Titre court (jour de la semaine), date complète en dessous
  const label = isToday ? "Aujourd'hui" : day === shiftDay(today, -1) ? "Hier" : weekdayFmt.format(dayToDate(day));
  const dateLabel = (day.slice(0, 4) === today.slice(0, 4) ? dateFmt : dateYearFmt).format(dayToDate(day));

  const micros = log.entries.length > 0 && (
    <div className="mt-4 flex justify-end border-t border-line pt-3">
      <MicrosButton nutrients={log.nutrients} entries={log.entries.length} bare={log.entries.filter((e) => !e.food.micros).length} />
    </div>
  );

  const weekData = Array.from({ length: 7 }, (_, i) => {
    const d = shiftDay(weekFrom, i);
    const date = dayToDate(d);
    return {
      key: d,
      axisLabel: shortFmt.format(date).replace(".", ""),
      tipLabel: tipFmt.format(date),
      value: Math.round(week.get(d)?.kcal ?? 0),
      highlight: d === day,
    };
  });
  const loggedDays = weekData.filter((d) => d.value > 0);
  const avg = loggedDays.length ? loggedDays.reduce((s, d) => s + d.value, 0) / loggedDays.length : 0;

  return (
    <div className="space-y-5 pb-16">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/nutrition?day=${shiftDay(day, -1)}`}
          aria-label="Jour précédent"
          className={iconButtonClass({ size: "lg", className: "border border-line" })}
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 text-center">
          <h1 className="heading text-4xl font-bold leading-none first-letter:uppercase">{label}</h1>
          <p className="mt-1 text-sm text-muted">{dateLabel}</p>
          {!isToday && (
            <Link href="/nutrition" className="text-xs text-accent">
              Revenir à aujourd&apos;hui
            </Link>
          )}
        </div>
        <Link
          href={isToday ? "#" : `/nutrition?day=${shiftDay(day, 1)}`}
          aria-label="Jour suivant"
          aria-disabled={isToday}
          className={iconButtonClass({ size: "lg", className: cn("border border-line", isToday && "pointer-events-none opacity-30") })}
        >
          <ChevronRight className="h-5 w-5" />
        </Link>
      </div>

      <Card className="p-5">
        {profile ? (
          <>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-label text-muted">{remaining! >= 0 ? "Restant" : "Au-dessus"}</p>
                <p className={cn("font-display text-6xl font-extrabold leading-none tabular", remaining! < 0 && "text-warn")}>
                  {fmt(Math.abs(remaining!))}
                  <span className="ml-1 text-xl font-semibold text-muted">kcal</span>
                </p>
              </div>
              <p className="text-right text-sm text-muted tabular">
                <span className="font-semibold text-fg">{fmt(t.kcal)}</span> / {fmt(profile.targetKcal)}
                <span className="block text-xs text-faint">mangé / objectif</span>
              </p>
            </div>
            <ProgressBar
              className="mt-4 h-3"
              value={kcalPct}
              tone={remaining! < 0 ? "warn" : "accent"}
              label="Calories"
              max={profile.targetKcal}
              now={Math.round(t.kcal)}
            />
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {MACROS.map((m) => (
                <MacroMeter
                  key={m.key}
                  label={m.label}
                  color={m.color}
                  value={t[m.key]}
                  target={{ protein: profile.targetProtein, carbs: profile.targetCarbs, fat: profile.targetFat }[m.key]}
                />
              ))}
            </div>
            {micros}
          </>
        ) : (
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="font-display text-5xl font-extrabold leading-none tabular">
                {fmt(t.kcal)}
                <span className="ml-1 text-xl font-semibold text-muted">kcal</span>
              </p>
              <p className="mt-2 text-sm text-muted">Calcule ton TDEE pour avoir tes objectifs de calories et de macros.</p>
            </div>
            <LinkButton href="/nutrition/calculator">
              <Calculator className="h-4 w-4" /> Calculer mon TDEE
            </LinkButton>
          </div>
        )}
        {!profile && micros}
      </Card>

      <DayLog day={day} isToday={isToday} entries={log.entries} foods={foods} meals={meals.map(({ id, name, kcal, count }) => ({ id, name, kcal, count }))} />

      <WeightCard key={day + (current?.weightKg ?? "")} day={day} current={current?.weightKg ?? null} previous={previous} />

      <Card className="p-4">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="text-title leading-none">7 derniers jours</h2>
          {avg > 0 && (
            <p className="text-sm text-muted tabular">
              moy. <span className="font-semibold text-fg">{fmt(avg)}</span> kcal
              {profile && <span className="text-faint"> · objectif {fmt(profile.targetKcal)}</span>}
            </p>
          )}
        </div>
        <ColumnChart data={weekData} valueKind={{ kind: "count", one: "kcal", many: "kcal" }} height={160} ariaLabel="Calories des 7 derniers jours" />
      </Card>
    </div>
  );
}
