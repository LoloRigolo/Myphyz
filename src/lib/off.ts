import "server-only";
import { microsFromOff } from "./micros";
import type { FoodInput } from "./validation";

/**
 * Client Open Food Facts (https://world.openfoodfacts.org/data).
 * Les appels partent du serveur : User-Agent identifiable comme le demande OFF.
 */
const UA = "Myphyz/1.0 (https://myphyz.vercel.app)";
const FIELDS = [
  "code",
  "product_name",
  "product_name_fr",
  "generic_name_fr",
  "brands",
  "nutriments",
  "serving_quantity",
  "serving_size",
  "product_quantity_unit",
  "quantity",
  "image_front_small_url",
].join(",");

export type OffDraft = FoodInput & { barcode: string };

type OffProduct = {
  code?: string;
  product_name?: string;
  product_name_fr?: string;
  generic_name_fr?: string;
  brands?: string | string[];
  nutriments?: Record<string, number | string | undefined>;
  serving_quantity?: number | string;
  serving_size?: string;
  product_quantity_unit?: string;
  quantity?: string;
  image_front_small_url?: string;
};

async function get(url: string) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
    next: { revalidate: 86400 },
  });
  if (!res.ok && res.status !== 404) throw new Error(`OFF ${res.status}`);
  return res.json();
}

const n = (v: unknown) => {
  const x = typeof v === "string" ? Number(v.replace(",", ".")) : typeof v === "number" ? v : NaN;
  return Number.isFinite(x) && x >= 0 ? x : null;
};
const round = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
const clamp = (x: number | null, max: number) => (x === null ? null : Math.min(max, round(x)));

function brandOf(b: OffProduct["brands"]) {
  const first = (Array.isArray(b) ? b[0] : b?.split(",")[0])?.trim();
  // search-a-licious renvoie « xx:Netto »
  return first ? first.replace(/^[a-z]{2}:/, "").slice(0, 60) : null;
}

export function toDraft(p: OffProduct): OffDraft | null {
  const nu = p.nutriments ?? {};
  const name = (p.product_name_fr || p.product_name || p.generic_name_fr || "").trim();
  const barcode = (p.code ?? "").replace(/\D/g, "");
  if (!name || !/^\d{6,14}$/.test(barcode)) return null;

  const kcal = n(nu["energy-kcal_100g"]) ?? (n(nu["energy-kj_100g"]) !== null ? n(nu["energy-kj_100g"])! / 4.184 : null) ?? (n(nu["energy_100g"]) !== null ? n(nu["energy_100g"])! / 4.184 : null);
  const protein = n(nu.proteins_100g);
  const carbs = n(nu.carbohydrates_100g);
  const fat = n(nu.fat_100g);
  // un produit sans valeurs nutritionnelles n'est pas exploitable
  if (kcal === null && protein === null && carbs === null && fat === null) return null;

  const unitRaw = (p.product_quantity_unit ?? p.quantity ?? "").toLowerCase();
  const unit = /\b(ml|cl|l)\b/.test(unitRaw) || unitRaw === "ml" ? "ml" : "g";
  const serving = n(p.serving_quantity);
  const image = p.image_front_small_url?.startsWith("https://") ? p.image_front_small_url : null;

  return {
    name: name.slice(0, 80),
    brand: brandOf(p.brands),
    barcode,
    unit,
    kcal: Math.min(950, Math.round(kcal ?? 0)),
    protein: clamp(protein ?? 0, 100)!,
    carbs: clamp(carbs ?? 0, 100)!,
    fat: clamp(fat ?? 0, 100)!,
    fiber: clamp(n(nu.fiber_100g), 100),
    sugars: clamp(n(nu.sugars_100g), 100),
    salt: clamp(n(nu.salt_100g), 100),
    micros: microsFromOff(nu),
    servingSize: serving && serving <= 5000 ? round(serving) : null,
    servingLabel: serving && p.serving_size ? p.serving_size.trim().slice(0, 30) : null,
    imageUrl: image && image.length <= 500 ? image : null,
    source: "off",
  };
}

export async function offProduct(barcode: string): Promise<OffDraft | null> {
  const j = await get(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?lc=fr&fields=${FIELDS}`);
  if (j?.status !== 1 || !j.product) return null;
  return toDraft({ ...j.product, code: j.product.code ?? barcode });
}

export async function offSearch(q: string): Promise<OffDraft[]> {
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=24&langs=fr&fields=${FIELDS}`;
  const j = await get(url);
  const hits: OffProduct[] = Array.isArray(j?.hits) ? j.hits : [];
  const seen = new Set<string>();
  return hits
    .map(toDraft)
    .filter((d): d is OffDraft => d !== null && !seen.has(d.barcode) && (seen.add(d.barcode), true))
    .slice(0, 20);
}
