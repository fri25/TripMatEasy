"use client";

import { useLayoutEffect, useRef } from "react";
import { money } from "@/lib/format";

/** Montant qui défile jusqu'à sa nouvelle valeur (panier, prix du séjour). La valeur exacte est toujours celle de React. */
export function Num({ value, className = "" }: { value: number; className?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);

  useLayoutEffect(() => {
    const node = el.current?.firstChild;
    const from = shown.current;
    if (!node || from === value || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shown.current = value;
      return;
    }
    node.nodeValue = money(from);
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const p = Math.min(1, (now - start) / 420);
      const eased = 1 - (1 - p) ** 3;
      shown.current = Math.round(from + (value - from) * eased);
      node.nodeValue = money(shown.current);
      if (p < 1) frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      node.nodeValue = money(value);
    };
  }, [value]);

  return <span ref={el} className={`tabular-nums ${className}`}>{money(value)}</span>;
}
