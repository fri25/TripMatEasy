"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BackLink } from "@/components/ui";
import { InfoIcon, LockIcon, PhoneIcon, WalletIcon } from "@/components/icons";
import { ApiError, apiFetch } from "@/lib/api";
import { day, money } from "@/lib/format";
import { LangSwitch, useT } from "@/lib/lang";
import type { Booking, Order, Payment, PaymentMethod } from "@/lib/types";
import { useRequireAuth } from "@/lib/useSession";

type PayableType = "booking" | "order" | "group_booking";

interface Summary {
  title: string;
  lines: [string, string][];
  total: number;
  back: string;
}

async function loadSummary(type: PayableType, id: string): Promise<Summary> {
  if (type === "booking") {
    const b = await apiFetch<Booking>(`/bookings/${id}`);
    return {
      title: b.partner.name,
      lines: [
        [`${b.room_type.name} × ${b.nights} nuit${b.nights > 1 ? "s" : ""}`, `${money(b.total_amount)} FCFA`],
        [`${day(b.check_in)} → ${day(b.check_out)}`, b.partner.city?.name ?? ""],
      ],
      total: b.total_amount,
      back: `/hotels/${b.partner.slug}`,
    };
  }
  if (type === "order") {
    const o = await apiFetch<Order>(`/orders/${id}`);
    return {
      title: o.partner.name,
      lines: [
        ...o.items.map((i): [string, string] => [`${i.quantity} × ${i.name}`, `${money(i.total)} FCFA`]),
        ...(o.delivery_fee ? [["Livraison", `${money(o.delivery_fee)} FCFA`] as [string, string]] : []),
        // Frais de service affichés avant de payer
        ...(o.service_fee ? [["Frais de service", `${money(o.service_fee)} FCFA`] as [string, string]] : []),
        ...(o.pickup_code ? [["Numéro de retrait", o.pickup_code] as [string, string]] : []),
      ],
      total: o.total_amount,
      back: `/restaurants/${o.partner.slug}`,
    };
  }
  const m = await apiFetch<{ title: string; reference: string; total_amount: number; agents_count: number }>(`/structure/missions/${id}`);
  return { title: m.title, lines: [[`Mission ${m.reference}`, `${m.agents_count} agents`]], total: m.total_amount, back: "/structure" };
}

/** Proposés par défaut ; la liste réelle vient de l'API (la carte n'y est que si elle est activée). */
const OPERATORS: { value: PaymentMethod; label: string }[] = [
  { value: "mtn_momo", label: "MTN Mobile Money" },
  { value: "moov_money", label: "Moov Money" },
];

/** Retour de la page de paiement carte : où revenir si le paiement n'aboutit pas. */
export const RETURN_KEY = "ms_payment_return";

