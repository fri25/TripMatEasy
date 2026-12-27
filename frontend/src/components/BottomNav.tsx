"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/lang";
import { BookingsIcon, ChatIcon, HomeIcon, PinIcon, ReceiptIcon } from "./icons";
import { BACK, FORWARD } from "./motion/Screen";

const TABS = [
  { href: "/", label: "Accueil", en: "Home", Icon: HomeIcon },
  { href: "/vodun-days", label: "Autour", en: "Nearby", Icon: PinIcon },
  { href: "/reservations", label: "Commandes", en: "Orders", Icon: BookingsIcon },
  { href: "/recus", label: "Reçus", en: "Receipts", Icon: ReceiptIcon },
  { href: "/aide", label: "Aide", en: "Help", Icon: ChatIcon },
];

/**
 * Barre du bas, flottante. La page glisse dans le sens de l'onglet choisi et la pastille
 * passe d'un onglet à l'autre (view-transition-name, voir motion.css). Un fondu crème, de la couleur
 * de la page (--page), la sépare du texte qui défile dessous ; elle occupe sa propre place en bas de
 * page et ne masque rien.
 */
export function BottomNav() {
  const pathname = usePathname();
  const t = useT();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const current = TABS.findIndex((tab) => isActive(tab.href));

  return (
    <div className="pointer-events-none sticky bottom-0 z-20 mt-auto bg-[linear-gradient(to_top,var(--page,var(--color-sand))_55%,transparent)] px-3 pt-10 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
      <nav style={{ viewTransitionName: "tz-nav" }} className="pointer-events-auto mx-auto flex max-w-[430px] justify-around rounded-[28px] bg-white px-1.5 py-1.5 shadow-lift ring-1 ring-line">
        {TABS.map(({ href, label, en, Icon }, i) => {
          const active = i === current;
          return (
            <Link
              key={href}
              href={href}
              transitionTypes={i < current ? BACK : FORWARD}
              aria-current={active ? "page" : undefined}
              className={`press flex min-h-[52px] min-w-0 flex-auto flex-col items-center justify-center gap-[3px] text-sm ${active ? "font-bold text-forest" : "font-semibold text-muted"}`}
            >
              <span style={active ? { viewTransitionName: "tz-pill" } : undefined} className={`flex rounded-full px-4 py-1 ${active ? "bg-forest text-clay-light" : ""}`}>
                <Icon />
              </span>
              {t(label, en)}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
