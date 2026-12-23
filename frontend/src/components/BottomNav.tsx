"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookingsIcon, ChatIcon, HomeIcon, PinIcon, ReceiptIcon } from "./icons";

const TABS = [
  { href: "/", label: "Accueil", Icon: HomeIcon },
  { href: "/vodun-days", label: "Autour", Icon: PinIcon },
  { href: "/reservations", label: "Réservations", Icon: BookingsIcon },
  { href: "/recus", label: "Reçus", Icon: ReceiptIcon },
  { href: "/aide", label: "Aide", Icon: ChatIcon },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="sticky bottom-0 z-10 mt-auto flex justify-around border-t border-line bg-cream/95 px-1 pt-1.5 pb-[max(14px,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
      {TABS.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 min-w-[64px] flex-col items-center justify-center gap-[3px] text-[11px] ${active ? "font-bold text-forest" : "font-semibold text-muted"}`}
          >
            <span className={`flex rounded-full px-4 py-1 ${active ? "bg-forest text-clay-light" : ""}`}>
              <Icon />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
