"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToday } from "@/lib/useToday";
import { ApiError, apiFetch } from "@/lib/api";
import { money, nightsBetween } from "@/lib/format";
import type { Booking, RoomType } from "@/lib/types";
import { ensureLoggedIn } from "@/lib/useSession";

/** Choix de la chambre, des dates et lancement de la réservation (écran 2). */
export function RoomPicker({ rooms, initialCheckIn = "", initialCheckOut = "" }: { rooms: RoomType[]; initialCheckIn?: string; initialCheckOut?: string }) {
  const router = useRouter();
  const [roomId, setRoomId] = useState(rooms[0]?.id);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const room = rooms.find((r) => r.id === roomId);
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const total = room && nights ? room.price_per_night * nights : 0;
  const today = useToday();

  async function book() {
    if (!room || !nights) return setError("Choisissez vos dates d'arrivée et de départ.");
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

  return (
    <>
      <h2 className="px-5 pt-5 pb-2.5 font-display text-base font-semibold">Choisir une chambre</h2>
      <div className="flex flex-col gap-2.5 px-5">
        {rooms.map((r) => (
          <label key={r.id} className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 bg-white px-3.5 py-3 lg:bg-sand ${r.id === roomId ? "border-clay" : "border-transparent"}`}>
            <input type="radio" name="chambre" checked={r.id === roomId} onChange={() => setRoomId(r.id)} className="m-0 size-5" />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{r.name}</span>
              {r.description && <span className="text-xs text-muted">{r.description}</span>}
            </span>
            <span className="font-display text-sm font-bold">{money(r.price_per_night)} FCFA</span>
          </label>
        ))}
      </div>

      <div className="mx-5 mt-3.5 grid grid-cols-3 rounded-2xl bg-white lg:grid-cols-[1fr_1fr_64px] lg:bg-sand">
        <label className="flex flex-col gap-0.5 px-3.5 py-3">
          <span className="text-[11px] text-muted">Arrivée</span>
          <input type="date" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="w-full min-w-0 bg-transparent text-sm font-semibold outline-none" />
        </label>
        <label className="flex flex-col gap-0.5 border-l border-line px-3.5 py-3">
          <span className="text-[11px] text-muted">Départ</span>
          <input type="date" min={checkIn || today} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="w-full min-w-0 bg-transparent text-sm font-semibold outline-none" />
        </label>
        <div className="flex flex-col gap-0.5 border-l border-line px-3.5 py-3">
          <span className="text-[11px] text-muted">Nuits</span>
          <span className="text-sm font-semibold">{nights || "–"}</span>
        </div>
      </div>

      {error && <p role="alert" className="mx-5 mt-3 text-sm font-medium text-clay-dark">{error}</p>}

      <div className="flex-1" />
      <div className="sticky bottom-0 mt-6 flex items-center gap-3.5 border-t border-line bg-white px-5 pt-3.5 pb-5 lg:static lg:mt-5">
        <div className="flex flex-1 flex-col">
          <span className="text-xs text-muted">Total du séjour</span>
          <span className="font-display text-xl font-bold">{total ? `${money(total)} FCFA` : "—"}</span>
        </div>
        <button onClick={book} disabled={busy} className="flex h-[52px] items-center rounded-2xl bg-lagoon px-[22px] text-[15px] font-semibold text-white disabled:opacity-60">
          {busy ? "Un instant…" : "Réserver et payer"}
        </button>
      </div>
    </>
  );
}
