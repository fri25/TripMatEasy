import type { Metadata } from "next";
import { PartnerShell } from "./PartnerShell";

export const metadata: Metadata = { title: { default: "Espace partenaire", template: "%s · Espace partenaire" } };

/** Espace partenaire (CDC 4.3) : hôtels, restaurants, maquis. */
export default function PartnerLayout({ children }: LayoutProps<"/partenaire">) {
  return <PartnerShell>{children}</PartnerShell>;
}
