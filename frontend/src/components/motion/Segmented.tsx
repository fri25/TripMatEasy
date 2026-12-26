"use client";

import type { ReactNode } from "react";

/** Choix entre deux ou trois vues : la pastille glisse sous l'option choisie. */
export function Segmented<V extends string>({ value, onChange, options, label, tone = "light", className = "" }: { value: V; onChange: (v: V) => void; options: { value: V; label: ReactNode }[]; label: string; tone?: "light" | "night"; className?: string }) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="tablist" aria-label={label} className={`relative grid auto-cols-fr grid-flow-col rounded-full p-1 ${tone === "night" ? "bg-night/8" : "bg-sand"} ${className}`}>
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-full bg-forest shadow-card transition-transform duration-500 ease-spring"
        style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={`relative flex h-11 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-bold transition-colors duration-300 ${o.value === value ? "text-white" : "text-ink/75"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
