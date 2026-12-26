"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * Onglets de largeurs libres, qui défilent au doigt : la pastille glisse sous l'onglet choisi
 * et l'onglet revient au centre. Avant la mesure (premier affichage), le fond est sur l'onglet.
 */
export function SlidingTabs<V extends string | number>({ value, onChange, options, label, className = "" }: { value?: V; onChange: (v: V) => void; options: { value: V; label: string }[]; label: string; className?: string }) {
  const row = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number } | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const tab = row.current?.querySelector<HTMLElement>("[aria-selected=true]");
      if (tab) setBox({ x: tab.offsetLeft, y: tab.offsetTop, w: tab.offsetWidth });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [value, options]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const tab = row.current?.querySelector<HTMLElement>("[aria-selected=true]");
    if (tab && row.current) row.current.scrollTo({ left: tab.offsetLeft - (row.current.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
  }, [value]);

  return (
    <div ref={row} role="tablist" aria-label={label} className={`nav-hidden-scrollbar relative flex gap-1.5 overflow-x-auto ${className}`}>
      {box && <span aria-hidden className="absolute top-0 left-0 h-11 rounded-full bg-forest transition-[translate,width] duration-500 ease-spring" style={{ translate: `${box.x}px ${box.y}px`, width: box.w }} />}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={`relative h-11 shrink-0 rounded-full px-5 text-[15px] font-bold transition-colors duration-300 ${on ? `text-white ${box ? "" : "bg-forest"}` : "text-ink/75 hover:text-ink"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
