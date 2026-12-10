import type { Metadata } from "next";
import { AdminShell } from "./AdminShell";

export const metadata: Metadata = { title: { default: "Back-office", template: "%s · Back-office" }, robots: { index: false } };

/** Back-office de l'équipe (CDC 4.4). */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