/** Écran 4 de la maquette : paiement Mobile Money. */
export function PaymentForm({ type, id }: { type: PayableType; id: string }) {
  const ready = useRequireAuth();
  const t = useT();
  // Libellés du récapitulatif construits hors rendu : traduits à l'affichage
  const lineLabel = (label: string) =>
    ({ Livraison: t("Livraison", "Delivery"), "Frais de service": t("Frais de service", "Service fee"), "Numéro de retrait": t("Numéro de retrait", "Pickup number") })[label] ?? label;
  const [summary, setSummary] = useState<Summary | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("mtn_momo");
  const [methods, setMethods] = useState(OPERATORS);
  const card = method === "card";
  const [phone, setPhone] = useState("+229");
  const [payment, setPayment] = useState<Payment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const poll = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (ready) loadSummary(type, id).then(setSummary, (e: Error) => setError(e.message));
  }, [ready, type, id]);

  useEffect(() => {
    if (ready) apiFetch<{ value: PaymentMethod; label: string }[]>("/payment-methods").then(setMethods, () => {});
  }, [ready]);

  useEffect(() => () => clearTimeout(poll.current), []);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const typed = phone.replace(/\s/g, "");
      const p = await apiFetch<Payment>("/payments", {
        method: "POST",
        json: { payable_type: type, payable_id: Number(id), method, phone: card && typed.length <= 4 ? null : typed },
      });
      if (p.checkout_url) {
        // Carte : paiement sur la page sécurisée de FedaPay, puis retour sur /paiement/retour/<référence>
        sessionStorage.setItem(RETURN_KEY, JSON.stringify({ type, id }));
        window.location.assign(p.checkout_url);
        return;
      }
      setPayment(p);
      // La confirmation arrive par webhook côté serveur : on interroge l'état, de plus en
      // plus espacé (3 s → 15 s) pendant 15 min ; une coupure réseau ne l'interrompt pas.
      const started = Date.now();
      const check = async (delay: number) => {
        const s = await apiFetch<Payment>(`/payments/${p.reference}`).catch(() => null);
        if (s && s.status !== "pending") {
          setPayment(s);
          setBusy(false);
          return;
        }
        if (Date.now() - started > 15 * 60_000) {
          setBusy(false);
          setError(t("Toujours pas de réponse de l'opérateur. Si votre compte a été débité, vous recevrez la confirmation par SMS.", "Still no answer from the operator. If your account was charged, you will get the confirmation by SMS."));
          return;
        }
        poll.current = setTimeout(() => check(Math.min(delay * 1.5, 15_000)), delay);
      };
      poll.current = setTimeout(() => check(4_500), 3_000);
    } catch (err) {
      setError(err instanceof ApiError ? Object.values(err.errors)[0]?.[0] ?? err.message : t("Connexion impossible. Réessayez.", "Cannot connect. Please try again."));
      setBusy(false);
    }
  }

  if (payment?.status === "approved" && type === "order") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center lg:mx-auto lg:my-10 lg:max-w-xl lg:flex-none lg:rounded-3xl lg:bg-white lg:p-12 lg:shadow-float">
        <span className="flex size-16 items-center justify-center rounded-full bg-mint text-3xl text-forest">✓</span>
        <h1 className="font-display text-2xl font-semibold">{t("Commande payée", "Order paid")}</h1>
        <p className="text-sm text-muted">{t("Le vendeur la prépare. Suivez-la et montrez votre numéro de retrait au comptoir.", "The seller is preparing it. Follow it and show your pickup number at the counter.")}</p>
        <Link href={`/commandes/${id}`} className="mt-2 flex h-[52px] items-center rounded-2xl bg-lagoon px-6 font-semibold text-white">{t("Suivre ma commande", "Track my order")}</Link>
      </div>
    );
  }

  if (payment?.status === "approved") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center lg:mx-auto lg:my-10 lg:max-w-xl lg:flex-none lg:rounded-3xl lg:bg-white lg:p-12 lg:shadow-float">
        <span className="flex size-16 items-center justify-center rounded-full bg-mint text-3xl text-forest">✓</span>
        <h1 className="font-display text-2xl font-semibold">{t("Paiement confirmé", "Payment confirmed")}</h1>
        <p className="text-sm text-muted">{t("Vous recevez une confirmation par WhatsApp ou SMS. Votre reçu PDF est disponible.", "You will get a confirmation by WhatsApp or SMS. Your PDF receipt is available.")}</p>
        <Link href="/recus" className="mt-2 flex h-[52px] items-center rounded-2xl bg-lagoon px-6 font-semibold text-white">{t("Voir mes reçus", "See my receipts")}</Link>
        <Link href="/" className="text-sm font-semibold text-forest">{t("Retour à l'accueil", "Back to home")}</Link>
      </div>
    );
  }

  return (
    <form onSubmit={pay} className="flex flex-1 flex-col lg:mx-auto lg:my-10 lg:w-full lg:flex-none lg:overflow-hidden lg:rounded-3xl lg:shadow-float lg:max-w-xl">
      <header className="flex flex-col gap-[18px] bg-forest px-5 pt-6 pb-7 text-white">
        <div className="flex items-center gap-3">
          <BackLink href={summary?.back ?? "/"} variant="glass" />
          <h1 className="flex-1 font-display text-xl font-semibold">{t("Paiement", "Payment")}</h1>
          <LangSwitch tone="light" />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-mint-ink">{t("Total à payer", "Total to pay")}</span>
          <span className="font-display text-[32px] font-bold">{summary ? `${money(summary.total)} FCFA` : "…"}</span>
        </div>
      </header>

      <div className="mx-4 -mt-3.5 flex flex-col gap-2 rounded-[18px] bg-white px-4 py-3.5 text-sm">
        <div className="text-[15px] font-semibold">{summary?.title ?? t("Chargement…", "Loading…")}</div>
        {summary?.lines.map(([label, value]) => (
          <div key={label} className="flex justify-between text-muted">
            <span>{lineLabel(label)}</span>
            <span className="text-ink">{value}</span>
          </div>
        ))}
      </div>

      <h2 className="px-5 pt-[22px] pb-2.5 font-display text-base font-semibold">{t("Payer avec", "Pay with")}</h2>
      <div className="grid grid-cols-2 gap-2.5 px-5">
        {methods.map((o) => (
          <label key={o.value} className={`flex flex-col gap-2.5 rounded-2xl border-2 bg-white p-3.5 ${method === o.value ? "border-clay" : "border-transparent"}`}>
            <span className="flex items-center justify-between">
              <span className="flex size-9 items-center justify-center rounded-[10px] bg-sand text-forest">
                {o.value === "card" ? <WalletIcon /> : <PhoneIcon />}
              </span>
              <input type="radio" name="op" checked={method === o.value} onChange={() => setMethod(o.value)} className="m-0 size-5" />
            </span>
            <span className="text-sm font-semibold">{o.value === "card" ? t("Carte (Visa, Mastercard)", "Card (Visa, Mastercard)") : o.label}</span>
          </label>
        ))}
      </div>

      <div className="flex flex-col gap-1.5 px-5 pt-4">
        <label htmlFor="tel" className="text-[13px] font-semibold">{card ? t("Téléphone (facultatif, pour la confirmation par SMS)", "Phone (optional, for SMS confirmation)") : t("Numéro Mobile Money", "Mobile Money number")}</label>
        <input
          id="tel"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required={!card}
          pattern={card ? "\\+\\d[\\d\\s]{0,16}" : "\\+229\\s?\\d[\\d\\s]{7,12}"}
          placeholder="+229 01 __ __ __ __"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="h-[50px] rounded-[14px] border-2 border-sand-deep bg-white px-3.5 text-base font-medium outline-none focus:border-clay"
        />
        <span className="text-[13px] text-muted">
          {card
            ? t(
                "Vous allez être redirigé vers la page de paiement sécurisée FedaPay (Visa, Mastercard, validation 3-D Secure de votre banque).",
                "You will be taken to FedaPay's secure payment page (Visa, Mastercard, 3-D Secure check by your bank).",
              )
            : t("Une demande de confirmation arrivera sur votre téléphone.", "A confirmation request will arrive on your phone.")}
        </span>
      </div>

      <div className="mx-5 mt-4 flex items-start gap-2.5 rounded-[14px] bg-mint px-3.5 py-3 text-[13px] text-forest-dark">
        <InfoIcon className="shrink-0" />
        <span>{t("Un reçu PDF est généré automatiquement (utile pour un remboursement de frais de mission).", "A PDF receipt is created automatically.")}</span>
      </div>

      {payment?.status === "pending" && (
        <p role="status" className="mx-5 mt-3 text-sm font-medium text-forest">
          {t(
            "Validez le paiement sur votre téléphone… Vous pouvez quitter cette page : la confirmation arrivera aussi par SMS.",
            "Approve the payment on your phone… You can leave this page: the confirmation will also come by SMS.",
          )}
        </p>
      )}
      {payment && payment.status !== "pending" && (
        <p role="alert" className="mx-5 mt-3 text-sm font-medium text-clay-dark">{t("Paiement non abouti. Vous pouvez réessayer.", "Payment did not go through. You can try again.")}</p>
      )}
      {error && <p role="alert" className="mx-5 mt-3 text-sm font-medium text-clay-dark">{error}</p>}

      <div className="flex-1" />
      <div className="flex flex-col items-center gap-2.5 px-5 pt-3.5 pb-[22px]">
        <button type="submit" disabled={!summary || busy} className="h-14 w-full rounded-[18px] bg-lagoon text-base font-semibold text-white disabled:opacity-60">
          {busy ? t("En attente de confirmation…", "Waiting for confirmation…") : `${t("Payer", "Pay")} ${summary ? money(summary.total) : ""} FCFA`}
        </button>
        <span className="flex items-center gap-1.5 text-[13px] text-muted">
          <LockIcon size={14} />
          {t("Paiement sécurisé", "Secure payment")}
        </span>
      </div>
    </form>
  );
}
