"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LogoutIcon } from "@/components/icons";
import { Logo, LogoMark } from "@/components/Logo";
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

  // Téléphone : l'onglet de la page ouverte revient au milieu de la barre
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = tabs.current;
    const tab = row?.querySelector<HTMLElement>("[aria-current=page]");
    if (row && tab) row.scrollTo({ left: tab.offsetLeft - row.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
  }, [pathname, me]);

  const isActive = (href: string) => (href === nav[0].href ? pathname === href : pathname.startsWith(href));

  if (me === false || (me && !roles.includes(me.role))) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-sand p-8 text-center">
        <LogoMark className="pop size-16" />
        <h1 className="rise font-display text-[30px]">Accès réservé</h1>
        <p className="rise max-w-sm text-[16px] leading-relaxed text-muted [--i:1]">
          L&apos;{space.toLowerCase()} est réservé aux comptes habilités. Connectez-vous avec le numéro enregistré par l&apos;équipe Tripizi.
        </p>
        <div className="flex gap-2">
          <button onClick={logout} className="press h-12 rounded-full bg-clay px-6 text-[15px] font-bold text-white">Changer de compte</button>
          <Link href="/" className="press flex h-12 items-center rounded-full bg-white px-6 text-[15px] font-bold shadow-card">Accueil</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-sand lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      {/* Menu latéral (PC) */}
      <aside className="sticky top-0 hidden h-dvh bg-weave flex-col gap-6 px-4 py-6 text-white lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-2 text-white hover:text-white">
          <span className="flex flex-col gap-1.5 leading-tight">
            <Logo tone="light" className="h-9 w-auto" />
            <span className="text-[14px] font-bold text-mint-ink">{space}</span>
          </span>
        </Link>
        {top}
        <nav className="flex flex-1 flex-col gap-1">
          {nav.map(({ href, label, Icon, badge }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`press relative flex min-h-11 items-center gap-3 rounded-full px-4 text-[15px] font-bold ${isActive(href) ? "bg-clay text-white hover:text-white" : "text-mint-ink hover:bg-white/8 hover:text-white"}`}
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
          <button onClick={logout} aria-label="Se déconnecter" className="press flex size-11 shrink-0 items-center justify-center rounded-full bg-white/12 text-white">
            <LogoutIcon size={18} />
          </button>
        </div>
      </aside>

      {/* En-tête + onglets (mobile) */}
      <header className="bg-weave sticky top-0 z-20 flex flex-col gap-3 rounded-b-[28px] px-4 pt-4 pb-3.5 text-white shadow-lift lg:hidden">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2.5">
            <LogoMark tone="light" className="size-8" />
            <span className="font-display text-[19px] font-extrabold">{space}</span>
          </span>
          <button onClick={logout} aria-label="Se déconnecter" className="press flex size-11 shrink-0 items-center justify-center rounded-full bg-white/12 text-white">
            <LogoutIcon size={18} />
          </button>
        </div>
        {top}
        <nav ref={tabs} className="nav-hidden-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
          {nav.map(({ href, label, badge }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`press flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] font-bold ${isActive(href) ? "bg-clay text-white hover:text-white" : "bg-white/10 text-mint-ink hover:text-white"}`}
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
          <div role="alert" className="rise mb-5 flex items-center justify-between gap-3 rounded-[22px] bg-blush px-5 py-3 text-[15px] text-clay-dark">
            <span>{netError}</span>
            <button onClick={() => (setNetError(null), window.dispatchEvent(new Event(RETRY)))} className="press h-11 shrink-0 font-bold">Réessayer</button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
