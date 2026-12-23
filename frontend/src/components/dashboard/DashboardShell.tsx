"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LogoIcon, LogoutIcon } from "@/components/icons";
import { apiFetch, session } from "@/lib/api";
import { LOAD_ERROR, RETRY, useMe } from "@/lib/dashboard";
import type { User } from "@/lib/types";
import { useRequireAuth } from "@/lib/useSession";

export interface NavItem {
  href: string;
  label: string;
  Icon: (p: { size?: number; className?: string }) => React.ReactElement;
  badge?: number;
}

/**
 * Cadre des espaces de gestion : menu latéral sur PC, onglets défilants sur mobile
 * (les partenaires gèrent souvent depuis leur téléphone). Vérifie le rôle de l'utilisateur.
 */
export function DashboardShell({
  space,
  roles,
  nav,
  top,
  children,
}: {
  space: string;
  roles: User["role"][];
  nav: NavItem[];
  top?: ReactNode;
  children: ReactNode;
}) {
  const ready = useRequireAuth();
  const me = useMe(ready);
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await apiFetch("/auth/logout", { method: "POST" }).catch(() => {});
    session.clear();
    router.replace("/");
  }

  const [netError, setNetError] = useState<string | null>(null);
  useEffect(() => {
    const onError = (e: Event) => setNetError((e as CustomEvent<string>).detail);
    window.addEventListener(LOAD_ERROR, onError);
    return () => window.removeEventListener(LOAD_ERROR, onError);
  }, []);

  const isActive = (href: string) => (href === nav[0].href ? pathname === href : pathname.startsWith(href));

  if (me === false || (me && !roles.includes(me.role))) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-sand p-8 text-center">
        <h1 className="font-display text-2xl font-semibold">Accès réservé</h1>
        <p className="max-w-sm text-sm text-muted">
          L&apos;{space.toLowerCase()} est réservé aux comptes habilités. Connectez-vous avec le numéro enregistré par l&apos;équipe Mission&amp;Séjour.
        </p>
        <div className="flex gap-2">
          <button onClick={logout} className="h-11 rounded-[14px] bg-lagoon px-4 text-sm font-semibold text-white">Changer de compte</button>
          <Link href="/" className="flex h-11 items-center rounded-[14px] bg-white px-4 text-sm font-semibold">Accueil</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-sand lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      {/* Menu latéral (PC) */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 bg-forest px-4 py-6 text-white lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-2 text-white hover:text-white">
          <span className="flex size-[34px] items-center justify-center rounded-[10px] bg-clay"><LogoIcon /></span>
          <span className="flex flex-col leading-tight">
            <span className="font-display text-base font-bold">Mission&amp;Séjour</span>
            <span className="text-[11px] font-semibold tracking-[0.08em] text-mint-ink uppercase">{space}</span>
          </span>
        </Link>
        {top}
        <nav className="flex flex-1 flex-col gap-1">
          {nav.map(({ href, label, Icon, badge }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${isActive(href) ? "bg-white/12 text-white shadow-[inset_3px_0_0_var(--color-sun)] [&>svg]:text-sun" : "text-mint-ink hover:bg-white/8 hover:text-white"}`}
            >
              <Icon size={18} />
              <span className="flex-1">{label}</span>
              {!!badge && <span className="rounded-full bg-clay px-2 py-0.5 text-[11px] text-white">{badge}</span>}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2.5 border-t border-white/10 px-2 pt-4">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold">{me ? me.name ?? me.phone : "…"}</span>
            <span className="text-xs text-mint-ink">{me?.phone}</span>
          </span>
          <button onClick={logout} aria-label="Se déconnecter" className="flex size-9 items-center justify-center rounded-full bg-white/12 text-white">
            <LogoutIcon size={18} />
          </button>
        </div>
      </aside>

      {/* En-tête + onglets (mobile) */}
      <header className="sticky top-0 z-20 flex flex-col gap-3 bg-forest px-4 pt-4 pb-3 text-white lg:hidden">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-[10px] bg-clay"><LogoIcon size={18} /></span>
            <span className="font-display text-base font-bold">{space}</span>
          </span>
          <button onClick={logout} aria-label="Se déconnecter" className="flex size-9 items-center justify-center rounded-full bg-white/12 text-white">
            <LogoutIcon size={18} />
          </button>
        </div>
        {top}
        <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4">
          {nav.map(({ href, label, badge }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold ${isActive(href) ? "bg-sun text-night" : "bg-white/10 text-mint-ink"}`}
            >
              {label}
              {!!badge && <span className="rounded-full bg-clay px-1.5 text-[11px] text-white">{badge}</span>}
            </Link>
          ))}
        </nav>
      </header>

      {/* Le contenu est rendu d'emblée (navigation instantanée) ; l'API vérifie les droits à chaque appel. */}
      <main className="mx-auto w-full max-w-6xl px-4 py-5 lg:px-10 lg:py-10">
        {netError && (
          <div role="alert" className="mb-5 flex items-center justify-between gap-3 rounded-[14px] bg-blush px-4 py-3 text-sm text-clay-dark">
            <span>{netError}</span>
            <button onClick={() => (setNetError(null), window.dispatchEvent(new Event(RETRY)))} className="shrink-0 font-semibold">Réessayer</button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
