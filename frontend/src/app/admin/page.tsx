"use client";

import Link from "next/link";
import { useCallback } from "react";
import { DailyBarChart, type DailyPoint } from "@/components/dashboard/DailyBarChart";
import { Loading, PageTitle, Panel, StatTile } from "@/components/dashboard/ui";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/dashboard";
import { money } from "@/lib/format";

interface Stats {
  period: { from: string; to: string };
  series: DailyPoint[];
  bookings: number;
  orders: number;
  revenue: number;
  commission: number;
  provider_fees: number;
  net_margin: number;
  active_partners: number;
  pending_partners: number;
  failed_payouts: number;
}

/** Vue d'ensemble : réservations, chiffre d'affaires, commissions, partenaires (CDC 4.4.5). */
export default function AdminDashboard() {
  const { data } = useResource(useCallback(() => apiFetch<Stats>("/admin/stats"), []));

  if (!data) return <Loading />;

  return (
    <>
      <PageTitle title="Vue d'ensemble" subtitle="30 derniers jours" />

      {(data.failed_payouts > 0 || data.pending_partners > 0) && (
        <div className="mb-5 flex flex-col gap-2">
          {data.failed_payouts > 0 && (
            <Link href="/admin/reversements?status=failed" className="flex items-center justify-between rounded-[14px] bg-blush px-4 py-3 text-sm text-clay-dark">
              <span><strong>✕ {data.failed_payouts} reversement{data.failed_payouts > 1 ? "s" : ""} en échec</strong> : un partenaire attend son argent.</span>
              <span className="font-semibold">Traiter →</span>
            </Link>
          )}
          {data.pending_partners > 0 && (
            <Link href="/admin/partenaires?status=pending" className="flex items-center justify-between rounded-[14px] bg-[#FCEBC8] px-4 py-3 text-sm text-[#7A4B00]">
              <span><strong>! {data.pending_partners} établissement{data.pending_partners > 1 ? "s" : ""} à vérifier</strong> sur place avant mise en ligne.</span>
              <span className="font-semibold">Voir →</span>
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 pb-6 lg:grid-cols-4">
        <StatTile label="Encaissé" value={`${money(data.revenue)} F`} hint={`${data.bookings} réservations · ${data.orders} commandes`} />
        <StatTile label="Commissions" value={`${money(data.commission)} F`} hint="retenues avant reversement" />
        <StatTile label="Marge nette" value={`${money(data.net_margin)} F`} hint={`après ${money(data.provider_fees)} F de frais agrégateur`} />
        <StatTile label="Partenaires actifs" value={data.active_partners} hint={data.pending_partners ? `${data.pending_partners} en attente` : "tous vérifiés"} />
      </div>

      <Panel title="Encaissements par jour">
        <div className="p-4 lg:p-5">
          <DailyBarChart data={data.series} />
        </div>
      </Panel>
    </>
  );
}
