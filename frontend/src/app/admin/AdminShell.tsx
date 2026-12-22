"use client";

import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { BagIcon, DashboardIcon, PinIcon, SettingsIcon, StarIcon, StoreIcon, TransferIcon, WalletIcon } from "@/components/icons";

const NAV = [
  { href: "/admin", label: "Vue d'ensemble", Icon: DashboardIcon },
  { href: "/admin/festival", label: "Festival (Vodun Days)", Icon: BagIcon },
  { href: "/admin/partenaires", label: "Partenaires", Icon: StoreIcon },
  { href: "/admin/terrain", label: "Inscription terrain", Icon: PinIcon },
  { href: "/admin/transactions", label: "Transactions", Icon: WalletIcon },
  { href: "/admin/reversements", label: "Reversements", Icon: TransferIcon },
  { href: "/admin/avis", label: "Avis", Icon: StarIcon },
  { href: "/admin/lieux", label: "Lieux (Vodun Days)", Icon: PinIcon },
  { href: "/admin/parametres", label: "Paramètres", Icon: SettingsIcon },
];

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <DashboardShell space="Back-office" roles={["admin"]} nav={NAV}>
      {children}
    </DashboardShell>
  );
}
