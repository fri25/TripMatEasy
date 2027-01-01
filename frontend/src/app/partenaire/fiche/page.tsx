"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button, Field, inputCls, Loading, PageTitle, Panel } from "@/components/dashboard/ui";
import { ArrowIcon } from "@/components/icons";
import { errorMessage, useResource } from "@/lib/dashboard";
import type { Photo } from "@/lib/types";
import { isHotel, usePartner } from "../PartnerContext";
import { PhotosPanel } from "@/components/dashboard/PhotosPanel";

interface Profile {
  slug: string;
  name: string;
  description: string | null;
  phone: string;
  whatsapp: string | null;
  latitude: string | null;
  longitude: string | null;
  payout_phone: string;
  payout_method: string;
  delivers_to_hotel: boolean;
  delivery_fee: number;
  opening_hours: Record<string, [string, string][]> | null;
  photos: Photo[];
}

/** Fiche publique : description, contacts, horaires, livraison (CDC 4.3.2). */
export default function ProfilePage() {
  const { current, pfetch } = usePartner();
  const { data, reload } = useResource(useCallback(() => (current ? pfetch<Profile>("/profile") : Promise.resolve(null)), [current, pfetch]));
  if (!data) return <Loading />;
  return (
    <>
      <ProfileForm key={JSON.stringify(data)} initial={data} hotel={isHotel(current)} pfetch={pfetch} onSaved={reload} />
      <div className="mt-5">
        <PhotosPanel key={current?.id} initial={data.photos} pfetch={pfetch} />
      </div>
    </>
  );
}

function ProfileForm({ initial, hotel, pfetch, onSaved }: { initial: Profile; hotel: boolean; pfetch: ReturnType<typeof usePartner>["pfetch"]; onSaved: () => void }) {
  const slot = initial.opening_hours && Object.values(initial.opening_hours)[0]?.[0];
  const [form, setForm] = useState<Profile>(initial);
  const [open, setOpen] = useState(slot?.[0] ?? "07:00");
  const [close, setClose] = useState(slot?.[1] ?? "22:00");
  const [message, setMessage] = useState<string | null>(null);

  const [locating, setLocating] = useState(false);

  /** Position GPS du téléphone : à faire depuis l'établissement. */
  function locate() {
    if (!navigator.geolocation) return setMessage("Votre navigateur ne donne pas la position : saisissez-la à la main.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }));
        setLocating(false);
        setMessage("Position trouvée : vérifiez-la puis enregistrez.");
      },
      () => {
        setLocating(false);
        setMessage("Position indisponible : autorisez la localisation ou saisissez-la à la main.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await pfetch("/profile", {
        method: "PUT",
        json: {
          description: form.description,
          phone: form.phone,
          whatsapp: form.whatsapp,
          latitude: form.latitude ? Number(form.latitude.replace(",", ".")) : null,
          longitude: form.longitude ? Number(form.longitude.replace(",", ".")) : null,
          delivers_to_hotel: form.delivers_to_hotel,
          delivery_fee: form.delivery_fee,
          opening_hours: { "mon-sun": [[open, close]] },
        },
      });
      setMessage("Fiche enregistrée.");
      onSaved();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  return (
    <>
      <PageTitle
        title="Ma fiche"
        subtitle="Ce que voient les agents sur Tripizi."
        action={<Link href={`/${hotel ? "hotels" : "restaurants"}/${form.slug}`} className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-clay">Voir ma fiche publique <ArrowIcon size={14} /></Link>}
      />
      <form onSubmit={save} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel title="Présentation">
          <div className="grid gap-4 p-4 lg:p-5">
            <Field label="Nom"><input className={`${inputCls} bg-sand`} value={form.name} readOnly /></Field>
            <Field label="Description" hint="Ce qui distingue votre établissement : quartier, calme, groupe électrogène…">
              <textarea rows={5} className={`${inputCls} h-auto py-2`} value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Téléphone"><input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
              <Field label="WhatsApp (notifications)"><input className={inputCls} value={form.whatsapp ?? ""} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <Field label="Latitude" hint="Position de l'établissement : distance à pied affichée aux visiteurs (ex. Vodun Days).">
                <input inputMode="decimal" placeholder="6.3628" className={inputCls} value={form.latitude ?? ""} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
              </Field>
              <Field label="Longitude"><input inputMode="decimal" placeholder="2.0857" className={inputCls} value={form.longitude ?? ""} onChange={(e) => setForm({ ...form, longitude: e.target.value })} /></Field>
              <Button type="button" variant="secondary" onClick={locate} disabled={locating}>{locating ? "Recherche…" : "Utiliser ma position actuelle"}</Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Ouverture"><input type="time" className={inputCls} value={open} onChange={(e) => setOpen(e.target.value)} /></Field>
              <Field label="Fermeture"><input type="time" className={inputCls} value={close} onChange={(e) => setClose(e.target.value)} /></Field>
            </div>
          </div>
        </Panel>

        <div className="flex flex-col gap-5">
          {!hotel && (
            <Panel title="Livraison">
              <div className="grid gap-4 p-4 lg:p-5">
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" className="size-5" checked={form.delivers_to_hotel} onChange={(e) => setForm({ ...form, delivers_to_hotel: e.target.checked })} />
                  Je livre à l&apos;hôtel
                </label>
                <Field label="Frais de livraison (FCFA)"><input type="number" min={0} step={100} className={inputCls} value={form.delivery_fee} onChange={(e) => setForm({ ...form, delivery_fee: Number(e.target.value) })} /></Field>
              </div>
            </Panel>
          )}
          <Panel title="Versements">
            <div className="flex flex-col gap-1 p-4 text-sm lg:p-5">
              <span className="font-semibold">{form.payout_phone}</span>
              <span className="text-muted">{form.payout_method === "moov_money" ? "Moov Money" : "MTN MoMo"}</span>
              <span className="pt-2 text-sm text-muted">Pour changer de numéro de versement, contactez l&apos;équipe (vérification d&apos;identité).</span>
            </div>
          </Panel>
          {message && <p role="status" className="text-sm font-medium text-forest">{message}</p>}
          <Button type="submit">Enregistrer la fiche</Button>
        </div>
      </form>
    </>
  );
}
