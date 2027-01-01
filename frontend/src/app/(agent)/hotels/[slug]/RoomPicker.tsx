"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { CheckIcon, UserIcon } from "@/components/icons";
import { Num } from "@/components/motion/Num";
import { FORWARD } from "@/components/motion/Screen";
import { ApiError, apiFetch } from "@/lib/api";
import { money, nightsBetween } from "@/lib/format";
import type { Booking, RoomType } from "@/lib/types";
import { supportLink } from "@/lib/site";
import { useOnlinePayment } from "@/lib/useOnlinePayment";
import { ensureLoggedIn } from "@/lib/useSession";
import { useToday } from "@/lib/useToday";

/**
 * Chambres libres : les dates, reliées par un fil qui compte les nuits, puis une carte par type
 * de chambre. Récapitulatif « Je réserve » à droite sur PC, en barre collée en bas sur téléphone.
 */
export function RoomPicker({ hotel, rooms, initialCheckIn = "", initialCheckOut = "" }: { hotel: { name: string; phone?: string | null }; rooms: RoomType[]; initialCheckIn?: string; initialCheckOut?: string }) {
  const router = useRouter();
  const online = useOnlinePayment();
  const bookable = rooms.filter((r) => r.available_rooms !== 0);
  const [roomId, setRoomId] = useState(bookable[0]?.id);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Page quittée pour le paiement puis retrouvée avec « retour » : le bouton doit resservir
  useLayoutEffect(() => () => setBusy(false), []);

  const room = rooms.find((r) => r.id === roomId);
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const total = room && nights ? room.price_per_night * nights : 0;
  const today = useToday();

  async function book() {
    if (!room) return setError("Choisissez une chambre.");
    if (!nights) return setError("Choisissez vos dates d'arrivée et de départ.");
    if (!ensureLoggedIn(router, `${window.location.pathname}?check_in=${checkIn}&check_out=${checkOut}`)) return;
    setBusy(true);
    setError(null);
    try {
      const booking = await apiFetch<Booking>("/bookings", { method: "POST", json: { room_type_id: room.id, check_in: checkIn, check_out: checkOut } });
      router.push(`/paiement?type=booking&id=${booking.id}`, { transitionTypes: FORWARD });
    } catch (e) {
      setError(e instanceof ApiError ? Object.values(e.errors)[0]?.[0] ?? e.message : "Connexion impossible. Réessayez.");
      setBusy(false);
    }
  }

  if (!rooms.length) {
    return <p className="mx-5 rounded-[28px] bg-white p-6 text-center text-base text-muted lg:mx-0">Cet hôtel n&apos;a pas encore mis ses chambres en ligne.</p>;
  }

  const stay = nights ? `${nights} nuit${nights > 1 ? "s" : ""}` : "";
  const errorLine = error && <p key={error} role="alert" className="shake text-base font-bold text-flame">{error}</p>;
  // Paiement en ligne fermé : la chambre se réserve et se paie directement auprès de l'hôtel
  const wanted = `Bonjour, je souhaite réserver${room ? ` une chambre « ${room.name} »` : " une chambre"} à ${hotel.name}${nights ? ` du ${checkIn.split("-").reverse().join("/")} au ${checkOut.split("-").reverse().join("/")}` : ""}.`;
  const bookButton = !online ? (
    <a href={hotel.phone ? `tel:${hotel.phone}` : supportLink(wanted)} className="press flex h-14 shrink-0 items-center justify-center rounded-full bg-clay px-7 text-base font-bold text-white hover:bg-clay-dark">
      {hotel.phone ? "Appeler l'hôtel" : "Nous écrire"}
    </a>
  ) : (
    <button onClick={book} disabled={busy} className="press flex h-14 shrink-0 items-center justify-center rounded-full bg-clay px-7 text-base font-bold text-white hover:bg-clay-dark disabled:opacity-60">
      {busy ? "Un instant…" : "Je réserve"}
    </button>
  );

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8">
      <div className="flex flex-col gap-4 px-4 lg:px-0">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center rounded-[30px] bg-white px-4 py-3 shadow-card lg:px-7 lg:py-4">
          <DateField label="Arrivée" value={checkIn} min={today} onChange={setCheckIn} />
          <Nights n={nights} />
          <DateField label="Départ" value={checkOut} min={checkIn || today} onChange={setCheckOut} end />
        </div>

        <ul className="flex flex-col gap-3" aria-label="Types de chambre">
          {rooms.map((r) => {
            const full = r.available_rooms === 0;
            const selected = r.id === roomId && !full;
            return (
              <li key={r.id} className="reveal">
                <button
                  type="button"
                  onClick={() => setRoomId(r.id)}
                  disabled={full}
                  aria-pressed={selected}
                  className={`press relative flex w-full flex-col gap-3 rounded-[30px] p-5 text-left ${selected ? "bg-forest text-white shadow-lift" : "bg-white shadow-card"} ${full ? "opacity-60" : ""}`}
                >
                  <span className="flex items-start justify-between gap-4">
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="font-display text-lg leading-tight font-extrabold">{r.name}</span>
                      {r.description && <span className={`text-base leading-snug ${selected ? "text-white" : "text-muted"}`}>{r.description}</span>}
                    </span>
                    <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-300 ${selected ? "border-clay bg-clay text-white" : "border-sand-deep text-transparent"}`}>
                      <CheckIcon size={18} className={`transition-transform duration-400 ease-spring ${selected ? "scale-100" : "scale-0"}`} />
                    </span>
                  </span>
                  <span className="flex items-end justify-between gap-4">
                    <span className="flex flex-col gap-1 text-sm">
                      <People n={r.capacity} />
                      <Stock room={r} dark={selected} />
                    </span>
                    <span className="text-right">
                      <span className="block font-display text-xl leading-none font-black whitespace-nowrap">
                        <Num value={nights ? r.price_per_night * nights : r.price_per_night} /> F
                      </span>
                      <span className={`text-sm ${selected ? "text-white" : "text-muted"}`}>{stay ? `pour ${stay}` : "la nuit"}</span>
                      {nights > 1 && <span className={`block text-sm ${selected ? "text-white" : "text-muted"}`}>{money(r.price_per_night)} F la nuit</span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* PC : récapitulatif */}
      <aside className="sticky top-28 hidden flex-col gap-4 rounded-[34px] bg-white p-6 shadow-lift lg:flex">
        <span className="text-base text-muted">{room ? `1 chambre « ${room.name} »${stay && ` pour ${stay}`}` : "Choisissez une chambre"}</span>
        <span className="font-display text-2xl leading-none font-black">{total ? <><Num value={total} /> F</> : <span className="text-lg text-muted">Choisissez vos dates</span>}</span>
        {bookButton}
        {errorLine}
        <ul className="flex flex-col gap-1.5 text-base text-muted">
          {online ? (
            <>
              <li>Paiement MTN MoMo ou Moov Money à l&apos;étape suivante</li>
              <li>Chambre bloquée pendant le paiement</li>
              <li>Reçu PDF envoyé après paiement</li>
            </>
          ) : (
            <>
              {hotel.phone && <li className="font-bold text-ink">{hotel.phone}</li>}
              <li>Vous réservez et payez directement auprès de l&apos;hôtel</li>
            </>
          )}
        </ul>
      </aside>

      <div className="sticky bottom-0 z-10 flex flex-col gap-2 rounded-t-[30px] bg-white px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-12px_36px_rgb(18_54_42/0.14)] lg:hidden">
        {errorLine}
        <div className="flex items-center gap-4">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm text-muted">{room ? `${room.name}${stay ? ` · ${stay}` : ""}` : "Choisissez une chambre"}</span>
            <span className="font-display text-xl leading-tight font-black whitespace-nowrap">{total ? <><Num value={total} /> F</> : <span className="text-base">Choisissez vos dates</span>}</span>
          </div>
          {bookButton}
        </div>
      </div>
    </div>
  );
}

function DateField({ label, value, min, onChange, end = false }: { label: string; value: string; min?: string; onChange: (v: string) => void; end?: boolean }) {
  return (
    <label className={`flex min-w-0 flex-col gap-0.5 ${end ? "items-end text-right" : ""}`}>
      <span className="text-sm text-muted">{label}</span>
      <input type="date" min={min} value={value} onChange={(e) => onChange(e.target.value)} className={`date-tap h-8 w-full min-w-0 bg-transparent text-base font-bold outline-none focus-visible:text-clay ${end ? "text-right" : ""}`} />
    </label>
  );
}

/** Le fil entre l'arrivée et le départ : il se trace quand les deux dates sont là, avec le nombre de nuits. */
function Nights({ n }: { n: number }) {
  return (
    <span className="relative mx-1 flex h-14 w-[84px] items-center justify-center lg:w-40">
      <svg viewBox="0 0 84 56" aria-hidden="true" className="absolute inset-0 size-full">
        <path d="M4 44C14 14 28 6 42 6A20 20 0 1 1 41.9 6C56 6 70 14 80 44" fill="none" stroke="var(--color-sand-deep)" strokeWidth="5" strokeLinecap="round" />
        {n > 0 && <path key={n} d="M4 44C14 14 28 6 42 6A20 20 0 1 1 41.9 6C56 6 70 14 80 44" pathLength="1" fill="none" stroke="var(--color-clay)" strokeWidth="5" strokeLinecap="round" className="draw [--draw:0.9s]" />}
      </svg>
      <span key={n} aria-live="polite" className="pop relative -mt-1 font-display text-base leading-none font-black">
        {n || "?"}
        <span className="sr-only"> nuit{n > 1 ? "s" : ""}</span>
      </span>
    </span>
  );
}

function People({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-0.5" role="img" aria-label={`${n} personne${n > 1 ? "s" : ""} maximum`}>
      {n <= 4 ? Array.from({ length: n }, (_, i) => <UserIcon key={i} size={17} />) : (<><UserIcon size={17} /><span className="font-bold">× {n}</span></>)}
    </span>
  );
}

function Stock({ room, dark }: { room: RoomType; dark: boolean }) {
  if (room.available_rooms === undefined) return null;
  if (room.available_rooms === 0) return <span className="font-bold text-clay-dark">Complet à ces dates</span>;
  if (room.available_rooms <= 2) return <span className={`font-bold ${dark ? "text-sun" : "text-flame"}`}>Plus que {room.available_rooms} chambre{room.available_rooms > 1 ? "s" : ""}</span>;
  return null;
}
