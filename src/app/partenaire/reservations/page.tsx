"use client";

import { useCallback, useState } from "react";
import { useQueryParam } from "@/lib/useQueryParam";
import { Button, Empty, Loading, PageTitle, Pager, Panel, StatusBadge, Table } from "@/components/dashboard/ui";
import { useResource, type Paginated } from "@/lib/dashboard";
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

  async function confirm(id: number) {
    await pfetch(`/bookings/${id}/confirm`, { method: "POST" });
    reload();
  }

  return (
    <>
      <PageTitle title="Réservations" subtitle="Confirmez chaque réservation payée : l'agent reçoit aussitôt la confirmation." />
      <Panel>
        {!data ? <Loading /> : data.data.length === 0 ? <Empty>Aucune réservation pour l&apos;instant.</Empty> : (
          <>
            <Table head={["Client", "Chambre", "Séjour", "Montant", "Statut", ""]}>
              {data.data.map((b) => (
                <tr key={b.id} className={b.id === focus ? "bg-[#FCEBC8]/50" : ""}>
                  <td>
                    <span className="flex flex-col">
                      <span className="font-semibold">{b.guest_name ?? "Agent"}</span>
                      <span className="text-xs text-muted">{b.guest_phone} · {b.reference}{b.group_booking_id ? " · groupe" : ""}</span>
                    </span>
                  </td>
                  <td>{b.room_type.name}{b.rooms > 1 ? ` × ${b.rooms}` : ""}</td>
                  <td className="whitespace-nowrap">{day(b.check_in)} → {day(b.check_out)} <span className="text-muted">({b.nights} n.)</span></td>
                  <td className="font-semibold whitespace-nowrap">{money(b.total_amount)} F</td>
                  <td><StatusBadge status={b.status} map={BOOKING_STATUS} /></td>
                  <td className="text-right">{b.status === "paid" && <Button size="sm" onClick={() => confirm(b.id)}>Confirmer</Button>}</td>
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
