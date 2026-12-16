/**
 * Micronutriments d'un aliment (vitamines, minéraux, détail des lipides).
 * Stockés pour 100 g / ml, dans l'unité du nutriment (g, mg ou µg).
 * Fibres, sucres et sel restent des colonnes à part de l'aliment.
 */

export type MicroUnit = "g" | "mg" | "µg";

type Def = {
  label: string;
  unit: MicroUnit;
  /** apport de référence journalier (VNR / AR européens, règlement 1169/2011) */
  ref: number;
  /** « max » : à ne pas dépasser (sel, sucres, saturés) ; sinon objectif à atteindre */
  limit?: boolean;
  /** clé Open Food Facts (valeurs `<clé>_100g`, toujours en grammes) */
  off: string;
};

export const MICRO_GROUPS = [
  {
    id: "vitamins",
    label: "Vitamines",
    items: {
      vitaminA: { label: "Vitamine A", unit: "µg", ref: 800, off: "vitamin-a" },
      vitaminB1: { label: "B1 (thiamine)", unit: "mg", ref: 1.1, off: "vitamin-b1" },
      vitaminB2: { label: "B2 (riboflavine)", unit: "mg", ref: 1.4, off: "vitamin-b2" },
      vitaminB3: { label: "B3 (niacine)", unit: "mg", ref: 16, off: "vitamin-pp" },
      vitaminB5: { label: "B5 (ac. pantothénique)", unit: "mg", ref: 6, off: "pantothenic-acid" },
      vitaminB6: { label: "B6", unit: "mg", ref: 1.4, off: "vitamin-b6" },
      vitaminB9: { label: "B9 (folates)", unit: "µg", ref: 200, off: "vitamin-b9" },
      vitaminB12: { label: "B12", unit: "µg", ref: 2.5, off: "vitamin-b12" },
      vitaminC: { label: "Vitamine C", unit: "mg", ref: 80, off: "vitamin-c" },
      vitaminD: { label: "Vitamine D", unit: "µg", ref: 5, off: "vitamin-d" },
      vitaminE: { label: "Vitamine E", unit: "mg", ref: 12, off: "vitamin-e" },
      vitaminK: { label: "Vitamine K", unit: "µg", ref: 75, off: "vitamin-k" },
    },
  },
  {
    id: "minerals",
    label: "Minéraux",
    items: {
      calcium: { label: "Calcium", unit: "mg", ref: 800, off: "calcium" },
      iron: { label: "Fer", unit: "mg", ref: 14, off: "iron" },
      magnesium: { label: "Magnésium", unit: "mg", ref: 375, off: "magnesium" },
      potassium: { label: "Potassium", unit: "mg", ref: 2000, off: "potassium" },
      zinc: { label: "Zinc", unit: "mg", ref: 10, off: "zinc" },
      phosphorus: { label: "Phosphore", unit: "mg", ref: 700, off: "phosphorus" },
      iodine: { label: "Iode", unit: "µg", ref: 150, off: "iodine" },
      selenium: { label: "Sélénium", unit: "µg", ref: 55, off: "selenium" },
      copper: { label: "Cuivre", unit: "mg", ref: 1, off: "copper" },
      manganese: { label: "Manganèse", unit: "mg", ref: 2, off: "manganese" },
    },
  },
  {
    id: "fats",
    label: "Détail des lipides",
    items: {
      saturatedFat: { label: "Acides gras saturés", unit: "g", ref: 20, limit: true, off: "saturated-fat" },
      omega3: { label: "Oméga-3", unit: "g", ref: 2, off: "omega-3-fat" },
    },
  },
] as const satisfies readonly { id: string; label: string; items: Record<string, Def> }[];

type KeysOf<G> = G extends { items: infer I } ? keyof I & string : never;
export type MicroKey = KeysOf<(typeof MICRO_GROUPS)[number]>;
export type Micros = Partial<Record<MicroKey, number>>;

