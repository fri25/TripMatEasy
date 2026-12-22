"use client";

import { useCallback } from "react";
import { Loading, PageTitle, Panel, StatTile, Table } from "@/components/dashboard/ui";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/dashboard";
import { money } from "@/lib/format";
import { TodoBlock } from "../TodoBlock";

interface Day {
  date: string;
  orders: number;
  orders_cancelled: number;
  picked_up: number;
  amount_online: number;
  amount_on_site: number;
  service_fees: number;
  active_vendors: number;
  failed_payments: number;
  failed_payouts: number;
  to_refund: number;
  to_refund_amount: number;
}

interface Festival {
  from: string;
  to: string;
  days: Day[];
  totals: { orders: number; picked_up: number; amount_online: number; amount_on_site: number; service_fees: number; failed_payments: number; failed_payouts: number; to_refund: number };
  now: { vendors_open: number; vendors_total: number; orders_in_progress: number; ready_waiting: number };
}

const dayLabel = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Vodun Days : chiffres jour par jour et cas à traiter. Rafraîchi à chaque visite. */
export default function FestivalDashboard() {
  const { data } = useResource(useCallback(() => apiFetch<Festival>("/admin/festival"), []));
  if (!data) return <Loading />;
  const { totals, now } = data;

  return (
    <>
      <PageTitle title="Festival" subtitle={`Vodun Days · du ${data.from} au ${data.to} (heure du Bénin)`} />

      <TodoBlock />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Vendeurs ouverts" value={`${now.vendors_open} / ${now.vendors_total}`} />
        <StatTile label="Commandes en cours" value={now.orders_in_progress} />
        <StatTile label="Prêtes depuis plus d'1 h" value={now.ready_waiting} tone={now.ready_waiting ? "warning" : undefined} hint="Appeler le vendeur ou le client" />
        <StatTile label="À rembourser" value={totals.to_refund} tone={totals.to_refund ? "critical" : undefined} />
        <StatTile label="Commandes" value={totals.orders} hint={`${totals.picked_up} récupérées`} />
        <StatTile label="Payé en ligne" value={`${money(totals.amount_online)} F`} hint={`dont ${money(totals.service_fees)} F de frais de service`} />
        <StatTile label="Payé sur place" value={`${money(totals.amount_on_site)} F`} />
        <StatTile label="Échecs" value={`${totals.failed_payments} paiement(s)`} hint={`${totals.failed_payouts} reversement(s) en échec`} tone={totals.failed_payouts ? "critical" : undefined} />
      </div>

      <Panel title="Jour par jour">
        <Table head={["Jour", "Commandes", "Récupérées", "En ligne", "Sur place", "Frais", "Vendeurs actifs", "Paiements échoués", "Reversements en échec", "À rembourser"]}>
          {data.days.map((d) => (
            <tr key={d.date}>
              <td className="whitespace-nowrap font-semibold">{dayLabel.format(new Date(`${d.date}T00:00:00Z`))}</td>
              <td>
                {d.orders}
                {d.orders_cancelled > 0 && <span className="block text-xs text-muted">{d.orders_cancelled} annulée(s)</span>}
              </td>
              <td>{d.picked_up}</td>
              <td className="whitespace-nowrap">{money(d.amount_online)} F</td>
              <td className="whitespace-nowrap">{money(d.amount_on_site)} F</td>
              <td className="whitespace-nowrap">{money(d.service_fees)} F</td>
              <td>{d.active_vendors}</td>
              <td className={d.failed_payments ? "font-semibold text-clay-dark" : ""}>{d.failed_payments}</td>
              <td className={d.failed_payouts ? "font-semibold text-clay-dark" : ""}>{d.failed_payouts}</td>
              <td className={d.to_refund ? "font-semibold text-clay-dark" : ""}>
                {d.to_refund}
                {d.to_refund > 0 && <span className="block text-xs">{money(d.to_refund_amount)} F</span>}
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}
