"use client";

import { useCallback, useState } from "react";
import { useQueryParam } from "@/lib/useQueryParam";
import { Button, Empty, Loading, PageTitle, Pager, Panel, StatusBadge, Table } from "@/components/dashboard/ui";
import { errorMessage, useResource, type Paginated } from "@/lib/dashboard";
import { day, money } from "@/lib/format";
import { BOOKING_STATUS } from "@/lib/labels";
import { usePartner } from "../PartnerContext";
import type { PartnerBooking } from "../types";

/** Réservations reçues ; le lien WhatsApp arrive ici avec ?focus=<id>. */
export default function PartnerBookingsPage() {
  const { current, pfetch } = usePartner();
  const [page, setPage] = useState(1);
  const focus = Number(useQueryParam("focus")) || null;
  const { data, reload } = useResource(useCallback(() => (current ? pfetch<Paginated<PartnerBooking>>(`/bookings?page=${page}`) : Promise.resolve(null)), [current, pfetch, page]));

  const [error, setError] = useState<string | null>(null);

  async function act(id: number, action: "confirm" | "check-in") {
    setError(null);
    try {
      await pfetch(`/bookings/${id}/${action}`, { method: "POST" });
      reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }


  return (
    <>
      <PageTitle title="Réservations" subtitle="Confirmez chaque réservation payée, puis signalez l'arrivée du client : votre part vous est alors versée." />
      {error && <p role="alert" className="mb-3 text-sm font-medium text-clay-dark">{error}</p>}
      <Panel>
        {!data ? <Loading /> : data.data.length === 0 ? <Empty>Aucune réservation pour l&apos;instant.</Empty> : (
          <>
            <Table head={["Client", "Chambre", "Séjour", "Montant", "Statut", ""]}>
              {data.data.map((b) => (
                <tr key={b.id} className={b.id === focus ? "bg-[#FCEBC8]/50" : ""}>
                  <td>
                    <span className="flex flex-col">
                      <span className="font-semibold">{b.guest_name ?? "Agent"}</span>
                      <span className="text-sm text-muted">{b.guest_phone} · {b.reference}{b.group_booking_id ? " · groupe" : ""}</span>
                    </span>
                  </td>
                  <td>{b.room_type.name}{b.rooms > 1 ? ` × ${b.rooms}` : ""}</td>
                  <td className="whitespace-nowrap">{day(b.check_in)} au {day(b.check_out)} <span className="text-muted">({b.nights} n.)</span></td>
                  <td className="font-semibold whitespace-nowrap">{money(b.total_amount)} F</td>
                  <td><StatusBadge status={b.status} map={BOOKING_STATUS} /></td>
                  <td className="text-right">
                    <span className="flex flex-col items-end gap-1">
                      {b.status === "paid" && <Button size="sm" onClick={() => act(b.id, "confirm")}>Confirmer</Button>}
                      {["paid", "confirmed"].includes(b.status) && !b.checked_in_at && arrivalDayReached(b.check_in) && (
                        <Button size="sm" onClick={() => act(b.id, "check-in")}>Client arrivé</Button>
                      )}
                      {b.checked_in_at && <span className="text-sm text-muted">Arrivé le {day(b.checked_in_at)}</span>}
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

/**
 * Jour d'arrivée atteint (heure du Bénin) : le partenaire peut signaler l'arrivée du client.
 * Appelée seulement au rendu des lignes (données chargées dans le navigateur), jamais au
 * pré-rendu : Next.js refuse une date courante figée dans la page.
 */
function arrivalDayReached(checkIn: string): boolean {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Porto-Novo" }).format(new Date());
  return checkIn.slice(0, 10) <= today;
}