export const MICROS = Object.fromEntries(MICRO_GROUPS.flatMap((g) => Object.entries(g.items))) as Record<MicroKey, Def>;
export const MICRO_KEYS = Object.keys(MICROS) as MicroKey[];

const PER_GRAM: Record<MicroUnit, number> = { g: 1, mg: 1_000, "µg": 1_000_000 };

/** Plafond par 100 g, pour rattraper une faute de frappe sans gêner les aliments riches. */
export function microMax(key: MicroKey) {
  return 100 * PER_GRAM[MICROS[key].unit];
}

/** Garde les valeurs renseignées (nombres ≥ 0) ; null si aucune. */
export function cleanMicros(m: Partial<Record<string, number | null | undefined>> | null | undefined): Micros | null {
  if (!m) return null;
  const out: Micros = {};
  for (const k of MICRO_KEYS) {
    const v = m[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) out[k] = v;
  }
  return Object.keys(out).length ? out : null;
}

/** Valeur numérique d'une fiche Open Food Facts (« 0,45 » accepté) ; null si vide, illisible ou négative. */
export function offNumber(v: unknown): number | null {
  const x = typeof v === "string" ? (v.trim() ? Number(v.trim().replace(",", ".")) : NaN) : typeof v === "number" ? v : NaN;
  return Number.isFinite(x) && x >= 0 ? x : null;
}

/** Nutriments Open Food Facts (en g pour 100 g) → micros dans l'unité de chaque nutriment. */
export function microsFromOff(nutriments: Record<string, unknown>): Micros | null {
  const out: Record<string, number> = {};
  for (const k of MICRO_KEYS) {
    const g = offNumber(nutriments[`${MICROS[k].off}_100g`]);
    if (g === null) continue;
    const v = g * PER_GRAM[MICROS[k].unit];
    // arrondi à 3 chiffres significatifs, sans dépasser le plafond
    out[k] = Math.min(microMax(k), Number(v.toPrecision(3)));
  }
  return cleanMicros(out);
}

/** Colonnes de base de l'aliment, affichées avec les micros dans le bilan du jour. */
export const BASICS = {
  fiber: { label: "Fibres", unit: "g", ref: 30, off: "fiber" },
  sugars: { label: "Sucres", unit: "g", ref: 90, limit: true, off: "sugars" },
  salt: { label: "Sel", unit: "g", ref: 6, limit: true, off: "salt" },
} as const satisfies Record<string, Def>;
export type BasicKey = keyof typeof BASICS;

export type NutrientKey = MicroKey | BasicKey;
export const NUTRIENTS: Record<NutrientKey, Def> = { ...BASICS, ...MICROS };

export type DayEntry = { quantity: number; micros: Micros | null } & Record<BasicKey, number | null>;

export type NutrientTotal = {
  key: NutrientKey;
  /** quantité ingérée, dans l'unité du nutriment */
  amount: number;
  /** part de l'apport de référence (1 = 100 %) */
  pct: number;
  /** aliments de la journée qui renseignent ce nutriment */
  known: number;
};

/**
 * Total de la journée pour chaque nutriment renseigné par au moins un aliment.
 * `known` / nombre d'aliments dit si le total est complet ou sous-estimé.
 */
export function sumNutrients(entries: DayEntry[]): NutrientTotal[] {
  const totals: NutrientTotal[] = [];
  for (const key of Object.keys(NUTRIENTS) as NutrientKey[]) {
    let amount = 0;
    let known = 0;
    for (const e of entries) {
      const v = key in BASICS ? e[key as BasicKey] : e.micros?.[key as MicroKey];
      if (v === null || v === undefined) continue;
      amount += (v * e.quantity) / 100;
      known++;
    }
    if (known) totals.push({ key, amount, pct: amount / NUTRIENTS[key].ref, known });
  }
  return totals;
}

/** « 12,4 mg », « 850 µg », « 1,2 g » */
export function formatMicro(value: number, unit: MicroUnit) {
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits }).format(value)} ${unit}`;
}
