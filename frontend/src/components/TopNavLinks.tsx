"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DEFAULT_CITY, useRememberedCity } from "@/lib/city";

const links = (city: string) => [
  { href: "/vodun-days", match: "/vodun-days", label: "Autour de moi" },
  { href: `/hotels?city=${city}`, match: "/hotels", label: "Hôtels" },
  { href: `/restaurants?city=${city}`, match: "/restaurants", label: "Restos et maquis" },
  { href: "/reservations", match: "/reservations", label: "Mes commandes" },
  { href: "/recus", match: "/recus", label: "Reçus" },
  { href: "/aide", match: "/aide", label: "Aide" },
];

export function NavLinks({ pathname, city = DEFAULT_CITY }: { pathname: string; city?: string }) {
  return (
    <nav className="flex flex-1 items-center gap-0.5">
      {links(city).map((l) => {
        const active = pathname.startsWith(l.match);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            style={active ? { viewTransitionName: "tz-toppill" } : undefined}
            className={`press rounded-full px-4 py-2.5 text-sm font-bold whitespace-nowrap ${active ? "bg-forest text-white hover:text-white" : "text-ink/75 hover:bg-forest/8 hover:text-forest"}`}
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
