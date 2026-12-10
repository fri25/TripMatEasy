"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookingsIcon, ChatIcon, HomeIcon, ReceiptIcon } from "./icons";

const TABS = [
  { href: "/", label: "Accueil", Icon: HomeIcon },
  { href: "/reservations", label: "Réservations", Icon: BookingsIcon },
  { href: "/recus", label: "Reçus", Icon: ReceiptIcon },
  { href: "/aide", label: "Aide", Icon: ChatIcon },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="sticky bottom-0 z-10 mt-auto flex lg:hidden justify-around border-t border-line bg-white px-2 pt-1.5 pb-[max(14px,env(safe-area-inset-bottom))]">
      {TABS.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 min-w-[72px] flex-col items-center justify-center gap-[3px] text-[11px] ${active ? "font-semibold text-forest" : "text-muted"}`}
          >
            <span className={`flex rounded-xl px-4 py-1 ${active ? "bg-mint" : ""}`}>
              <Icon />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
