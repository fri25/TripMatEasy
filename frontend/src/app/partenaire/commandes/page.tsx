"use client";

import { useCallback, useState } from "react";
import { useQueryParam } from "@/lib/useQueryParam";
import { Button, Empty, Loading, PageTitle, Pager, StatusBadge, Tabs } from "@/components/dashboard/ui";
import { useResource, when, type Paginated } from "@/lib/dashboard";
import { money } from "@/lib/format";
import { ORDER_STATUS } from "@/lib/labels";
import { usePartner } from "../PartnerContext";
import { NEXT_ORDER_STEP, type PartnerOrder } from "../types";

/** Commandes de repas : suivi reçue → en préparation → prête → livrée (CDC 4.1.5). */
export default function PartnerOrdersPage() {
  const { current, pfetch } = usePartner();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<"live" | "all">("live");
  const focus = Number(useQueryParam("focus")) || null;
  const { data, reload } = useResource(useCallback(() => (current ? pfetch<Paginated<PartnerOrder>>(`/orders?page=${page}`) : Promise.resolve(null)), [current, pfetch, page]));

  async function advance(o: PartnerOrder) {
    const next = NEXT_ORDER_STEP[o.status];
    if (!next) return;
    await pfetch(`/orders/${o.id}/status`, { method: "PUT", json: { status: next[0] } });
    reload();
  }

  const rows = data?.data.filter((o) => filter === "all" || NEXT_ORDER_STEP[o.status]) ?? [];

  return (
    <>
      <PageTitle title="Commandes" subtitle="Chaque changement d'état est envoyé à l'agent par WhatsApp ou SMS." />
      <Tabs value={filter} onChange={setFilter} options={[["live", "En cours"], ["all", "Toutes"]]} />
      {!data ? <Loading /> : rows.length === 0 ? <div className="rounded-[24px] bg-white"><Empty>Aucune commande {filter === "live" ? "en cours" : ""}.</Empty></div> : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((o) => (
            <li key={o.id} className={`rise flex flex-col gap-3 rounded-[24px] bg-white p-4 shadow-card lg:p-5 ${o.id === focus ? "ring-2 ring-clay" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <span className="flex flex-col">
                  <span className="font-semibold">{o.pickup_code ? <><span className="text-lg">{o.pickup_code}</span> · {o.reference}</> : o.reference}</span>
                  {o.payment_mode === "on_site" && <span className="text-sm font-bold text-clay-dark">À encaisser : {money(o.total_amount)} FCFA</span>}
                  <span className="text-sm text-muted">{when(o.created_at)} · {o.fulfillment === "delivery" ? "Livraison à l'hôtel" : "À emporter"}</span>
                </span>
                <StatusBadge status={o.status} map={ORDER_STATUS} />
              </div>
              <ul className="flex flex-col gap-1 text-sm">
                {o.items.map((i) => (
                  <li key={i.id} className="flex justify-between"><span>{i.quantity} × {i.name}</span><span className="text-muted">{money(i.total)}</span></li>
                ))}
              </ul>
              {o.note && <p className="rounded-2xl bg-sand px-3 py-2 text-sm">{o.note}</p>}
              <div className="flex items-center justify-between border-t border-line pt-3">
                <span className="font-display font-bold">{money(o.total_amount)} FCFA</span>
                {NEXT_ORDER_STEP[o.status] && <Button size="sm" onClick={() => advance(o)}>{NEXT_ORDER_STEP[o.status]?.[1]}</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && <div className="mt-3 rounded-[24px] bg-white empty:hidden"><Pager page={data.current_page} last={data.last_page} onPage={setPage} /></div>}
    </>
  );
}
