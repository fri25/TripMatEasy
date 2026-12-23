"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { MinusIcon, PlusIcon } from "@/components/icons";
import { PhotoSlot } from "@/components/ui";
import { API_BASE, ApiError, apiFetch, photoUrl } from "@/lib/api";
import { money } from "@/lib/format";
import { useT } from "@/lib/lang";
import type { MenuCategory, Order } from "@/lib/types";
import { ensureLoggedIn } from "@/lib/useSession";

/**
 * Menu par catégorie, panier, mode de retrait et commande (écran 3).
 * À emporter : paiement en ligne (MoMo, Moov, avec frais de service affichés) ou sur place.
 */
export function MenuCart({ partnerId, categories, delivers, deliveryFee, isOpen = true }: { partnerId: number; categories: MenuCategory[]; delivers: boolean; deliveryFee: number; isOpen?: boolean }) {
  const router = useRouter();
  const t = useT();
  const [tab, setTab] = useState(categories[0]?.id);
  const [cart, setCart] = useState<Record<number, number>>({});
  // Vodun Days : le retrait est privilégié (foule, centre-ville piéton)
  const [mode, setMode] = useState<"delivery" | "pickup">("pickup");
  const [payment, setPayment] = useState<"online" | "on_site">("online");
  const [serviceFee, setServiceFee] = useState(0);

  // Frais de service (réglage admin), affichés avant la commande
  useEffect(() => {
    fetch(`${API_BASE}/orders/fees`, { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((f: { service_fee: number } | null) => f && setServiceFee(f.service_fee))
      .catch(() => {});
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const items = useMemo(() => categories.flatMap((c) => c.items), [categories]);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const subtotal = items.reduce((sum, i) => sum + (cart[i.id] ?? 0) * i.price, 0);
  const onSite = mode === "pickup" && payment === "on_site";
  const fee = count && !onSite ? serviceFee : 0;
  const total = subtotal + (mode === "delivery" && count ? deliveryFee : 0) + fee;
  const visible = categories.find((c) => c.id === tab)?.items ?? [];

  const change = (id: number, delta: number) =>
    setCart((c) => {
      const next = { ...c, [id]: Math.max(0, (c[id] ?? 0) + delta) };
      if (!next[id]) delete next[id];
      return next;
    });

  async function order() {
    if (!count) return;
    if (!ensureLoggedIn(router, window.location.pathname)) return;
    setBusy(true);
    setError(null);
    try {
      // Livraison à l'hôtel : rattachée à la réservation en cours de l'agent
      const bookings = mode === "delivery" ? await apiFetch<{ id: number; status: string }[]>("/bookings") : [];
      const current = bookings.find((b) => b.status === "paid" || b.status === "confirmed");
      if (mode === "delivery" && !current) throw new Error(t("La livraison à l'hôtel nécessite une réservation payée. Choisissez « À emporter ».", "Hotel delivery needs a paid booking. Choose “Takeaway”."));

      const created = await apiFetch<Order>("/orders", {
        method: "POST",
        json: {
          partner_id: partnerId,
          fulfillment: mode,
          payment_mode: onSite ? "on_site" : "online",
          delivery_booking_id: current?.id,
          items: Object.entries(cart).map(([id, quantity]) => ({ menu_item_id: Number(id), quantity })),
        },
      });
      // Sur place : numéro de retrait tout de suite. En ligne : paiement d'abord.
      router.push(onSite ? `/commandes/${created.id}` : `/paiement?type=order&id=${created.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? Object.values(e.errors)[0]?.[0] ?? e.message : (e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10 lg:pt-6">
      <div className="flex flex-col">
      <div role="tablist" className="flex gap-1.5 overflow-x-auto px-5 pt-4 pb-1 lg:px-0 lg:pt-0">
        {categories.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={c.id === tab}
            onClick={() => setTab(c.id)}
            className={`h-10 shrink-0 rounded-xl px-4 text-[13px] font-semibold ${c.id === tab ? "bg-forest text-white" : "bg-white text-ink"}`}
          >
            {c.name}
          </button>
        ))}
      </div>

      <ul className="flex flex-col gap-2.5 px-5 py-2.5 lg:grid lg:grid-cols-2 lg:gap-3 lg:px-0 lg:py-4">
        {visible.length === 0 && <li className="rounded-2xl bg-white p-4 text-center text-sm text-muted">{t("Rien dans cette catégorie pour le moment.", "Nothing in this category yet.")}</li>}
        {visible.map((item) => {
          const qty = cart[item.id] ?? 0;
          return (
            <li key={item.id} className={`flex items-center gap-3 rounded-2xl border-2 bg-white p-2.5 ${qty ? "border-lagoon" : "border-transparent"}`}>
              <PhotoSlot src={item.photos?.[0] && photoUrl(item.photos[0].path)} alt={item.name} label={t("Plat", "Dish")} className="size-[72px] shrink-0 rounded-[14px] text-[13px]" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-semibold">{item.name}</span>
                {item.description && <span className="text-[13px] text-muted">{item.description}</span>}
                <span className="font-display text-[13px] font-bold">{money(item.price)} FCFA</span>
              </div>
              {qty ? (
                <div className="flex items-center gap-2 rounded-xl bg-sand p-1">
                  <button aria-label={`${t("Retirer", "Remove")} ${item.name}`} onClick={() => change(item.id, -1)} className="flex size-8 items-center justify-center rounded-[10px] bg-white">
                    <MinusIcon size={16} />
                  </button>
                  <span className="min-w-2.5 text-center font-semibold">{qty}</span>
                  <button aria-label={`${t("Ajouter", "Add")} ${item.name}`} onClick={() => change(item.id, 1)} className="flex size-8 items-center justify-center rounded-[10px] bg-clay text-white">
                    <PlusIcon size={16} />
                  </button>
                </div>
              ) : (
                <button aria-label={`${t("Ajouter", "Add")} ${item.name}`} onClick={() => change(item.id, 1)} className="flex size-10 items-center justify-center rounded-xl bg-forest text-white">
                  <PlusIcon size={18} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      </div>

      <aside className="flex flex-1 flex-col lg:sticky lg:top-24 lg:flex-none lg:rounded-3xl lg:bg-white lg:p-5 lg:shadow-float">
      <h2 className="hidden pb-3 font-display text-lg font-semibold lg:block">{t("Votre commande", "Your order")}</h2>
      {count > 0 ? (
        <ul className="hidden flex-col gap-1.5 pb-4 text-sm lg:flex">
          {items.filter((i) => cart[i.id]).map((i) => (
            <li key={i.id} className="flex justify-between gap-3">
              <span>{cart[i.id]} × {i.name}</span>
              <span className="shrink-0 font-semibold">{money(cart[i.id] * i.price)}</span>
            </li>
          ))}
          {mode === "delivery" && deliveryFee > 0 && (
            <li className="flex justify-between text-muted"><span>{t("Livraison", "Delivery")}</span><span>{money(deliveryFee)}</span></li>
          )}
          {fee > 0 && (
            <li className="flex justify-between text-muted"><span>{t("Frais de service (paiement en ligne)", "Service fee (online payment)")}</span><span>{money(fee)}</span></li>
          )}
        </ul>
      ) : (
        <p className="hidden pb-4 text-sm text-muted lg:block">{t("Ajoutez des plats depuis le menu.", "Add dishes from the menu.")}</p>
      )}

      <div className="grid grid-cols-2 gap-2 px-5 pt-1.5 lg:px-0 lg:pt-0">
        {(["delivery", "pickup"] as const).map((m) => (
          <label key={m} className={`flex cursor-pointer items-center gap-2.5 rounded-[14px] border-2 bg-white p-3 lg:bg-sand text-[13px] font-semibold ${mode === m ? "border-lagoon" : "border-transparent"} ${m === "delivery" && !delivers ? "opacity-50" : ""}`}>
            <input type="radio" name="mode" disabled={m === "delivery" && !delivers} checked={mode === m} onChange={() => setMode(m)} className="m-0 size-[18px]" />
            {m === "delivery" ? t("Livré à l'hôtel", "Delivered to hotel") : t("À emporter", "Takeaway")}
          </label>
        ))}
      </div>

      {mode === "pickup" && (
        <fieldset className="mt-2 grid grid-cols-2 gap-2 px-5 lg:px-0">
          <legend className="sr-only">{t("Paiement", "Payment")}</legend>
          {(["online", "on_site"] as const).map((p) => (
            <label key={p} className={`flex cursor-pointer items-start gap-2.5 rounded-[14px] border-2 bg-white p-3 text-[13px] font-semibold lg:bg-sand ${payment === p ? "border-lagoon" : "border-transparent"}`}>
              <input type="radio" name="payment" checked={payment === p} onChange={() => setPayment(p)} className="m-0 mt-0.5 size-[18px]" />
              <span>
                {p === "online" ? t("Payer maintenant", "Pay now") : t("Payer sur place", "Pay at pickup")}
                <span className="block text-[13px] font-normal text-muted">
                  {p === "online"
                    ? `MoMo, Moov${serviceFee ? ` · ${t("frais", "fee")} ${money(serviceFee)} F` : ""}`
                    : t("Au vendeur, au retrait · sans frais", "To the seller, in cash · no fee")}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {count > 0 && fee > 0 && (
        <p className="mx-5 mt-2 text-[13px] text-muted lg:mx-0">
          {t("Plats", "Dishes")} {money(subtotal)} F + {t("frais de service", "service fee")} {money(fee)} F = <strong className="text-ink">{money(total)} FCFA</strong>
        </p>
      )}
      {!isOpen && <p role="status" className="mx-5 mt-3 rounded-xl bg-blush px-3 py-2 text-sm font-medium text-clay-dark lg:mx-0">{t("Ce vendeur est fermé pour le moment.", "This seller is closed right now.")}</p>}
      {error && <p role="alert" className="mx-5 mt-3 lg:mx-0 text-sm font-medium text-clay-dark">{error}</p>}

      <div className="flex-1" />
      <div className="sticky bottom-0 px-5 pt-3.5 pb-5 lg:static lg:px-0 lg:pb-0">
        <button
          onClick={order}
          disabled={!count || busy || !isOpen}
          className="flex h-14 w-full items-center justify-between rounded-[18px] bg-lagoon pr-2 pl-5 text-white disabled:opacity-60"
        >
          <span className="flex items-center gap-2.5 text-[15px] font-semibold">
            <span className="rounded-lg bg-white/20 px-2 py-0.5 text-[13px]">{count}</span>
            {busy ? t("Un instant…", "One moment…") : t("Commander", "Order")}
          </span>
          <span className="rounded-xl bg-white px-3.5 py-2.5 font-display text-sm font-bold text-clay-dark">{money(total)} FCFA</span>
        </button>
      </div>
      </aside>
    </div>
  );
}
