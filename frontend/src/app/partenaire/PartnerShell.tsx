"use client";

import type { ReactNode } from "react";
import { DashboardShell, type NavItem } from "@/components/dashboard/DashboardShell";
import { BagIcon, BookingsIcon, BedIcon, DashboardIcon, ForkIcon, StoreIcon, WalletIcon } from "@/components/icons";
import { PARTNER_TYPE } from "@/lib/labels";
import { isHotel, PartnerProvider, usePartner } from "./PartnerContext";

export function PartnerShell({ children }: { children: ReactNode }) {
  return (
    <PartnerProvider>
      <Shell>{children}</Shell>
    </PartnerProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { current } = usePartner();
  const hotel = isHotel(current);

  const nav: NavItem[] = [
    { href: "/partenaire", label: "Tableau de bord", Icon: DashboardIcon },
    ...(hotel
      ? [
          { href: "/partenaire/reservations", label: "Réservations", Icon: BookingsIcon },
          { href: "/partenaire/chambres", label: "Chambres et calendrier", Icon: BedIcon },
        ]
      : [{ href: "/partenaire/commandes", label: "Commandes", Icon: BagIcon }]),
    { href: "/partenaire/menu", label: hotel ? "Repas" : "Menu", Icon: ForkIcon },
    { href: "/partenaire/paiements", label: "Paiements reçus", Icon: WalletIcon },
    { href: "/partenaire/fiche", label: "Ma fiche", Icon: StoreIcon },
  ];

  return (
    <DashboardShell space="Espace partenaire" roles={["partner", "admin"]} nav={nav} top={<EstablishmentSwitcher />}>
      {current?.status === "pending" && (
        <p className="mb-5 rounded-[14px] bg-[#FCEBC8] px-4 py-3 text-sm text-[#7A4B00]">
          <strong>En attente de vérification :</strong> votre établissement sera visible des agents après la visite de l&apos;équipe.
        </p>
      )}
      {current?.status === "suspended" && (
        <p className="mb-5 rounded-[14px] bg-blush px-4 py-3 text-sm text-clay-dark">
          <strong>Établissement suspendu :</strong> contactez l&apos;équipe Mission&amp;Séjour sur WhatsApp.
        </p>
      )}
      {children}
    </DashboardShell>
  );
}

/** Choix de l'établissement quand le propriétaire en a plusieurs. */
function EstablishmentSwitcher() {
  const { establishments, current, select } = usePartner();
  if (establishments.length < 2) {
    return current ? <p className="px-2 text-sm text-mint-ink">{current.name}</p> : null;
  }
  return (
    <label className="flex flex-col gap-1 lg:px-2">
      <span className="sr-only">Établissement</span>
      <select
        value={current?.id ?? ""}
        onChange={(e) => select(Number(e.target.value))}
        className="h-10 w-full truncate rounded-xl border border-white/15 bg-white/10 px-3 text-[13px] font-semibold text-white outline-none [&>option]:text-ink"
      >
        {establishments.map((e) => (
          <option key={e.id} value={e.id}>
            {e.name} ({PARTNER_TYPE[e.type].toLowerCase()})
          </option>
        ))}
      </select>
    </label>
  );
}
