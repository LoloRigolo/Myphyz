export const TZ = "Europe/Paris";

const dayFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
const shortFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const monthFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, month: "long", year: "numeric" });

export const formatDay = (d: Date) => capitalize(dayFmt.format(d));
export const formatShort = (d: Date) => shortFmt.format(d);
export const formatTime = (d: Date) => timeFmt.format(d);
export const formatMonth = (d: Date) => capitalize(monthFmt.format(d));

export function relativeDay(d: Date, now = new Date()) {
  const days = Math.round((startOfDay(now).getTime() - startOfDay(d).getTime()) / 86_400_000);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return "hier";
  if (days < 7) return `il y a ${days} j`;
  if (days < 30) return `il y a ${Math.floor(days / 7)} sem.`;
  return `le ${formatShort(d)}`;
}

/** Minuit (heure de Paris) du jour de `d`, sous forme de Date UTC. */
export function startOfDay(d: Date) {
  const p = parts(d);
  return zoned(p.year, p.month, p.day);
}

/** Lundi 00:00 (Paris) de la semaine de `d`. */
export function startOfWeek(d: Date) {
  const p = parts(d);
  const dow = (p.weekday + 6) % 7; // lundi = 0
  return zoned(p.year, p.month, p.day - dow);
}

export function addDays(d: Date, n: number) {
  const p = parts(d);
  return zoned(p.year, p.month, p.day + n);
}

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
  hourCycle: "h23",
});
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parts(d: Date) {
  const o: Record<string, string> = {};
  for (const p of partsFmt.formatToParts(d)) o[p.type] = p.value;
  return {
    year: +o.year,
    month: +o.month,
    day: +o.day,
    weekday: WD.indexOf(o.weekday),
    hour: +o.hour,
    minute: +o.minute,
    second: +o.second,
  };
}

/** Date UTC correspondant à y-m-d 00:00 heure de Paris (gère l'heure d'été). */
function zoned(y: number, m: number, d: number) {
  const guess = new Date(Date.UTC(y, m - 1, d));
  const p = parts(guess);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const offset = asUtc - guess.getTime();
  return new Date(guess.getTime() - offset);
}

/** Valeur pour <input type="datetime-local"> en heure de Paris. */
export function toLocalInput(d: Date) {
  const p = parts(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

export function durationMinutes(start: Date, end: Date | null) {
  if (!end) return null;
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
}

export function formatMinutes(min: number) {
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Jour au format YYYY-MM-DD (heure de Paris). */
export function dayKey(d: Date = new Date()) {
  const p = parts(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function isDayKey(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
}

/** Décale un jour YYYY-MM-DD de n jours. */
export function shiftDay(key: string, n: number) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

/** Date (midi, Paris) correspondant à un jour YYYY-MM-DD, pour l'affichage. */
export function dayToDate(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 11));
}
