"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarIcon, UserIcon } from "@/components/icons";
import { useToday } from "@/lib/useToday";
import { ApiError, apiFetch } from "@/lib/api";
import { money, nightsBetween } from "@/lib/format";
import type { Booking, RoomType } from "@/lib/types";
import { ensureLoggedIn } from "@/lib/useSession";

/**
 * Tableau des disponibilités, comme sur les sites de réservation :
 * dates en haut (cadre jaune), puis une ligne par type de chambre (personnes, prix du séjour, choix)
 * et le récapitulatif « Je réserve » à droite sur PC, en barre collée en bas sur téléphone.
 */
export function RoomPicker({ rooms, initialCheckIn = "", initialCheckOut = "" }: { rooms: RoomType[]; initialCheckIn?: string; initialCheckOut?: string }) {
  const router = useRouter();
  const bookable = rooms.filter((r) => r.available_rooms !== 0);
  const [roomId, setRoomId] = useState(bookable[0]?.id);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
      router.push(`/paiement?type=booking&id=${booking.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? Object.values(e.errors)[0]?.[0] ?? e.message : "Connexion impossible. Réessayez.");
      setBusy(false);
    }
  }

  if (!rooms.length) {
    return <p className="mx-5 rounded-2xl bg-white p-5 text-center text-sm text-muted lg:mx-0">Cet hôtel n&apos;a pas encore mis ses chambres en ligne.</p>;
  }

  const stay = nights ? `${nights} nuit${nights > 1 ? "s" : ""}` : "";
  const priceOf = (r: RoomType) => (nights ? r.price_per_night * nights : r.price_per_night);
  const errorLine = error && <p role="alert" className="text-sm font-medium text-clay-dark">{error}</p>;

  return (
    <div className="flex flex-col gap-4">
      {/* Dates du séjour */}
      <div className="mx-5 flex items-stretch gap-1 rounded-2xl border-[3px] border-sun bg-sun lg:mx-0 lg:max-w-2xl">
        <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-white px-3.5 py-2.5">
          <CalendarIcon className="shrink-0 text-clay" />
          <label className="flex min-w-0 flex-1 flex-col">
            <span className="text-[11px] text-muted">Arrivée</span>
            <input type="date" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="w-full min-w-0 bg-transparent text-[15px] font-semibold outline-none" />
          </label>
          <label className="flex min-w-0 flex-1 flex-col border-l border-line pl-3">
            <span className="text-[11px] text-muted">Départ</span>
            <input type="date" min={checkIn || today} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="w-full min-w-0 bg-transparent text-[15px] font-semibold outline-none" />
          </label>
        </div>
        <div className="hidden w-24 flex-col items-center justify-center rounded-xl bg-white text-center lg:flex">
          <span className="text-[11px] text-muted">Nuits</span>
          <span className="text-[15px] font-semibold">{nights || "–"}</span>
        </div>
      </div>

      {/* PC : tableau */}
      <div className="hidden overflow-hidden rounded-2xl border border-forest/30 bg-white lg:grid lg:grid-cols-[minmax(0,1fr)_110px_170px_130px_250px]">
        {["Type de chambre", "Personnes", stay ? `Prix pour ${stay}` : "Prix par nuit", "Choisir", ""].map((h, i) => (
          <div key={i} className="bg-forest px-4 py-3 text-[13px] font-semibold text-white">{h}</div>
        ))}
        {rooms.map((r, i) => {
          const full = r.available_rooms === 0;
          const selected = r.id === roomId;
          return (
            <div key={r.id} className={`contents ${full ? "text-muted" : ""}`}>
              <div className={`flex flex-col gap-1 border-t border-r border-line px-4 py-4 ${selected ? "bg-mint/50" : ""}`}>
                <span className="text-[15px] font-bold text-lagoon underline">{r.name}</span>
                {r.description && <span className="text-[13px] text-muted">{r.description}</span>}
                <Stock room={r} />
              </div>
              <div className={`border-t border-r border-line px-4 py-4 ${selected ? "bg-mint/50" : ""}`}>
                <People n={r.capacity} />
              </div>
              <div className={`flex flex-col border-t border-r border-line px-4 py-4 ${selected ? "bg-mint/50" : ""}`}>
                <span className="font-display text-lg font-bold">{money(priceOf(r))} FCFA</span>
                {nights > 1 && <span className="text-xs text-muted">{money(r.price_per_night)} FCFA / nuit</span>}
              </div>
              <div className={`border-t border-r border-line px-4 py-4 ${selected ? "bg-mint/50" : ""}`}>
                <ChooseButton room={r} selected={selected} onChoose={() => setRoomId(r.id)} />
              </div>
              {i === 0 && (
                <div className="flex flex-col gap-3 border-t border-line bg-white p-4" style={{ gridColumn: 5, gridRow: `2 / span ${rooms.length}` }}>
                  <div className="sticky top-24 flex flex-col gap-3">
                    {room ? (
                      <span className="text-[13px]">
                        1 chambre « {room.name} »{stay && ` pour ${stay}`}
                      </span>
                    ) : (
                      <span className="text-[13px] text-muted">Choisissez une chambre</span>
                    )}
                    <span className="font-display text-2xl font-bold">{total ? `${money(total)} FCFA` : "—"}</span>
                    <button onClick={book} disabled={busy} className="flex h-12 items-center justify-center rounded-lg bg-lagoon text-[15px] font-semibold text-white hover:bg-lagoon-dark disabled:opacity-60">
                      {busy ? "Un instant…" : "Je réserve"}
                    </button>
                    {errorLine}
                    <ul className="flex flex-col gap-1 text-xs text-muted">
                      <li>• Paiement MTN MoMo ou Moov Money à l&apos;étape suivante</li>
                      <li>• Chambre bloquée pendant le paiement</li>
                      <li>• Reçu officiel envoyé après paiement</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Téléphone : une carte par chambre */}
      <ul className="flex flex-col gap-2.5 px-5 lg:hidden">
        {rooms.map((r) => {
          const selected = r.id === roomId;
          return (
            <li key={r.id} className={`flex flex-col gap-2 rounded-2xl border-2 bg-white p-3.5 ${selected ? "border-lagoon" : "border-transparent"} ${r.available_rooms === 0 ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15px] font-bold text-lagoon">{r.name}</span>
                  {r.description && <span className="text-xs text-muted">{r.description}</span>}
                </div>
                <People n={r.capacity} />
              </div>
              <Stock room={r} />
              <div className="flex items-end justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-[11px] text-muted">{stay ? `Prix pour ${stay}` : "Prix par nuit"}</span>
                  <span className="font-display text-lg leading-tight font-bold">{money(priceOf(r))} FCFA</span>
                </div>
                <ChooseButton room={r} selected={selected} onChoose={() => setRoomId(r.id)} />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-0 z-10 flex flex-col gap-2 border-t border-line bg-white px-5 pt-3 pb-4 lg:hidden">
        {errorLine}
        <div className="flex items-center gap-3.5">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-xs text-muted">{room ? `${room.name}${stay ? ` · ${stay}` : ""}` : "Choisissez une chambre"}</span>
            <span className="font-display text-xl font-bold">{total ? `${money(total)} FCFA` : "—"}</span>
          </div>
          <button onClick={book} disabled={busy} className="flex h-[52px] items-center rounded-xl bg-lagoon px-6 text-[15px] font-semibold text-white disabled:opacity-60">
            {busy ? "Un instant…" : "Je réserve"}
          </button>
        </div>
      </div>
    </div>
  );
}

