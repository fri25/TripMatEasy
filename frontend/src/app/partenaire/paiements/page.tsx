"use client";

import { useCallback, useState } from "react";
import { Empty, Loading, PageTitle, Pager, Panel, StatTile, StatusBadge, Table } from "@/components/dashboard/ui";
import { useResource, when } from "@/lib/dashboard";
import { money } from "@/lib/format";
import { PAYOUT_RELEASE, PAYOUT_STATUS } from "@/lib/labels";
import { usePartner } from "../PartnerContext";
import type { PayoutsResponse } from "../types";

/** Paiements reçus et commissions retenues (CDC 4.3.5). */
export default function PartnerPayoutsPage() {
  const { current, pfetch } = usePartner();
  const [page, setPage] = useState(1);
  const { data } = useResource(useCallback(() => (current ? pfetch<PayoutsResponse>(`/payouts?page=${page}`) : Promise.resolve(null)), [current, pfetch, page]));

  return (
    <>
      <PageTitle title="Paiements reçus" subtitle="La plateforme retient sa commission et verse le reste sur votre Mobile Money dès le paiement du client." />
      <div className="grid grid-cols-1 gap-3 pb-6 sm:grid-cols-3">
        <StatTile label="Encaissé par les clients" value={data ? `${money(data.totals.gross)} F` : "…"} />
        <StatTile label="Commission Mission&Séjour" value={data ? `${money(data.totals.commission)} F` : "…"} />
        <StatTile label="Versé sur votre Mobile Money" value={data ? `${money(data.totals.net)} F` : "…"} />
      </div>
      <Panel title="Historique des versements">
        {!data ? <Loading /> : data.payouts.data.length === 0 ? <Empty>Aucun versement pour l&apos;instant.</Empty> : (
          <>
            <Table head={["Date", "Encaissé", "Commission", "Versé", "Numéro", "Statut"]}>
              {data.payouts.data.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap">{when(p.sent_at ?? p.created_at)}</td>
                  <td className="tabular-nums">{money(p.gross_amount)} F</td>
                  <td className="text-muted tabular-nums">−{money(p.commission_amount)} F <span className="text-xs">({Number(p.commission_rate)} %)</span></td>
                  <td className="font-semibold tabular-nums">{money(p.net_amount)} F</td>
                  <td className="text-muted">{p.payout_phone}</td>
                  <td>
                    <StatusBadge status={p.status} map={PAYOUT_STATUS} />
                    {p.status === "failed" && <span className="block pt-1 text-xs text-muted">L&apos;équipe a été alertée.</span>}
                    {p.status === "on_hold" && p.release_on && <span className="block pt-1 text-xs text-muted">Versé {PAYOUT_RELEASE[p.release_on]}.</span>}
                  </td>
                </tr>
              ))}
            </Table>
            <Pager page={data.payouts.current_page} last={data.payouts.last_page} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  );
}
