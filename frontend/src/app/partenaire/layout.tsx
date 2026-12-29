import type { Metadata } from "next";
import { PartnerShell } from "./PartnerShell";
import { PRIVATE_PAGE } from "@/lib/seo";

export const metadata: Metadata = { title: { default: "Espace partenaire", template: "%s · Espace partenaire" }, robots: PRIVATE_PAGE };

/** Espace partenaire (CDC 4.3) : hôtels, restaurants, maquis. */
export default function PartnerLayout({ children }: LayoutProps<"/partenaire">) {
  return <PartnerShell>{children}</PartnerShell>;
}