function People({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-0.5 text-ink" aria-label={`${n} personne${n > 1 ? "s" : ""} maximum`}>
      {n <= 4 ? Array.from({ length: n }, (_, i) => <UserIcon key={i} className="size-4" />) : (<><UserIcon className="size-4" /><span className="text-[13px] font-semibold">× {n}</span></>)}
    </span>
  );
}

function Stock({ room }: { room: RoomType }) {
  if (room.available_rooms === undefined) return null;
  if (room.available_rooms === 0) return <span className="text-xs font-semibold text-clay-dark">Complet à ces dates</span>;
  if (room.available_rooms <= 2) return <span className="text-xs font-semibold text-flame">Plus que {room.available_rooms} chambre{room.available_rooms > 1 ? "s" : ""}</span>;
  return null;
}

function ChooseButton({ room, selected, onChoose }: { room: RoomType; selected: boolean; onChoose: () => void }) {
  if (room.available_rooms === 0) return <span className="text-xs text-muted">Indisponible</span>;
  return (
    <button
      type="button"
      onClick={onChoose}
      aria-pressed={selected}
      className={`h-10 rounded-lg px-4 text-[13px] font-semibold ${selected ? "bg-lagoon text-white" : "border border-lagoon bg-white text-lagoon hover:bg-mint"}`}
    >
      {selected ? "✓ Choisie" : "Choisir"}
    </button>
  );
}
