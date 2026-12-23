"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/lang";
import { BookingsIcon, ChatIcon, HomeIcon, PinIcon, ReceiptIcon } from "./icons";

const TABS = [
  { href: "/", label: "Accueil", en: "Home", Icon: HomeIcon },
  { href: "/vodun-days", label: "Autour", en: "Nearby", Icon: PinIcon },
  { href: "/reservations", label: "Commandes", en: "Orders", Icon: BookingsIcon },
  { href: "/recus", label: "Reçus", en: "Receipts", Icon: ReceiptIcon },
  { href: "/aide", label: "Aide", en: "Help", Icon: ChatIcon },
];

export function BottomNav() {
  const pathname = usePathname();
  const t = useT();

  return (
    <nav className="sticky bottom-0 z-10 mt-auto flex justify-around border-t border-line bg-cream/95 px-1 pt-1.5 pb-[max(14px,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
      {TABS.map(({ href, label, en, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 min-w-[64px] flex-col items-center justify-center gap-[3px] text-[12px] ${active ? "font-bold text-forest" : "font-semibold text-muted"}`}
          >
            <span className={`flex rounded-full px-4 py-1 ${active ? "bg-forest text-clay-light" : ""}`}>
              <Icon />
            </span>
            {t(label, en)}
          </Link>
        );
      })}
    </nav>
  );
}
