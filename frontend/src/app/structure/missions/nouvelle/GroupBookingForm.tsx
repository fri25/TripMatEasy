"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BedIcon, GroupIcon } from "@/components/icons";
import { CityCombobox } from "@/components/CityCombobox";
import { BackLink } from "@/components/ui";
import { useRememberedCity } from "@/lib/city";
import { API_BASE, ApiError, apiFetch, session } from "@/lib/api";
import { money } from "@/lib/format";
import type { User } from "@/lib/types";
import { useRequireAuth } from "@/lib/useSession";

interface Member {
  name: string;
  phone: string;
}

interface Mission {
  id: number;
  total_amount: number;
  members: { id: number; name: string; booking: { partner: { name: string } } | null }[];
}

/**
 * Écran 5 de la maquette : demande de groupe.
 * Création → proposition de répartition → validation → devis ou paiement groupé.
 */
export function GroupBookingForm() {
  const router = useRouter();
  const ready = useRequireAuth();
  const [me, setMe] = useState<User | null>(null);
  const [title, setTitle] = useState("");
  const remembered = useRememberedCity();
  const [picked, setPicked] = useState<string | null>(null);
  const city = picked ?? remembered;
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rooms, setRooms] = useState(1);
  const [members, setMembers] = useState<Member[]>([{ name: "", phone: "+229" }]);
  const [meals, setMeals] = useState(true);
  const [mission, setMission] = useState<Mission | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready) apiFetch<User>("/me").then(setMe, () => {});
  }, [ready]);

  const update = (i: number, patch: Partial<Member>) => {
    setMission(null);
    setMembers((m) => m.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  };

  /** Crée la mission puis valide la répartition proposée par la plateforme. */
  async function ensureAllocated(): Promise<Mission> {
    if (mission) return mission;
    const created = await apiFetch<{ id: number }>("/structure/missions", {
      method: "POST",
      json: {
        title, city, start_date: from, end_date: to, rooms_count: rooms,
        meal_plans: meals ? ["breakfast", "lunch", "dinner"] : [],
        members: members.map((m) => ({ ...m, phone: m.phone.replace(/\s/g, "") })),
      },
    });
    const { plan } = await apiFetch<{ plan: { room_type_id: number; rooms: number }[] }>(`/structure/missions/${created.id}/proposal`);
    const allocated = await apiFetch<Mission>(`/structure/missions/${created.id}/allocate`, { method: "POST", json: { plan } });
    setMission(allocated);
    return allocated;
  }

  async function run(action: (m: Mission) => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action(await ensureAllocated());
    } catch (e) {
      setError(e instanceof ApiError ? (e.status === 403 ? "Réservé aux gestionnaires de structure habilités." : Object.values(e.errors)[0]?.[0] ?? e.message) : "Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const downloadQuote = () =>
    run(async (m) => {
      const res = await fetch(`${API_BASE}/structure/missions/${m.id}/quote`, { headers: { Authorization: `Bearer ${session.token()}` } });
      const url = URL.createObjectURL(await res.blob());
      Object.assign(document.createElement("a"), { href: url, download: `devis-mission-${m.id}.pdf` }).click();
      URL.revokeObjectURL(url);
    });

  const pay = () => run(async (m) => router.push(`/paiement?type=group_booking&id=${m.id}`));

  const input = "border-0 bg-transparent p-0 text-[15px] font-semibold text-ink outline-none min-w-0";

  return (
    <div className="flex flex-1 flex-col lg:mx-auto lg:my-10 lg:w-full lg:flex-none lg:overflow-hidden lg:rounded-3xl lg:shadow-float lg:max-w-3xl">
      <header className="flex flex-col gap-3.5 bg-forest px-5 pt-6 pb-[22px] text-white">
        <div className="flex items-center gap-3">
          <BackLink href="/" variant="glass" />
          <span className="rounded-[10px] bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold tracking-[0.08em] text-mint-ink uppercase">Espace structure</span>
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[23px] font-semibold">Réservation de groupe</h1>
          <span className="text-[13px] text-mint-ink">{me?.structure?.name ?? "Ministère, direction ou projet"}</span>
        </div>
      </header>

      <div className="flex flex-col gap-2.5 px-5 pt-4">
        <div className="flex flex-col rounded-2xl bg-white">
          <label className="flex flex-col gap-0.5 border-b border-line px-3.5 py-2.5">
            <span className="text-[11px] text-muted">Intitulé de la mission</span>
            <input required placeholder="Ex. Contrôle des écoles" value={title} onChange={(e) => (setMission(null), setTitle(e.target.value))} className={input} />
          </label>
          <div className="grid grid-cols-2">
            <div className="flex flex-col gap-0.5 px-3.5 py-2.5">
              <span className="text-[11px] text-muted" aria-hidden>Ville</span>
              <CityCombobox value={city} onChange={(slug) => (setMission(null), setPicked(slug))} label="Ville de la mission" inputClassName={input} />
            </div>
            <fieldset className="flex flex-col gap-0.5 border-l border-line px-3.5 py-2.5">
              <legend className="sr-only">Dates</legend>
              <span className="text-[11px] text-muted">Dates</span>
              <input type="date" aria-label="Du" value={from} onChange={(e) => (setMission(null), setFrom(e.target.value))} className={`${input} text-[13px]`} />
              <input type="date" aria-label="Au" value={to} min={from} onChange={(e) => (setMission(null), setTo(e.target.value))} className={`${input} text-[13px]`} />
            </fieldset>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <div className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-3">
            <span className="flex flex-col">
              <span className="text-[11px] text-muted">Agents</span>
              <span className="font-display text-[22px] font-bold">{members.length}</span>
            </span>
            <GroupIcon className="text-clay" />
          </div>
          <label className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-3">
            <span className="flex flex-col">
              <span className="text-[11px] text-muted">Chambres</span>
              <input type="number" min={1} max={200} value={rooms} onChange={(e) => (setMission(null), setRooms(Math.max(1, Number(e.target.value))))} className="w-16 bg-transparent font-display text-[22px] font-bold outline-none" />
            </span>
            <BedIcon className="text-clay" />
          </label>
        </div>
      </div>

      <div className="flex items-center justify-between px-5 pt-[18px] pb-2">
        <h2 className="font-display text-base font-semibold">Liste des agents</h2>
        <button type="button" onClick={() => (setMission(null), setMembers((m) => [...m, { name: "", phone: "+229" }]))} className="h-9 rounded-xl bg-mint px-3.5 text-[13px] font-semibold text-forest">
          + Ajouter
        </button>
      </div>
      <ol className="mx-5 flex flex-col rounded-2xl bg-white">
        {members.map((m, i) => (
          <li key={i} className="flex items-center gap-2.5 border-b border-line px-3.5 py-2.5 text-sm last:border-0">
            <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-blush text-xs font-semibold text-clay-dark">{i + 1}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <input aria-label={`Nom de l'agent ${i + 1}`} placeholder="Nom de l'agent" value={m.name} onChange={(e) => update(i, { name: e.target.value })} className={input} />
              <input aria-label={`Téléphone de l'agent ${i + 1}`} type="tel" value={m.phone} onChange={(e) => update(i, { phone: e.target.value })} className="bg-transparent text-xs text-muted outline-none" />
            </span>
            <span className="shrink-0 text-xs text-muted">{mission?.members[i]?.booking?.partner.name ?? "Hôtel à attribuer"}</span>
          </li>
        ))}
      </ol>

      <label className="mx-5 mt-3 flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 text-sm">
        <input type="checkbox" checked={meals} onChange={(e) => (setMission(null), setMeals(e.target.checked))} className="m-0 size-5" />
        <span className="flex flex-col gap-0.5">
          <span className="font-semibold">Ajouter les repas du groupe</span>
          <span className="text-xs text-muted">Petit-déjeuner, déjeuner, dîner</span>
        </span>
      </label>

      {error && <p role="alert" className="mx-5 mt-3 text-sm font-medium text-clay-dark">{error}</p>}

      <div className="flex-1" />
      <div className="sticky bottom-0 mt-6 flex flex-col gap-3 border-t border-line bg-white px-5 pt-3.5 pb-5 lg:static">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] text-muted">Total estimé · facture globale</span>
          <span className="font-display text-xl font-bold">{mission ? `${money(mission.total_amount)} FCFA` : "—"}</span>
        </div>
        <div className="flex gap-2.5">
          <button type="button" onClick={downloadQuote} disabled={busy} className="h-[52px] flex-1 rounded-2xl border-2 border-forest bg-white text-sm font-semibold text-forest disabled:opacity-60">
            Télécharger le devis
          </button>
          <button type="button" onClick={pay} disabled={busy} className="h-[52px] flex-1 rounded-2xl bg-lagoon text-sm font-semibold text-white disabled:opacity-60">
            {busy ? "Un instant…" : "Valider et payer"}
          </button>
        </div>
      </div>
    </div>
  );
}
