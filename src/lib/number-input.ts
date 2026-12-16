/**
 * Saisie numérique tolérante (mobile, clavier FR) : « 12,5 », « 12.5 » et, pour les durées, « 1:30 ».
 */

/** Valeur → texte affiché dans le champ (virgule décimale, 3 décimales max). */
export function formatNumberInput(v: number | null | undefined) {
  if (v === null || v === undefined) return "";
  return String(Math.round(v * 1000) / 1000).replace(".", ",");
}

/**
 * Texte saisi → valeur. Avec `clock`, « m:ss » est accepté : rendu en secondes (clock="s")
 * ou en minutes décimales (clock="min"). Renvoie null si vide ou illisible.
 */
export function parseNumberInput(t: string, clock: "s" | "min" | false = false): number | null {
  const s = t.trim();
  if (!s) return null;
  if (clock && s.includes(":")) {
    const [m, sec] = s.split(":");
    const total = (Number(m) || 0) * 60 + (Number((sec || "0").replace(",", ".")) || 0);
    return clock === "min" ? total / 60 : total;
  }
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
