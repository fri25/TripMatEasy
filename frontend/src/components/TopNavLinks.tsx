"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DEFAULT_CITY, useRememberedCity } from "@/lib/city";

const links = (city: string) => [
  { href: `/hotels?city=${city}`, match: "/hotels", label: "Hôtels" },
  { href: `/restaurants?city=${city}`, match: "/restaurants", label: "Restos et maquis" },
  { href: "/reservations", match: "/reservations", label: "Réservations" },
  { href: "/recus", match: "/recus", label: "Reçus" },
  { href: "/aide", match: "/aide", label: "Aide" },
];

export function NavLinks({ pathname, city = DEFAULT_CITY }: { pathname: string; city?: string }) {
  return (
    <nav className="flex flex-1 items-center gap-1">
      {links(city).map((l) => {
        const active = pathname.startsWith(l.match);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${active ? "bg-white/12 text-white" : "text-mint-ink hover:bg-white/8 hover:text-white"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function ActiveNavLinks() {
  return <NavLinks pathname={usePathname()} city={useRememberedCity()} />;
}
