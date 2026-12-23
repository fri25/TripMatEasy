"use client";

import { useCallback, useState } from "react";
import { Button, Empty, Field, inputCls, Loading, PageTitle, Panel, Table } from "@/components/dashboard/ui";
import { apiFetch } from "@/lib/api";
import { errorMessage, useResource } from "@/lib/dashboard";

interface City { id: number; name: string; is_active: boolean }
interface Landmark { id: number; city_id: number; name: string; latitude: number; longitude: number; position: number; city: { id: number; name: string } }
type Draft = { id?: number; city_id: number | ""; name: string; latitude: string; longitude: string; position: string };

const EMPTY: Draft = { city_id: "", name: "", latitude: "", longitude: "", position: "0" };

/**
 * Lieux de référence (plage, centre historique…) : la page /vodun-days affiche la distance à
 * pied de chaque établissement jusqu'à ces lieux. Mise à jour immédiate de la page publique.
 */
export default function LandmarksPage() {
  const { data: cities } = useResource(useCallback(() => apiFetch<City[]>("/admin/cities"), []));
  const { data: landmarks, reload } = useResource(useCallback(() => apiFetch<Landmark[]>("/admin/landmarks"), []));
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [message, setMessage] = useState<string | null>(null);

  const ouidah = cities?.find((c) => c.name.toLowerCase() === "ouidah");
  const cityId = draft.city_id === "" ? (ouidah?.id ?? "") : draft.city_id;

  /** Accepte « 6.3628, 2.0857 » collé depuis Google Maps dans le champ latitude. */
  function setLatitude(value: string) {
    const pair = value.match(/^\s*(-?\d+[.,]\d+)\s*[,;\s]\s*(-?\d+[.,]\d+)\s*$/);
    setDraft(pair ? { ...draft, latitude: pair[1], longitude: pair[2] } : { ...draft, latitude: value });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const json = {
      city_id: cityId, name: draft.name, position: Number(draft.position) || 0,
      latitude: Number(draft.latitude.replace(",", ".")), longitude: Number(draft.longitude.replace(",", ".")),
    };
    try {
      await apiFetch(draft.id ? `/admin/landmarks/${draft.id}` : "/admin/landmarks", { method: draft.id ? "PUT" : "POST", json });
      setMessage(`« ${draft.name} » enregistré. La page publique est à jour.`);
      setDraft(EMPTY);
      reload();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  async function remove(l: Landmark) {
    if (!window.confirm(`Supprimer « ${l.name} » ? Les distances vers ce lieu disparaîtront de la page.`)) return;
    try {
      await apiFetch(`/admin/landmarks/${l.id}`, { method: "DELETE" });
      setMessage(`« ${l.name} » supprimé.`);
      reload();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  return (
    <>
      <PageTitle title="Lieux de référence" subtitle="Lieux du festival : la page publique affiche la distance à pied de chaque établissement jusqu'à eux." />
      <p className="mb-4 flex flex-wrap gap-4 text-sm font-semibold">
        <a href="/vodun-days" target="_blank" className="text-forest underline">Voir la page Vodun Days</a>
        <a href="/vodun-days/affiche" target="_blank" className="text-forest underline">Affiche avec QR code à imprimer</a>
      </p>
      {message && <p role="status" className="mb-3 text-sm font-medium text-forest">{message}</p>}

      <Panel title={draft.id ? "Modifier le lieu" : "Ajouter un lieu"} className="mb-4 max-w-3xl">
        <form onSubmit={save} className="flex flex-col gap-4 p-4 lg:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ville">
              <select required className={inputCls} value={cityId} onChange={(e) => setDraft({ ...draft, city_id: Number(e.target.value) })}>
                <option value="" disabled>Choisir…</option>
                {cities?.map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_active ? "" : " (fermée)"}</option>)}
              </select>
            </Field>
            <Field label="Nom affiché"><input required maxLength={120} placeholder="Plage de Ouidah" className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Latitude" hint="Vous pouvez coller « latitude, longitude » copié de Google Maps.">
              <input required inputMode="decimal" placeholder="6.3237" className={inputCls} value={draft.latitude} onChange={(e) => setLatitude(e.target.value)} />
            </Field>
            <Field label="Longitude"><input required inputMode="decimal" placeholder="2.0897" className={inputCls} value={draft.longitude} onChange={(e) => setDraft({ ...draft, longitude: e.target.value })} /></Field>
            <Field label="Ordre d'affichage"><input type="number" min={0} max={100} className={inputCls} value={draft.position} onChange={(e) => setDraft({ ...draft, position: e.target.value })} /></Field>
          </div>
          <div className="flex gap-2">
            <Button type="submit">{draft.id ? "Enregistrer" : "Ajouter"}</Button>
            {draft.id && <Button type="button" variant="ghost" onClick={() => setDraft(EMPTY)}>Annuler</Button>}
          </div>
        </form>
      </Panel>

      <Panel>
        {!landmarks ? <Loading /> : landmarks.length === 0 ? <Empty>Aucun lieu. Ajoutez la plage et le centre historique de Ouidah.</Empty> : (
          <Table head={["Ville", "Lieu", "Position GPS", "Ordre", ""]}>
            {landmarks.map((l) => (
              <tr key={l.id}>
                <td>{l.city.name}</td>
                <td className="font-semibold">{l.name}</td>
                <td className="tabular-nums">
                  <a className="underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${l.latitude}&mlon=${l.longitude}#map=17/${l.latitude}/${l.longitude}`}>
                    {l.latitude}, {l.longitude}
                  </a>
                </td>
                <td>{l.position}</td>
                <td className="text-right">
                  <span className="inline-flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setDraft({ id: l.id, city_id: l.city_id, name: l.name, latitude: String(l.latitude), longitude: String(l.longitude), position: String(l.position) })}>Modifier</Button>
                    <Button size="sm" variant="danger" onClick={() => remove(l)}>Supprimer</Button>
                  </span>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </>
  );
}
