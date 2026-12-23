import Link from "next/link";
import { Suspense } from "react";
import { GroupIcon, LogoIcon, UserIcon } from "./icons";
import { ActiveNavLinks, NavLinks } from "./TopNavLinks";

/**
 * Barre de navigation PC (remplace la barre du bas à partir de lg).
 * Le lien actif dépend de l'URL : il est calculé dans un îlot client sous Suspense,
 * pour que la barre fasse partie de la coquille statique prérendue.
 */
export function TopNav() {
  return (
    <header className="sticky top-0 z-30 hidden border-b border-white/10 bg-forest text-white lg:block">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-8">
        <Link href="/" className="flex items-center gap-2.5 text-white hover:text-white">
          <span className="flex size-[34px] items-center justify-center rounded-[10px] bg-clay">
            <LogoIcon />
          </span>
          <span className="font-display text-lg font-bold">Mission&amp;Séjour</span>
        </Link>

        <Suspense fallback={<NavLinks pathname="" />}>
          <ActiveNavLinks />
        </Suspense>

        <Link href="/structure/missions/nouvelle" className="flex h-10 items-center gap-2 rounded-xl bg-lagoon px-4 text-sm font-semibold text-white hover:text-white">
          <GroupIcon size={18} />
          Réservation de groupe
        </Link>
        <Link href="/reservations" aria-label="Mon compte" className="flex size-10 items-center justify-center rounded-full bg-white/12 text-white hover:text-white">
          <UserIcon />
        </Link>
      </div>
    </header>
  );
}
