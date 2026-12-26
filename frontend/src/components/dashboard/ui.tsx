import type { ReactNode } from "react";
import type { Tone } from "@/lib/labels";
import { AlertIcon, CheckIcon, CloseIcon } from "../icons";
import { SlidingTabs } from "../motion/SlidingTabs";

/** Badge de statut : couleur réservée, icône ou point, et libellé (jamais la couleur seule). */
const TONES: Record<Tone, [string, ((p: { size?: number; className?: string }) => ReactNode) | null]> = {
  good: ["bg-mint text-forest", CheckIcon],
  warning: ["bg-[#FCEBC8] text-[#7A4B00]", AlertIcon],
  critical: ["bg-blush text-clay-dark", CloseIcon],
  info: ["bg-[#E3ECF5] text-[#1F4266]", null],
  neutral: ["bg-line text-muted", null],
};

export function StatusBadge({ status, map }: { status: string; map: Record<string, [string, Tone]> }) {
  const [label, tone] = map[status] ?? [status, "neutral" as Tone];
  const [cls, Icon] = TONES[tone];
  return (
    <span className={`inline-flex items-center gap-1 rounded-[10px] px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${cls}`}>
      {Icon ? <Icon size={12} className="shrink-0" /> : <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />}
      {label}
    </span>
  );
}

/** Indicateur clé : libellé, valeur, précision facultative. */
export function StatTile({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "critical" | "warning" }) {
  return (
    <div className={`rise flex flex-col gap-1 rounded-[24px] bg-white p-4 shadow-card lg:p-5 ${tone === "critical" ? "ring-2 ring-clay/40" : tone === "warning" ? "ring-2 ring-[#E9B44C]/50" : ""}`}>
      <span className="text-[13px] text-muted">{label}</span>
      <span className="font-display text-[26px] leading-tight font-black tracking-tight text-ink tabular-nums lg:text-[32px]">{value}</span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  );
}

export function Panel({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rise flex flex-col overflow-hidden rounded-[26px] bg-white shadow-card ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 lg:px-6">
          {title && <h2 className="font-display text-[18px] font-extrabold">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 pb-5">
      <div className="flex flex-col gap-1">
        <h1 className="rise font-display text-[28px] lg:text-[40px]">{title}</h1>
        {subtitle && <p className="rise text-[15px] text-muted [--i:1]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" };

export function Button({ variant = "primary", size = "md", className = "", ...rest }: BtnProps) {
  const v = {
    primary: "bg-clay text-white hover:bg-clay-dark",
    secondary: "bg-forest text-white hover:bg-forest-dark",
    ghost: "border-2 border-line bg-white text-ink hover:border-sand-deep",
    danger: "border-2 border-blush bg-white text-clay-dark",
  }[variant];
  const s = size === "sm" ? "h-9 px-3.5 text-[13px] rounded-full" : "h-11 px-5 text-[15px] rounded-full";
  return <button className={`press inline-flex shrink-0 items-center justify-center gap-1.5 font-bold disabled:opacity-50 ${v} ${s} ${className}`} {...rest} />;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls = "h-11 rounded-2xl border-2 border-sand-deep bg-white px-3.5 text-[15px] outline-none transition-colors focus:border-clay";

export function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <SlidingTabs value={value} onChange={onChange} label="Filtrer" options={options.map(([v, label]) => ({ value: v, label }))} className="mb-4 rounded-full bg-white p-1 shadow-card lg:w-fit" />
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-8 text-center text-sm text-muted">{children}</p>;
}

export function Loading() {
  return <div className="skeleton m-4 h-24 rounded-[20px]" aria-busy="true" />;
}

export function Pager({ page, last, onPage }: { page: number; last: number; onPage: (p: number) => void }) {
  if (last <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-3 text-sm">
      <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>Précédent</Button>
      <span className="text-muted">Page {page} / {last}</span>
      <Button size="sm" variant="ghost" disabled={page >= last} onClick={() => onPage(page + 1)}>Suivant</Button>
    </div>
  );
}

/** Tableau : défilement horizontal sur mobile, en-têtes discrets. */
export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-4 py-2.5 font-medium lg:px-5">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0 [&_td]:px-4 [&_td]:py-3 lg:[&_td]:px-5">{children}</tbody>
      </table>
    </div>
  );
}
