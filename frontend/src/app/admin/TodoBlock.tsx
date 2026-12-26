"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, Panel } from "@/components/dashboard/ui";
import { ArrowIcon, CheckIcon } from "@/components/icons";
import { apiFetch } from "@/lib/api";
import { errorMessage, useResource, when } from "@/lib/dashboard";
import { money } from "@/lib/format";
import { PAYMENT_METHOD, PAYMENT_STATUS } from "@/lib/labels";

type Item = Record<string, string | number | null>;

/** Éléments affichés par groupe avant « Afficher plus » : le bloc reste lisible. */
const SHOWN = 5;
interface Group { key: string; title: string; severity: "critical" | "warning" | "info"; help: string; count: number; items: Item[] }
interface Todo { total: number; groups: Group[] }

const TONE: Record<Group["severity"], string> = {
  critical: "border-l-clay bg-blush/40",
  warning: "border-l-[#C98A00] bg-[#FCEBC8]/50",
  info: "border-l-sand-deep bg-white",
};

/** Où agir pour chaque groupe (les actions directes sont dans la ligne). */
const LINKS: Partial<Record<string, [string, string]>> = {
  disputes: ["/admin/reversements?status=on_hold", "Décider dans Reversements"],
  partners_without_payout: ["/admin/partenaires", "Ouvrir les partenaires"],
  failed_payments: ["/admin/transactions", "Voir les transactions"],
};

/**
 * Bloc « À traiter » : remboursements, reversements en échec, litiges, réservations non
 * confirmées, établissements sans numéro de reversement, paiements échoués. Rafraîchi chaque minute.
 */
export function TodoBlock() {
  const { data, reload } = useResource(useCallback(() => apiFetch<Todo>("/admin/todo"), []));
  const [message, setMessage] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timer = setInterval(reload, 60_000);
    return () => clearInterval(timer);
  }, [reload]);

  async function act(run: () => Promise<unknown>, done: string) {
    setMessage(null);
    try {
      await run();
      setMessage(done);
      reload();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  function refunded(item: Item) {
    const note = window.prompt(`Remboursement de ${money(Number(item.amount))} F à ${item.payer_phone} : comment a-t-il été fait ? (ex. « MoMo le 03/01, réf. 123 »)`);
    if (note) act(() => apiFetch(`/admin/payments/${item.id}/refunded`, { method: "PUT", json: { note } }), `Paiement ${item.reference} marqué remboursé.`);
  }

  if (!data) return null;
  if (data.groups.length === 0) {
    return <p className="mb-5 flex items-center gap-2 rounded-[20px] bg-mint px-4 py-3 text-sm font-medium text-forest"><CheckIcon size={16} className="shrink-0" /> Rien à traiter pour l&apos;instant.</p>;
  }

  return (
    <Panel title={`À traiter${data.total ? ` (${data.total})` : ""}`} className="mb-5">
      {message && <p role="status" className="px-4 pt-3 text-sm font-medium text-forest">{message}</p>}
      <div className="flex flex-col gap-3 p-4 lg:p-5">
        {data.groups.map((g) => (
          <section key={g.key} className={`rounded-[20px] border-l-4 px-4 py-3 ${TONE[g.severity]}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-[15px] font-semibold">{g.title} <span className="text-muted">({g.count})</span></h3>
              {LINKS[g.key] && <Link href={LINKS[g.key]![0]} className="flex items-center gap-1.5 text-sm font-semibold text-forest">{LINKS[g.key]![1]} <ArrowIcon size={14} /></Link>}
            </div>
            <p className="pb-2 text-xs text-muted">{g.help}</p>
            <ul className="flex flex-col divide-y divide-line">
              {(expanded[g.key] ? g.items : g.items.slice(0, SHOWN)).map((item) => (
                <li key={String(item.id)} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span className="min-w-0">{describe(g.key, item)}</span>
                  {g.key === "refunds" && <Button size="sm" onClick={() => refunded(item)}>Marquer remboursé</Button>}
                  {g.key === "failed_payouts" && (
                    <Button size="sm" onClick={() => act(() => apiFetch(`/admin/payouts/${item.id}/retry`, { method: "POST" }), `Reversement à ${item.partner} relancé.`)}>Relancer</Button>
                  )}
                  {g.key === "unconfirmed" && item.partner_phone && <a href={`tel:${item.partner_phone}`} className="text-sm font-semibold text-forest">Appeler</a>}
                </li>
              ))}
              {!expanded[g.key] && g.items.length > SHOWN && (
                <li className="py-2">
                  <button type="button" onClick={() => setExpanded({ ...expanded, [g.key]: true })} className="text-xs font-semibold text-forest">
                    Afficher {g.count - SHOWN} de plus
                  </button>
                </li>
              )}
              {expanded[g.key] && g.count > g.items.length && <li className="py-2 text-xs text-muted">… et {g.count - g.items.length} autre(s).</li>}
            </ul>
          </section>
        ))}
      </div>
    </Panel>
  );
}

function describe(key: string, i: Item) {
  const since = i.since ? ` · ${when(String(i.since))}` : "";
  switch (key) {
    case "refunds":
      return <><strong>{money(Number(i.amount))} F</strong> à {i.payer_phone} ({PAYMENT_METHOD[String(i.method)] ?? i.method}) · {i.reference}{i.about ? ` · ${i.about}` : ""}<span className="block text-xs text-muted">{i.reason}{since}</span></>;
    case "failed_payouts":
      return <><strong>{money(Number(i.amount))} F</strong> pour {i.partner} ({i.payout_phone})<span className="block text-xs text-clay-dark">{i.error}{since}</span></>;
    case "disputes":
      return <><strong>{i.reference}</strong> · {i.partner}<span className="block text-xs text-muted">{i.reason}{since}</span></>;
    case "unconfirmed":
      return <><strong>{i.reference}</strong> · {i.partner} · arrivée {i.check_in}<span className="block text-xs text-muted">payée, en attente de l&apos;hôtel{since}</span></>;
    case "partners_without_payout":
      return <><strong>{i.name}</strong>{i.city ? ` · ${i.city}` : ""}</>;
    case "failed_payments":
      return <>{money(Number(i.amount))} F · {i.payer_phone} · {PAYMENT_STATUS[String(i.status)]?.[0] ?? i.status}<span className="block text-xs text-muted">{i.reference}{i.error ? ` · ${i.error}` : ""}{since}</span></>;
    default:
      return <>{String(i.event_id ?? i.reference ?? i.id)}<span className="block text-xs text-muted">{i.error}{since}</span></>;
  }
}
