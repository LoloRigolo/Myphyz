"use client";

import { useEffect, useRef, useState } from "react";
import { formatVolume } from "@/lib/metrics";

/* Couleurs : variables --color-chart-* de src/styles/theme.css.
   La couleur vive de la marque sert uniquement à mettre en avant la période en cours / les records. */
const MARK = "var(--color-chart-mark)";
const MARK_HOVER = "var(--color-chart-mark-hover)";
const HIGHLIGHT = "var(--color-chart-highlight)";
const SURFACE = "var(--color-surface)";
const GRID = "var(--color-chart-grid)";
const AXIS_TEXT = "var(--color-chart-axis)";

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

function niceStep(raw: number) {
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
}

/** Graduations « rondes » : 0, 5, 10… */
function niceTicks(max: number, count = 3) {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return ticks;
}

function compact(n: number) {
  return new Intl.NumberFormat("fr-FR", { notation: n >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n);
}

type Tip = { x: number; y: number; value: string; label: string };

function Tooltip({ tip, width }: { tip: Tip | null; width: number }) {
  if (!tip) return null;
  const left = Math.min(Math.max(tip.x, 70), width - 70);
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-center shadow-xl"
      style={{ left, top: tip.y - 8 }}
    >
      <p className="font-display text-lg font-bold leading-none tabular text-fg">{tip.value}</p>
      <p className="mt-0.5 whitespace-nowrap text-[11px] text-muted">{tip.label}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export type ColumnDatum = { key: string; axisLabel: string; tipLabel: string; value: number; highlight?: boolean };

export type ValueKind = { kind: "count"; one: string; many: string } | { kind: "kg" };

export function ColumnChart({
  data,
  valueKind,
  height = 180,
  ariaLabel,
}: {
  data: ColumnDatum[];
  valueKind: ValueKind;
  height?: number;
  ariaLabel: string;
}) {
  const format = (n: number) => {
    if (valueKind.kind === "kg") {
      const v = formatVolume(n);
      return `${v.value} ${v.unit}`;
    }
    return `${n} ${n > 1 ? valueKind.many : valueKind.one}`;
  };
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const padL = 32;
  const padB = 22;
  const padT = 8;
  const plotW = Math.max(0, width - padL);
  const plotH = height - padB - padT;
  const ticks = niceTicks(Math.max(...data.map((d) => d.value), 0));
  const top = ticks.at(-1) || 1;
  const slot = data.length ? plotW / data.length : 0;
  const gap = 2;
  const barW = Math.max(2, Math.min(28, slot * 0.7));
  const y = (v: number) => padT + plotH - (v / top) * plotH;
  // n'afficher qu'une étiquette d'axe sur k pour éviter les collisions
  const every = Math.max(1, Math.ceil(44 / Math.max(slot, 1)));

  const tip: Tip | null =
    hover !== null && data[hover]
      ? {
          x: padL + slot * hover + slot / 2,
          y: y(data[hover].value),
          value: format(data[hover].value),
          label: data[hover].tipLabel,
        }
      : null;

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel} onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={width} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} strokeDasharray={t === 0 ? undefined : "2 4"} />
              <text x={padL - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill={AXIS_TEXT} className="tabular">
                {compact(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = padL + slot * i + slot / 2;
            const h = Math.max(0, padT + plotH - y(d.value) - (d.value > 0 ? 0 : 0));
            const r = Math.min(4, barW / 2, h);
            const x0 = cx - barW / 2;
            const yTop = padT + plotH - h;
            const fill = d.highlight ? HIGHLIGHT : hover === i ? MARK_HOVER : MARK;
            return (
              <g
                key={d.key}
                tabIndex={0}
                role="graphics-symbol"
                aria-label={`${d.tipLabel} : ${format(d.value)}`}
                onPointerEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="outline-none"
              >
                {/* zone de survol : toute la colonne */}
                <rect x={padL + slot * i} y={padT} width={slot} height={plotH} fill="transparent" />
                {h > 0 && (
                  <path
                    d={`M${x0},${padT + plotH - gap / 2} V${yTop + r} Q${x0},${yTop} ${x0 + r},${yTop} H${x0 + barW - r} Q${x0 + barW},${yTop} ${x0 + barW},${yTop + r} V${padT + plotH - gap / 2} Z`}
                    fill={fill}
                  />
                )}
                {i % every === (data.length - 1) % every && (
                  <text
                    x={cx + 22 > width ? width : cx}
                    y={height - 6}
                    textAnchor={cx + 22 > width ? "end" : "middle"}
                    fontSize={10}
                    fill={AXIS_TEXT}
                  >
                    {d.axisLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      <Tooltip tip={tip} width={width} />
    </div>
  );
}

/* ------------------------------------------------------------------ */

export type LinePoint = { key: string; x: number; y: number; value: string; label: string; best?: boolean };

export function LineChart({
  points: rawPoints,
  height = 220,
  ariaLabel,
  unit = { factor: 1, suffix: "" },
}: {
  points: LinePoint[];
  height?: number;
  ariaLabel: string;
  /** y est en unité de base ; l'axe est gradué en y × factor (ex. kg → lb) */
  unit?: { factor: number; suffix: string };
}) {
  const points = rawPoints.map((p) => ({ ...p, y: p.y * unit.factor }));
  const formatAxis = (n: number) => `${compact(n)}${unit.suffix ? ` ${unit.suffix}` : ""}`;
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const padL = 52;
  const padR = 12;
  const padT = 16;
  const padB = 22;
  const plotW = Math.max(0, width - padL - padR);
  const plotH = height - padT - padB;

  const ys = points.map((p) => p.y);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = maxY - minY || Math.max(1, Math.abs(maxY) * 0.1);
  const step = niceStep((span * 1.4) / 3);
  const lo = Math.max(0, Math.floor((minY - span * 0.2) / step) * step);
  const hi = Math.ceil((maxY + span * 0.1) / step) * step;
  const yTicks: number[] = [];
  for (let v = lo; v <= hi + step / 1000; v += step) yTicks.push(Math.round(v * 1000) / 1000);
  const xs = points.map((p) => p.x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const sx = (x: number) => padL + (maxX === minX ? plotW / 2 : ((x - minX) / (maxX - minX)) * plotW);
  const sy = (v: number) => padT + plotH - ((v - lo) / (hi - lo || 1)) * plotH;
  const path = points.map((p, i) => `${i ? "L" : "M"}${sx(p.x)},${sy(p.y)}`).join(" ");
  const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });

  function nearest(px: number) {
    let best = 0;
    let d = Infinity;
    points.forEach((p, i) => {
      const dd = Math.abs(sx(p.x) - px);
      if (dd < d) {
        d = dd;
        best = i;
      }
    });
    return best;
  }

  const h = hover !== null ? points[hover] : null;
  const last = points.at(-1);

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && points.length > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          className="outline-none touch-pan-y"
          onPointerMove={(e) => setHover(nearest(e.clientX - e.currentTarget.getBoundingClientRect().left))}
          onPointerLeave={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") setHover((v) => Math.min(points.length - 1, (v ?? -1) + 1));
            if (e.key === "ArrowLeft") setHover((v) => Math.max(0, (v ?? points.length) - 1));
          }}
          onBlur={() => setHover(null)}
        >
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={sy(t)} y2={sy(t)} stroke={GRID} strokeDasharray="2 4" />
              <text x={padL - 6} y={sy(t)} dy="0.32em" textAnchor="end" fontSize={10} fill={AXIS_TEXT}>
                {formatAxis(t)}
              </text>
            </g>
          ))}
          <text x={padL} y={height - 6} fontSize={10} fill={AXIS_TEXT}>
            {dateFmt.format(minX)}
          </text>
          {maxX !== minX && (
            <text x={width - padR} y={height - 6} fontSize={10} fill={AXIS_TEXT} textAnchor="end">
              {dateFmt.format(maxX)}
            </text>
          )}
          {h && <line x1={sx(h.x)} x2={sx(h.x)} y1={padT} y2={padT + plotH} stroke={AXIS_TEXT} strokeWidth={1} />}
          <path d={path} fill="none" stroke={MARK} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) =>
            p.best || i === hover || i === points.length - 1 || points.length <= 12 ? (
              <circle
                key={p.key}
                cx={sx(p.x)}
                cy={sy(p.y)}
                r={i === hover ? 5.5 : 4}
                fill={p.best ? HIGHLIGHT : MARK}
                stroke={SURFACE}
                strokeWidth={2}
              />
            ) : null,
          )}
        </svg>
      )}
      {h ? (
        <Tooltip tip={{ x: sx(h.x), y: sy(h.y), value: h.value, label: h.label }} width={width} />
      ) : (
        last &&
        width > 0 && (
          <div
            className="pointer-events-none absolute -translate-y-full rounded-md px-1.5 text-xs font-semibold text-fg tabular"
            style={{ right: padR, top: sy(last.y) - 6 }}
          >
            {last.value}
          </div>
        )
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** Barres horizontales (une seule série) avec la valeur au bout. */
export function BarList({ rows, format = (n: number) => String(n) }: { rows: { label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3 text-sm">
          <span className="truncate text-muted">{r.label}</span>
          <span className="h-3 overflow-hidden">
            <span
              className="block h-full rounded-r-[4px]"
              style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: MARK }}
              title={`${r.label} : ${format(r.value)}`}
            />
          </span>
          <span className="text-right tabular text-fg">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}
