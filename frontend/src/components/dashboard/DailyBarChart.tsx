"use client";

import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";

export interface DailyPoint {
  date: string;
  revenue: number;
  commission: number;
}

const shortDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const longDay = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

/** Arrondit le maximum de l'axe à une valeur lisible (1, 2 ou 5 × 10^n). */
function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((m) => m * p).find((m) => m >= v) ?? v;
}

/**
 * Encaissements par jour : une seule série (pas de légende), barres fines arrondies
 * côté valeur, grille discrète, info-bulle au survol ou au focus clavier, vue tableau.
 */
export function DailyBarChart({ data }: { data: DailyPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(320, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [asTable]);

  const H = 220;
  const pad = { top: 12, right: 8, bottom: 26, left: 44 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const max = niceMax(Math.max(...data.map((d) => d.revenue)));
  const slot = innerW / Math.max(1, data.length);
  const barW = Math.min(24, slot - 2);
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;
  const ticks = [0, max / 2, max];
  // Une étiquette par semaine, plus la dernière date si elle ne touche pas la précédente
  const every = W < 560 ? 14 : 7;
  const labelled = (i: number) => i % every === 0 || (i === data.length - 1 && i % every >= every / 2);
  const total = data.reduce((s, d) => s + d.revenue, 0);
  const point = hover !== null ? data[hover] : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          <span className="font-semibold text-ink">{money(total)} FCFA</span> encaissés sur {data.length} jours
        </p>
        <button onClick={() => setAsTable((t) => !t)} className="press h-11 shrink-0 rounded-full px-3 text-[14px] font-bold text-clay">
          {asTable ? "Voir le graphique" : "Voir le tableau"}
        </button>
      </div>

      {asTable ? (
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted"><th className="py-1.5 font-medium">Jour</th><th className="py-1.5 text-right font-medium">Encaissé</th><th className="py-1.5 text-right font-medium">Commission</th></tr></thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.date} className="border-t border-line">
                  <td className="py-1.5">{shortDay.format(new Date(d.date))}</td>
                  <td className="py-1.5 text-right tabular-nums">{money(d.revenue)}</td>
                  <td className="py-1.5 text-right text-muted tabular-nums">{money(d.commission)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative" ref={box}>
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label={`Encaissements quotidiens, total ${money(total)} FCFA`} onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} />
                <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-muted)">{compact.format(t)}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = pad.left + i * slot + (slot - barW) / 2;
              const h = d.revenue > 0 ? Math.max(2, innerH - (y(d.revenue) - pad.top)) : 0;
              const top = pad.top + innerH - h;
              const r = Math.min(4, h, barW / 2);
              return (
                <g key={d.date}>
                  {/* Zone de survol plus large que la barre */}
                  <rect
                    x={pad.left + i * slot}
                    y={pad.top}
                    width={slot}
                    height={innerH}
                    fill={hover === i ? "rgb(20 56 43 / 0.06)" : "transparent"}
                    tabIndex={0}
                    aria-label={`${longDay.format(new Date(d.date))} : ${money(d.revenue)} FCFA`}
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    className="outline-none"
                  />
                  {h > 0 && (
                    <path
                      pointerEvents="none"
                      className="[transform-box:fill-box] origin-bottom transition-[fill] duration-200"
                      style={{ animation: `tz-grow 0.6s var(--ease-soft) ${i * 14}ms both` }}
                      fill={hover === null || hover === i ? "var(--color-forest)" : "rgb(20 56 43 / 0.55)"}
                      d={`M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${top + h} Z`}
                    />
                  )}
                  {labelled(i) && (
                    <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--color-muted)">{shortDay.format(new Date(d.date))}</text>
                  )}
                </g>
              );
            })}
            <line x1={pad.left} x2={W - pad.right} y1={pad.top + innerH} y2={pad.top + innerH} stroke="var(--color-sand-deep)" strokeWidth={1} />
          </svg>
          {point && hover !== null && (
            <div
              role="status"
              className="pointer-events-none absolute top-0 z-10 flex -translate-x-1/2 flex-col gap-0.5 rounded-xl bg-ink px-3 py-2 text-xs whitespace-nowrap text-white shadow-float"
              style={{ left: `${((pad.left + hover * slot + slot / 2) / W) * 100}%` }}
            >
              <span className="font-semibold capitalize">{longDay.format(new Date(point.date))}</span>
              <span>Encaissé : {money(point.revenue)} FCFA</span>
              <span className="text-mint-ink">Commission : {money(point.commission)} FCFA</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
