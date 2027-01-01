"use client";

import { MenuManager } from "@/components/dashboard/MenuManager";
import { isHotel, usePartner } from "../PartnerContext";

/** Menu et prix (CDC 4.3.2). */
export default function MenuPage() {
  const { current, pfetch } = usePartner();
  return <MenuManager key={current?.id} ready={!!current} hotel={isHotel(current)} pfetch={pfetch} />;
}
