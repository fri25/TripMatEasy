import Link from "next/link";
import type { ReactNode } from "react";
import { BackIcon } from "./icons";
import { TopNav } from "./TopNav";

/** Cadre : colonne mobile de 430 px max, pleine largeur sur PC (≥ lg) avec barre de navigation haute. */
export function MobileFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-sand lg:max-w-none">
      <TopNav />
      {children}
    </div>
  );
}

/** Bordure en zigzag, motif de l'en-tête de la maquette. */
export function Zigzag({ className = "" }: { className?: string }) {
  const d = Array.from({ length: 40 }, (_, i) => `L${i * 10 + 10} ${i % 2 ? 14 : 2}`).join(" ");
  return (
    <svg viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden="true" className={`h-3.5 w-full opacity-35 ${className}`}>
      <path d={`M0 14 ${d}`} fill="none" stroke="var(--color-zigzag)" strokeWidth="1.5" />
    </svg>
  );
}

export function BackLink({ href, variant = "light", className = "" }: { href: string; variant?: "light" | "glass"; className?: string }) {
  return (
    <Link
      href={href}
      aria-label="Retour"
      className={`flex size-11 shrink-0 items-center justify-center rounded-full ${variant === "light" ? "bg-white text-ink" : "bg-white/12 text-white"} ${className}`}
    >
      <BackIcon />
    </Link>
  );
}

/** Emplacement photo (couleur sable tant qu'aucune photo n'est fournie). */
export function PhotoSlot({ src, alt, label, className = "", children }: { src?: string; alt: string; label: string; className?: string; children?: ReactNode }) {
  return (
    <div className={`relative flex items-center justify-center overflow-hidden bg-sand-deep text-xs text-muted ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- images déjà compressées côté API (3G)
        <img src={src} alt={alt} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      ) : (
        label
      )}
      {children}
    </div>
  );
}

export function VerifiedBadge({ tone = "white" }: { tone?: "white" | "mint" }) {
  return (
    <span className={`rounded-[10px] px-2.5 py-1.5 text-[11px] font-semibold text-forest ${tone === "white" ? "bg-white" : "bg-mint"}`}>
      ✓ Vérifié sur place
    </span>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between px-5 pt-5 pb-2.5 lg:mx-auto lg:w-full lg:max-w-6xl lg:px-8 lg:pt-10 lg:pb-4">
      <h2 className="font-display text-[17px] font-semibold lg:text-2xl">{children}</h2>
      {action}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="mx-4 rounded-[18px] bg-white p-5 text-center text-sm text-muted lg:mx-auto lg:w-full lg:max-w-6xl">{children}</p>;
}

export function CardSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-2.5 px-4 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-3 lg:gap-5 lg:px-8" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-[18px] bg-white lg:h-64" />
      ))}
    </div>
  );
}

/** Échec de chargement (réseau) : message clair et bouton pour réessayer. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="mx-4 flex flex-col items-center gap-3 rounded-[18px] bg-white p-5 text-center text-sm lg:mx-auto lg:w-full lg:max-w-3xl">
      <span className="text-muted">{message}</span>
      <button onClick={onRetry} className="h-11 rounded-[14px] bg-forest px-5 font-semibold text-white">Réessayer</button>
    </div>
  );
}
