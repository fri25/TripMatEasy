"use client";

import { useCallback, useState } from "react";
import { Button, Empty, Field, inputCls, Loading, PageTitle, Panel } from "@/components/dashboard/ui";
import { ArrowIcon, PlusIcon } from "@/components/icons";
import { errorMessage, useResource } from "@/lib/dashboard";
import { money } from "@/lib/format";
import { useToday } from "@/lib/useToday";
import { usePartner } from "../PartnerContext";

interface Room {
  id: number;
  name: string;
  description: string | null;
  capacity: number;
  quantity: number;
  price_per_night: number;
  is_active: boolean;
}

interface CalendarDay {
  date: string;
  stock: number;
  booked: number;
  price: number;
  custom: boolean;
}

const EMPTY: Omit<Room, "id"> = { name: "", description: "", capacity: 1, quantity: 1, price_per_night: 0, is_active: true };

/** Types de chambres, tarifs et calendrier des disponibilités (CDC 4.3.2 et 4.3.3). */
export default function RoomsPage() {
  const { current, pfetch } = usePartner();
  const profile = useResource(useCallback(() => (current ? pfetch<{ room_types: Room[] }>("/profile") : Promise.resolve(null)), [current, pfetch]));
  const [editing, setEditing] = useState<(Omit<Room, "id"> & { id?: number }) | null>(null);
  const [calendarRoom, setCalendarRoom] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    try {
      await pfetch(editing.id ? `/room-types/${editing.id}` : "/room-types", { method: editing.id ? "PUT" : "POST", json: editing });
      setEditing(null);
      profile.reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const rooms = profile.data?.room_types ?? [];
  const selected = calendarRoom ?? rooms[0]?.id ?? null;

  return (
    <>
      <PageTitle title="Chambres et calendrier" subtitle="Tarifs par nuit, nombre de chambres et fermetures ponctuelles." action={<Button onClick={() => setEditing({ ...EMPTY })}><PlusIcon size={15} /> Type de chambre</Button>} />

      {editing && (
        <Panel title={editing.id ? `Modifier « ${editing.name} »` : "Nouveau type de chambre"} className="mb-5">
          <form onSubmit={save} className="grid gap-4 p-4 lg:grid-cols-3 lg:p-5">
            <Field label="Nom"><input required className={inputCls} placeholder="Chambre climatisée" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Description"><input className={inputCls} placeholder="Lit double · salle d'eau privée" value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
            <Field label="Prix par nuit (FCFA)"><input required type="number" min={0} step={500} className={inputCls} value={editing.price_per_night} onChange={(e) => setEditing({ ...editing, price_per_night: Number(e.target.value) })} /></Field>
            <Field label="Nombre de chambres"><input required type="number" min={0} className={inputCls} value={editing.quantity} onChange={(e) => setEditing({ ...editing, quantity: Number(e.target.value) })} /></Field>
            <Field label="Personnes par chambre"><input type="number" min={1} max={10} className={inputCls} value={editing.capacity} onChange={(e) => setEditing({ ...editing, capacity: Number(e.target.value) })} /></Field>
            <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold">
              <input type="checkbox" className="size-5" checked={editing.is_active} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} />
              Proposée à la réservation
            </label>
            {error && <p role="alert" className="text-sm font-medium text-clay-dark lg:col-span-3">{error}</p>}
            <div className="flex gap-2 lg:col-span-3">
              <Button type="submit">Enregistrer</Button>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Annuler</Button>
            </div>
          </form>
        </Panel>
      )}

      <Panel title="Types de chambres" className="mb-5">
        {!profile.data ? <Loading /> : rooms.length === 0 ? <Empty>Ajoutez votre premier type de chambre.</Empty> : (
          <ul className="divide-y divide-line">
            {rooms.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3 lg:px-5">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold">{r.name} {!r.is_active && <span className="text-xs font-normal text-muted">(masquée)</span>}</span>
                  <span className="text-xs text-muted">{r.description} · {r.quantity} chambre(s) · {r.capacity} pers.</span>
                </span>
                <span className="font-display font-bold">{money(r.price_per_night)} F/nuit</span>
                <Button size="sm" variant="ghost" onClick={() => setEditing({ ...r })}>Modifier</Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {rooms.length > 0 && selected && (
        <Calendar
          key={selected}
          rooms={rooms}
          roomId={selected}
          onRoom={setCalendarRoom}
          pfetch={pfetch}
        />
      )}
    </>
  );
}

const weekday = new Intl.DateTimeFormat("fr-FR", { weekday: "short" });
const dayNum = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

function Calendar({
  rooms,
  roomId,
  onRoom,
  pfetch,
}: {
  rooms: Room[];
  roomId: number;
  onRoom: (id: number) => void;
  pfetch: ReturnType<typeof usePartner>["pfetch"];
}) {
  const [offset, setOffset] = useState(0);
  const today = useToday();
  const from = today ? new Date(Date.parse(today) + offset * 14 * 86_400_000).toISOString().slice(0, 10) : "";
  const { data, reload } = useResource(
    useCallback(() => (from ? pfetch<{ days: CalendarDay[] }>(`/room-types/${roomId}/availability?from=${from}`) : Promise.resolve(null)), [pfetch, roomId, from]),
  );
  const [draft, setDraft] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const room = rooms.find((r) => r.id === roomId);

  async function submit() {
    setBusy(true);
    const days = Object.entries(draft).map(([date, available]) => ({ date, available }));
    await pfetch(`/room-types/${roomId}/availability`, { method: "PUT", json: { days } });
    setDraft({});
    setBusy(false);
    reload();
  }

  return (
    <Panel
      title="Calendrier des disponibilités"
      action={
        <select value={roomId} onChange={(e) => onRoom(Number(e.target.value))} className="h-9 rounded-2xl border-2 border-line bg-white px-2 text-sm font-semibold">
          {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      }
    >
      <div className="flex flex-col gap-4 p-4 lg:p-5">
        <p className="text-sm text-muted">
          Nombre de chambres « {room?.name} » ouvertes chaque nuit. Mettez 0 pour fermer une date. Par défaut : {room?.quantity}.
        </p>
        <div className="flex items-center justify-between">
          <Button size="sm" variant="ghost" disabled={offset === 0} onClick={() => setOffset((o) => o - 1)}><ArrowIcon size={14} className="rotate-180" /> 14 jours</Button>
          <Button size="sm" variant="ghost" onClick={() => setOffset((o) => o + 1)}>14 jours <ArrowIcon size={14} /></Button>
        </div>
        {!data ? <Loading /> : (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {data.days.map((d) => {
              const value = draft[d.date] ?? d.stock;
              const free = value - d.booked;
              return (
                <label key={d.date} className={`flex flex-col gap-1 rounded-2xl border-2 p-2 text-center ${draft[d.date] !== undefined ? "border-clay" : d.custom ? "border-sand-deep" : "border-transparent"} ${value === 0 ? "bg-line" : "bg-sand"}`}>
                  <span className="text-[11px] text-muted capitalize">{weekday.format(new Date(d.date))}</span>
                  <span className="text-xs font-semibold">{dayNum.format(new Date(d.date))}</span>
                  <input
                    type="number"
                    min={0}
                    aria-label={`Chambres ouvertes le ${d.date}`}
                    value={value}
                    onChange={(e) => setDraft({ ...draft, [d.date]: Math.max(0, Number(e.target.value)) })}
                    className="h-9 w-full rounded-lg bg-white text-center text-sm font-semibold outline-none"
                  />
                  <span className={`text-[11px] ${free <= 0 ? "font-semibold text-clay-dark" : "text-muted"}`}>
                    {d.booked} réservée{d.booked > 1 ? "s" : ""} · {free <= 0 ? "complet" : `${free} libre${free > 1 ? "s" : ""}`}
                  </span>
                </label>
              );
            })}
          </div>
        )}
        {Object.keys(draft).length > 0 && (
          <div className="flex gap-2">
            <Button onClick={submit} disabled={busy}>Enregistrer {Object.keys(draft).length} modification(s)</Button>
            <Button variant="ghost" onClick={() => setDraft({})}>Annuler</Button>
          </div>
        )}
      </div>
    </Panel>
  );
}
