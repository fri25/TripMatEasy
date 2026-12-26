"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BedIcon, GroupIcon, PlusIcon } from "@/components/icons";
import { CityCombobox } from "@/components/CityCombobox";
import { Num } from "@/components/motion/Num";
import { CTA, PageHeader } from "@/components/ui";
import { useRememberedCity } from "@/lib/city";
import { API_BASE, ApiError, apiFetch, session } from "@/lib/api";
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

  const input = "border-0 bg-transparent p-0 text-[16px] font-bold text-ink outline-none min-w-0 w-full placeholder:font-normal placeholder:text-muted";
  const card = "rounded-[26px] bg-white shadow-card transition-shadow focus-within:shadow-[0_0_0_2px_var(--color-clay)]";

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Réservation de groupe" subtitle={me?.structure?.name ?? "Ministère, direction ou projet"} back="/structure" />

      <div className="flex flex-1 flex-col lg:mx-auto lg:w-full lg:max-w-3xl lg:flex-none lg:pt-6">
      <div className="rise flex flex-col gap-3 px-4 pt-5">
        <div className={`flex flex-col ${card}`}>
          <label className="flex flex-col gap-0.5 border-b border-line px-5 py-3.5">
            <span className="text-[13px] text-muted">Intitulé de la mission</span>
            <input required placeholder="Ex. Contrôle des écoles" value={title} onChange={(e) => (setMission(null), setTitle(e.target.value))} className={input} />
          </label>
          <div className="grid grid-cols-2">
            <div className="flex min-w-0 flex-col gap-0.5 px-5 py-3.5">
              <span className="text-[13px] text-muted" aria-hidden>Ville</span>
              <CityCombobox value={city} onChange={(slug) => (setMission(null), setPicked(slug))} label="Ville de la mission" inputClassName={input} />
            </div>
            <fieldset className="flex flex-col gap-0.5 min-w-0 border-l border-line px-4 py-3.5">
              <legend className="sr-only">Dates</legend>
              <span className="text-[13px] text-muted">Dates</span>
              <input type="date" aria-label="Du" value={from} onChange={(e) => (setMission(null), setFrom(e.target.value))} className={`${input} min-h-8 text-[14px]`} />
              <input type="date" aria-label="Au" value={to} min={from} onChange={(e) => (setMission(null), setTo(e.target.value))} className={`${input} min-h-8 text-[14px]`} />
            </fieldset>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className={`flex items-center justify-between px-5 py-4 ${card}`}>
            <span className="flex flex-col">
              <span className="text-[13px] text-muted">Agents</span>
              <span key={members.length} className="bump font-display text-[28px] leading-none font-black">{members.length}</span>
            </span>
            <GroupIcon size={26} className="text-clay" />
          </div>
          <label className={`flex items-center justify-between px-5 py-4 ${card}`}>
            <span className="flex flex-col">
              <span className="text-[13px] text-muted">Chambres</span>
              <input type="number" min={1} max={200} value={rooms} onChange={(e) => (setMission(null), setRooms(Math.max(1, Number(e.target.value))))} className="w-16 bg-transparent font-display text-[28px] leading-none font-black outline-none" />
            </span>
            <BedIcon size={26} className="text-clay" />
          </label>
        </div>
      </div>

      <div className="flex items-center justify-between px-5 pt-7 pb-3">
        <h2 className="font-display text-[22px]">Liste des agents</h2>
        <button type="button" onClick={() => (setMission(null), setMembers((m) => [...m, { name: "", phone: "+229" }]))} className="press flex h-11 items-center gap-1.5 rounded-full bg-mint px-4 text-[15px] font-bold text-forest">
          <PlusIcon size={17} /> Ajouter
        </button>
      </div>
      <ol className={`mx-4 flex flex-col ${card}`}>
        {members.map((m, i) => (
          <li key={i} className="rise flex items-center gap-3.5 border-b border-line px-5 py-3.5 last:border-0">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blush font-display text-[15px] font-black text-clay-dark">{i + 1}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <input aria-label={`Nom de l'agent ${i + 1}`} placeholder="Nom de l'agent" value={m.name} onChange={(e) => update(i, { name: e.target.value })} className={input} />
              <input aria-label={`Téléphone de l'agent ${i + 1}`} type="tel" value={m.phone} onChange={(e) => update(i, { phone: e.target.value })} className="min-h-7 bg-transparent text-[15px] text-muted outline-none" />
            </span>
            <span className="max-w-[34%] shrink-0 text-right text-[13px] text-muted">{mission?.members[i]?.booking?.partner.name ?? "Hôtel à attribuer"}</span>
          </li>
        ))}
      </ol>

      <label className="press mx-4 mt-3 flex cursor-pointer items-center gap-4 rounded-[26px] bg-white px-5 py-4 text-[16px] shadow-card">
        <input type="checkbox" checked={meals} onChange={(e) => (setMission(null), setMeals(e.target.checked))} className="m-0 size-6 accent-clay" />
        <span className="flex flex-col gap-0.5">
          <span className="font-bold">Ajouter les repas du groupe</span>
          <span className="text-[14px] text-muted">Petit-déjeuner, déjeuner, dîner</span>
        </span>
      </label>

      {error && <p key={error} role="alert" className="shake mx-5 mt-4 text-[15px] font-bold text-flame">{error}</p>}

      <div className="flex-1" />
      <div className="sticky bottom-0 mt-8 flex flex-col gap-3 rounded-t-[32px] bg-white px-5 pt-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-lift lg:static lg:mx-4 lg:mb-16 lg:rounded-[32px] lg:p-7">
        <div className="flex items-baseline justify-between">
          <span className="text-[14px] text-muted">Total estimé, facture globale</span>
          <span className="font-display text-[24px] font-black">{mission ? <><Num value={mission.total_amount} /> FCFA</> : "À calculer"}</span>
        </div>
        <div className="flex gap-2.5">
          <button type="button" onClick={downloadQuote} disabled={busy} className="press h-14 flex-1 rounded-full bg-sand px-3 text-[15px] leading-tight font-bold text-forest disabled:opacity-60">
            Télécharger le devis
          </button>
          <button type="button" onClick={pay} disabled={busy} className={`${CTA} flex-1 px-3`}>
            {busy ? "Un instant…" : "Valider et payer"}
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
