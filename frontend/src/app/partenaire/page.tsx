"use client";

import Link from "next/link";
import { useCallback } from "react";
import { Button, Empty, Loading, PageTitle, Panel, StatTile, StatusBadge } from "@/components/dashboard/ui";
import { day, money } from "@/lib/format";
import { useResource, when, type Paginated } from "@/lib/dashboard";
import { BOOKING_STATUS, ORDER_STATUS } from "@/lib/labels";
import { useToday } from "@/lib/useToday";
import { isHotel, usePartner } from "./PartnerContext";
import { NEXT_ORDER_STEP, type PartnerBooking, type PartnerOrder, type PayoutsResponse } from "./types";

/** Tableau de bord partenaire : ce qui attend une action, puis les paiements. */
export default function PartnerDashboard() {
  const { current, pfetch } = usePartner();
  const hotel = isHotel(current);
  const today = useToday();

  const bookings = useResource(useCallback(() => (current && hotel ? pfetch<Paginated<PartnerBooking>>("/bookings") : Promise.resolve(null)), [current, hotel, pfetch]));
  const orders = useResource(useCallback(() => (current && !hotel ? pfetch<Paginated<PartnerOrder>>("/orders") : Promise.resolve(null)), [current, hotel, pfetch]));
  const payouts = useResource(useCallback(() => (current ? pfetch<PayoutsResponse>("/payouts") : Promise.resolve(null)), [current, pfetch]));

  if (!current) return <Loading />;

  const toConfirm = bookings.data?.data.filter((b) => b.status === "paid") ?? [];
  const upcoming = bookings.data?.data.filter((b) => b.status === "confirmed" && b.check_in >= today) ?? [];
  const live = orders.data?.data.filter((o) => NEXT_ORDER_STEP[o.status]) ?? [];
  const totals = payouts.data?.totals;

  async function confirm(id: number) {
    await pfetch(`/bookings/${id}/confirm`, { method: "POST" });
    bookings.reload();
  }
  async function advance(o: PartnerOrder) {
    const next = NEXT_ORDER_STEP[o.status];
    if (!next) return;
    await pfetch(`/orders/${o.id}/status`, { method: "PUT", json: { status: next[0] } });
    orders.reload();
  }

  return (
    <>
      <PageTitle title={`Bonjour, ${current.name}`} subtitle="Les réservations et commandes arrivent aussi sur votre WhatsApp : vous pouvez les confirmer depuis le message." />

      <div className="grid grid-cols-2 gap-3 pb-6 lg:grid-cols-4">
        {hotel ? (
          <>
            <StatTile label="À confirmer" value={toConfirm.length} hint="réservations payées" tone={toConfirm.length ? "warning" : undefined} />
            <StatTile label="Arrivées à venir" value={upcoming.length} hint="réservations confirmées" />
          </>
        ) : (
          <>
            <StatTile label="Commandes en cours" value={live.length} hint="reçues, en préparation ou prêtes" tone={live.length ? "warning" : undefined} />
            <StatTile label="Commandes" value={orders.data?.total ?? "…"} hint="depuis l'inscription" />
          </>
        )}
        <StatTile label="Total versé" value={totals ? `${money(totals.net)} F` : "…"} hint="sur votre Mobile Money" />
        <StatTile label="Commission retenue" value={totals ? `${money(totals.commission)} F` : "…"} hint={totals?.gross ? `sur ${money(totals.gross)} F encaissés` : undefined} />
      </div>

      {hotel ? (
        <Panel title="Réservations à confirmer" action={<Link href="/partenaire/reservations" className="text-sm font-semibold text-clay">Tout voir</Link>}>
          {!bookings.data ? <Loading /> : toConfirm.length === 0 ? <Empty>Aucune réservation en attente. Tout est à jour.</Empty> : (
            <ul className="divide-y divide-line">
              {toConfirm.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3 lg:px-5">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold">{b.guest_name ?? "Agent"} · {b.room_type.name}</span>
                    <span className="text-sm text-muted">{day(b.check_in)} au {day(b.check_out)} · {b.nights} nuit(s) · {money(b.total_amount)} FCFA · {b.reference}</span>
                  </span>
                  <StatusBadge status={b.status} map={BOOKING_STATUS} />
                  <Button size="sm" onClick={() => confirm(b.id)}>Confirmer</Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : (
        <Panel title="Commandes en cours" action={<Link href="/partenaire/commandes" className="text-sm font-semibold text-clay">Tout voir</Link>}>
          {!orders.data ? <Loading /> : live.length === 0 ? <Empty>Aucune commande en cours.</Empty> : (
            <ul className="divide-y divide-line">
              {live.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-3 px-4 py-3 lg:px-5">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</span>
                    <span className="text-sm text-muted">{o.fulfillment === "delivery" ? "Livraison à l'hôtel" : "À emporter"} · {money(o.total_amount)} FCFA · {when(o.created_at)}</span>
                  </span>
                  <StatusBadge status={o.status} map={ORDER_STATUS} />
                  <Button size="sm" onClick={() => advance(o)}>{NEXT_ORDER_STEP[o.status]?.[1]}</Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </>
  );
}
