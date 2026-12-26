import Link from "next/link";
import { Suspense } from "react";
import { GroupIcon, UserIcon } from "./icons";
import { Logo } from "./Logo";
import { ActiveNavLinks, NavLinks } from "./TopNavLinks";

/**
 * Barre de navigation PC (remplace la barre du bas à partir de lg).
 * Le lien actif dépend de l'URL : il est calculé dans un îlot client sous Suspense,
 * pour que la barre fasse partie de la coquille statique prérendue.
 */
export function TopNav() {
  return (
    <header style={{ viewTransitionName: "tz-topnav" }} className="sticky top-0 z-30 hidden border-b border-line bg-cream/95 text-ink backdrop-blur-md lg:block">
      <div className="mx-auto flex h-[76px] max-w-6xl items-center gap-8 px-8">
        <Link href="/" aria-label="Tripizi, accueil" className="logo-draw flex items-center">
          <Logo draw="haut" className="h-11 w-auto" />
        </Link>

        <Suspense fallback={<NavLinks pathname="" />}>
          <ActiveNavLinks />
        </Suspense>

        <Link href="/structure/missions/nouvelle" className="press flex h-11 items-center gap-2 rounded-full border-2 border-forest/15 px-4 text-sm font-bold text-forest hover:border-forest/40 hover:text-forest">
          <GroupIcon size={18} />
          Réservation de groupe
        </Link>
        <Link href="/reservations" aria-label="Mon compte" className="press flex size-11 items-center justify-center rounded-full bg-forest text-white hover:text-white">
          <UserIcon />
        </Link>
      </div>
    </header>
  );
}
