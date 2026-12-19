"use client";

import { useCallback, useState } from "react";
import { Button, Field, inputCls, Loading, PageTitle, Panel } from "@/components/dashboard/ui";
import { apiFetch } from "@/lib/api";
import { errorMessage, useResource } from "@/lib/dashboard";
import { money } from "@/lib/format";

type Settings = { commission_rate: number; booking_hold_minutes: number };

/** Taux de commission (CDC 4.4.3) et délai de paiement d'une réservation. */
export default function SettingsPage() {
  const { data, reload } = useResource(useCallback(() => apiFetch<Settings>("/admin/settings"), []));
  if (!data) return <Loading />;
  return (
    <>
      <SettingsForm key={data.commission_rate} initial={data.commission_rate} onSaved={reload} />
      <HoldForm key={`hold-${data.booking_hold_minutes}`} initial={data.booking_hold_minutes} onSaved={reload} />
    </>
  );
}

/** Durée pendant laquelle la chambre est bloquée en attendant le paiement Mobile Money. */
function HoldForm({ initial, onSaved }: { initial: number; onSaved: () => void }) {
  const [minutes, setMinutes] = useState(String(initial));
  const [message, setMessage] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiFetch("/admin/settings", { method: "PUT", json: { booking_hold_minutes: Number(minutes) } });
      setMessage("Délai enregistré. Il s'applique aux prochaines réservations.");
      onSaved();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  return (
    <Panel title="Délai de paiement d'une réservation" className="mt-4 max-w-2xl">
      <form onSubmit={save} className="flex flex-col gap-4 p-4 lg:p-5">
        <Field label="Chambre bloquée pendant (minutes)" hint="Passé ce délai sans paiement, la réservation expire et la chambre est libérée. Un paiement reçu en retard est accepté si la chambre est encore libre, sinon il est à rembourser.">
          <input type="number" min={5} max={60} step={1} required className={`${inputCls} max-w-40`} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </Field>
        {message && <p role="status" className="text-sm font-medium text-forest">{message}</p>}
        <Button type="submit" className="self-start">Enregistrer</Button>
      </form>
    </Panel>
  );
}

function SettingsForm({ initial, onSaved }: { initial: number; onSaved: () => void }) {
  const [rate, setRate] = useState(String(initial));
  const [message, setMessage] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiFetch("/admin/settings", { method: "PUT", json: { commission_rate: Number(rate) } });
      setMessage("Taux enregistré. Il s'applique aux prochains paiements.");
      onSaved();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  const r = Number(rate) || 0;
  const example = 15000;

  return (
    <>
      <PageTitle title="Paramètres" />
      <Panel title="Commission de la plateforme" className="max-w-2xl">
        <form onSubmit={save} className="flex flex-col gap-4 p-4 lg:p-5">
          <Field label="Taux global (%)" hint="Un taux spécifique peut être fixé par partenaire à l'inscription (ex. 0 % pour les premiers partenaires de Tanguiéta).">
            <input type="number" min={0} max={50} step={0.5} required className={`${inputCls} max-w-40`} value={rate} onChange={(e) => setRate(e.target.value)} />
          </Field>
          <p className="rounded-xl bg-sand px-4 py-3 text-sm">
            Exemple : pour une nuit à {money(example)} FCFA, la plateforme retient <strong>{money(Math.round((example * r) / 100))} FCFA</strong> et le partenaire reçoit{" "}
            <strong>{money(example - Math.round((example * r) / 100))} FCFA</strong>. Les frais de l&apos;agrégateur sont déduits de la part de la plateforme.
          </p>
          {message && <p role="status" className="text-sm font-medium text-forest">{message}</p>}
          <Button type="submit" className="self-start">Enregistrer</Button>
        </form>
      </Panel>
    </>
  );
}
