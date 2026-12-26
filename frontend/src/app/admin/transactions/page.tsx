"use client";

import { useCallback, useState } from "react";
import { Empty, Loading, PageTitle, Pager, Panel, StatusBadge, Table, Tabs } from "@/components/dashboard/ui";
import { apiFetch } from "@/lib/api";
import { useResource, when, type Paginated } from "@/lib/dashboard";
import { money } from "@/lib/format";
import { PAYABLE_TYPE, PAYMENT_METHOD, PAYMENT_STATUS, PAYOUT_STATUS } from "@/lib/labels";
import { useQueryStatus } from "../useQueryStatus";

interface AdminPayment {
  id: number;
  reference: string;
  payable_type: string;
  payable: { reference: string } | null;
  payer_phone: string | null;
  method: string;
  amount: number;
  provider_fee: number;
  status: string;
  paid_at: string | null;
  created_at: string;
  payouts: { id: number; status: string; net_amount: number; commission_amount: number; partner: { name: string } }[];
}

type Filter = "" | "approved" | "pending" | "declined";

/** Toutes les transactions entrantes et leur répartition (CDC 4.4.2). */
export default function TransactionsPage() {
  const [status, setStatus] = useQueryStatus<Filter>("");
  const [page, setPage] = useState(1);
  const { data } = useResource(useCallback(() => apiFetch<Paginated<AdminPayment>>(`/admin/payments?page=${page}${status ? `&status=${status}` : ""}`), [page, status]));

  return (
    <>
      <PageTitle title="Transactions" subtitle="Paiements Mobile Money reçus via l'agrégateur, et leur répartition entre partenaires et plateforme." />
      <Tabs value={status} onChange={(v) => (setStatus(v), setPage(1))} options={[["", "Toutes"], ["approved", "Approuvées"], ["pending", "En attente"], ["declined", "Refusées"]]} />
      <Panel>
        {!data ? <Loading /> : data.data.length === 0 ? <Empty>Aucune transaction.</Empty> : (
          <>
            <Table head={["Date", "Paiement", "Objet", "Payeur", "Montant", "Frais", "Commission", "Reversement", "Statut"]}>
              {data.data.map((p) => {
                const commission = p.payouts.reduce((s, o) => s + o.commission_amount, 0);
                return (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap">{when(p.paid_at ?? p.created_at)}</td>
                    <td className="text-xs text-muted">{p.reference}</td>
                    <td><span className="flex flex-col"><span>{PAYABLE_TYPE[p.payable_type] ?? p.payable_type}</span><span className="text-xs text-muted">{p.payable?.reference}</span></span></td>
                    <td className="whitespace-nowrap"><span className="flex flex-col"><span>{p.payer_phone}</span><span className="text-xs text-muted">{PAYMENT_METHOD[p.method]}</span></span></td>
                    <td className="font-semibold whitespace-nowrap tabular-nums">{money(p.amount)} F</td>
                    <td className="text-muted tabular-nums">{money(p.provider_fee)}</td>
                    <td className="tabular-nums">{money(commission)}</td>
                    <td>
                      {p.payouts.map((o) => (
                        <span key={o.id} className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px]">
                          {o.partner.name} · {money(o.net_amount)} F <StatusBadge status={o.status} map={PAYOUT_STATUS} />
                        </span>
                      ))}
                    </td>
                    <td><StatusBadge status={p.status} map={PAYMENT_STATUS} /></td>
                  </tr>
                );
              })}
            </Table>
            <Pager page={data.current_page} last={data.last_page} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  );
}
