"use client";

import { useCallback, useState } from "react";
import { Button, Empty, Loading, PageTitle, Pager, Panel, StatusBadge, Table, Tabs } from "@/components/dashboard/ui";
import { apiFetch } from "@/lib/api";
import { errorMessage, useResource, when, type Paginated } from "@/lib/dashboard";
import { money } from "@/lib/format";
import { PAYMENT_METHOD, PAYOUT_RELEASE, PAYOUT_STATUS } from "@/lib/labels";
import { useQueryStatus } from "../useQueryStatus";

interface AdminPayout {
  id: number;
  idempotency_key: string;
  partner: { id: number; name: string };
  gross_amount: number;
  commission_amount: number;
  net_amount: number;
  payout_phone: string;
  payout_method: string;
  status: string;
  release_on: string | null;
  cancel_reason: string | null;
  source_type: string | null;
  source: { id: number; reference: string; disputed_at?: string | null; dispute_reason?: string | null; checked_in_at?: string | null } | null;
  attempts: number;
  last_error: string | null;
  sent_at: string | null;
  created_at: string;
}

type Filter = "" | "failed" | "on_hold" | "pending" | "sent";

/** Reversements de 90 % aux partenaires ; relance manuelle des échecs (CDC 5). */
export default function PayoutsPage() {
  const [status, setStatus] = useQueryStatus<Filter>("");
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState<string | null>(null);
  const { data, reload } = useResource(useCallback(() => apiFetch<Paginated<AdminPayout>>(`/admin/payouts?page=${page}${status ? `&status=${status}` : ""}`), [page, status]));

  async function retry(p: AdminPayout) {
    setMessage(null);
    try {
      await apiFetch(`/admin/payouts/${p.id}/retry`, { method: "POST" });
      setMessage(`Reversement à ${p.partner.name} relancé.`);
      reload();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  /** Litige sur la réservation à l'origine du reversement (le client a signalé un problème). */
  async function dispute(p: AdminPayout, action: "hold" | "pay_partner" | "refund_client") {
    const question = { hold: "Motif du litige (bloque le versement) :", pay_partner: "Pourquoi payer le partenaire ?", refund_client: "Pourquoi rembourser le client ? (le versement est annulé)" }[action];
    const reason = window.prompt(question);
    if (!reason || !p.source) return;
    setMessage(null);
    try {
      await apiFetch(`/admin/bookings/${p.source.id}/dispute`, { method: "PUT", json: { action, reason } });
      setMessage(`Réservation ${p.source.reference} mise à jour.`);
      reload();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  return (
    <>
      <PageTitle title="Reversements" subtitle="Après les tentatives automatiques, un échec attend une vérification du numéro puis une relance." />
      <Tabs value={status} onChange={(v) => (setStatus(v), setPage(1))} options={[["", "Tous"], ["failed", "Échecs"], ["on_hold", "Programmés"], ["pending", "En attente"], ["sent", "Versés"]]} />
      {message && <p role="status" className="mb-3 text-sm font-medium text-forest">{message}</p>}
      <Panel>
        {!data ? <Loading /> : data.data.length === 0 ? <Empty>Aucun reversement dans cette liste.</Empty> : (
          <>
            <Table head={["Date", "Partenaire", "Encaissé", "Commission", "Versé", "Vers", "Statut", ""]}>
              {data.data.map((p) => (
                <tr key={p.id} className={p.status === "failed" ? "bg-blush/40" : ""}>
                  <td className="whitespace-nowrap">{when(p.sent_at ?? p.created_at)}</td>
                  <td className="font-semibold">{p.partner.name}</td>
                  <td className="tabular-nums">{money(p.gross_amount)}</td>
                  <td className="text-muted tabular-nums">{money(p.commission_amount)}</td>
                  <td className="font-semibold tabular-nums">{money(p.net_amount)} F</td>
                  <td className="whitespace-nowrap"><span className="flex flex-col"><span>{p.payout_phone}</span><span className="text-xs text-muted">{PAYMENT_METHOD[p.payout_method]}</span></span></td>
                  <td>
                    <StatusBadge status={p.status} map={PAYOUT_STATUS} />
                    {p.last_error && <span className="block max-w-56 pt-1 text-xs text-clay-dark">{p.last_error} ({p.attempts} essai{p.attempts > 1 ? "s" : ""})</span>}
                    {p.status === "on_hold" && p.release_on && <span className="block pt-1 text-xs text-muted">Versé {PAYOUT_RELEASE[p.release_on]}</span>}
                    {p.source?.disputed_at && <span className="block max-w-56 pt-1 text-xs font-semibold text-clay-dark">Litige : {p.source.dispute_reason}</span>}
                    {p.cancel_reason && <span className="block max-w-56 pt-1 text-xs text-muted">{p.cancel_reason}</span>}
                  </td>
                  <td className="text-right">
                    <span className="flex flex-col items-end gap-1">
                      {p.status === "failed" && <Button size="sm" onClick={() => retry(p)}>Relancer</Button>}
                      {p.status === "on_hold" && p.release_on !== "delivered" && p.source && (p.source.disputed_at ? (
                        <>
                          <Button size="sm" onClick={() => dispute(p, "pay_partner")}>Payer le partenaire</Button>
                          <Button size="sm" variant="secondary" onClick={() => dispute(p, "refund_client")}>Rembourser le client</Button>
                        </>
                      ) : (
                        <Button size="sm" variant="secondary" onClick={() => dispute(p, "hold")}>Bloquer (litige)</Button>
                      ))}
                    </span>
                  </td>
                </tr>
              ))}
            </Table>
            <Pager page={data.current_page} last={data.last_page} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  );
}
