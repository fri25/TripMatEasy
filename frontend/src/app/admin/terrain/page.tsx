"use client";

import { useRef, useState } from "react";
import { Button, Field, inputCls, PageTitle, Panel } from "@/components/dashboard/ui";
import { AlertIcon, CheckIcon } from "@/components/icons";
import { ApiError, apiFetch } from "@/lib/api";

type Line = { key: number; name: string; price: string; photo: File | null };
type Done = { name: string; link: string };

const empty = (key: number): Line => ({ key, name: "", price: "", photo: null });

/**
 * Inscription d'un vendeur sur le terrain (Vodun Days), sur le téléphone de l'agent, en moins
 * de 5 minutes, avec le vendeur et son accord. La position GPS est prise sur place.
 * Le vendeur est actif tout de suite et reçoit le lien de son écran sur WhatsApp.
 */
export default function FieldSignupPage() {
  const [form, setForm] = useState({ name: "", type: "maquis", district: "", owner_name: "", owner_email: "", whatsapp: "+229", payout_phone: "+229", payout_method: "mtn_momo" });
  const [photo, setPhoto] = useState<File | null>(null);
  const [lines, setLines] = useState<Line[]>([empty(1)]);
  const [gps, setGps] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [done, setDone] = useState<Done | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const setLine = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  function locate() {
    if (!navigator.geolocation) return setError("Ce téléphone ne donne pas sa position.");
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGps({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) });
        setLocating(false);
      },
      () => {
        setError("Position refusée ou introuvable : autorisez la localisation et réessayez dehors, près du stand.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!gps) return setError("Prenez d'abord la position GPS, à côté du vendeur.");
    const items = lines.filter((l) => l.name.trim() && l.price);
    if (!items.length) return setError("Ajoutez au moins un plat avec son prix.");
    if (sending.current) return; // deuxième appui avant que le bouton ne se grise
    sending.current = true;
    setBusy(true);
    setError(null);
    const body = new FormData();
    Object.entries(form).forEach(([k, v]) => v && body.append(k, v.replace(/\s/g, k.includes("phone") || k === "whatsapp" ? "" : " ")));
    body.append("latitude", String(gps.lat));
    body.append("longitude", String(gps.lng));
    if (photo) body.append("photo", photo);
    items.forEach((l, i) => {
      body.append(`items[${i}][name]`, l.name.trim());
      body.append(`items[${i}][price]`, l.price);
      if (l.photo) body.append(`items[${i}][photo]`, l.photo);
    });
    try {
      const res = await apiFetch<{ partner: { name: string }; vendor_link: string }>("/admin/vendors/field-signup", { method: "POST", body });
      setDone({ name: res.partner.name, link: res.vendor_link });
    } catch (err) {
      setError(err instanceof ApiError ? Object.values(err.errors)[0]?.[0] ?? err.message : "Connexion impossible. Réessayez.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  function reset() {
    setForm({ name: "", type: "maquis", district: "", owner_name: "", owner_email: "", whatsapp: "+229", payout_phone: "+229", payout_method: "mtn_momo" });
    setPhoto(null);
    setLines([empty(1)]);
    setGps(null);
    setDone(null);
  }

  if (done) {
    return (
      <>
        <PageTitle title="Vendeur inscrit" />
        <Panel className="max-w-xl">
          <div className="flex flex-col gap-3 p-5 text-sm">
            <p className="flex items-start gap-2 text-base font-semibold"><CheckIcon size={18} className="mt-0.5 shrink-0 text-forest" /><span>{done.name} est en ligne : les visiteurs le voient dans « Autour de moi ».</span></p>
            <p>Ouvrez son écran avec lui et montrez-lui comment l&apos;utiliser. Gardez ce lien ou envoyez-le-lui vous-même :</p>
            <a href={done.link} target="_blank" className="font-semibold text-clay underline">Ouvrir son écran vendeur</a>
            <p className="text-muted">Il peut écrire « LIEN » sur WhatsApp à tout moment pour recevoir un nouveau lien (valable 24 h).</p>
            <Button onClick={reset} className="self-start">Inscrire un autre vendeur</Button>
          </div>
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageTitle title="Inscription terrain" subtitle="Avec le vendeur, sur place, avec son accord. Il est visible tout de suite." />
      <form onSubmit={submit} className="flex max-w-xl flex-col gap-4">
        <Panel title="1. Le vendeur">
          <div className="flex flex-col gap-3 p-4">
            <Field label="Nom du stand ou du maquis">
              <input required maxLength={150} className={inputCls} value={form.name} onChange={set("name")} />
            </Field>
            <Field label="Type">
              <select className={inputCls} value={form.type} onChange={set("type")}>
                <option value="maquis">Maquis</option>
                <option value="stand">Stand / vente de rue</option>
                <option value="restaurant">Restaurant</option>
              </select>
            </Field>
            <Field label="Prénom et nom du vendeur (facultatif)">
              <input maxLength={120} className={inputCls} value={form.owner_name} onChange={set("owner_name")} />
            </Field>
            <Field label="E-mail du vendeur" hint="Pour recevoir ses commandes par e-mail et se connecter. Sans adresse, l'équipe est prévenue et l'appelle.">
              <input type="email" maxLength={190} className={inputCls} value={form.owner_email} onChange={set("owner_email")} />
            </Field>
            <Field label="Quartier ou repère (facultatif)">
              <input maxLength={120} className={inputCls} value={form.district} onChange={set("district")} placeholder="Marché, près de la basilique…" />
            </Field>
            <Field label="Photo du stand (facultatif)">
              <input type="file" accept="image/*" capture="environment" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            </Field>
          </div>
        </Panel>

        <Panel title="2. Téléphones">
          <div className="flex flex-col gap-3 p-4">
            <Field label="WhatsApp du vendeur" hint="Les commandes arrivent sur ce numéro.">
              <input required type="tel" inputMode="tel" className={inputCls} value={form.whatsapp} onChange={set("whatsapp")} />
            </Field>
            <Field label="Numéro Mobile Money de reversement" hint="Vérifiez-le avec lui : c'est là que part son argent.">
              <input required type="tel" inputMode="tel" className={inputCls} value={form.payout_phone} onChange={set("payout_phone")} />
            </Field>
            <Field label="Opérateur">
              <select className={inputCls} value={form.payout_method} onChange={set("payout_method")}>
                <option value="mtn_momo">MTN MoMo</option>
                <option value="moov_money">Moov Money</option>
              </select>
            </Field>
          </div>
        </Panel>

        <Panel title="3. Position GPS">
          <div className="flex flex-col gap-2 p-4 text-sm">
            <Button type="button" variant="secondary" onClick={locate} disabled={locating}>
              {locating ? "Recherche de la position…" : gps ? "Reprendre la position" : "Prendre la position ici"}
            </Button>
            {gps && (
              <p className={`flex items-start gap-2 ${gps.accuracy > 50 ? "text-clay-dark" : "text-forest"}`}>
                {gps.accuracy > 50 ? <AlertIcon size={17} className="mt-0.5 shrink-0" /> : <CheckIcon size={16} className="mt-0.5 shrink-0" />}
                <span>{gps.lat.toFixed(5)}, {gps.lng.toFixed(5)}, à {gps.accuracy} m près{gps.accuracy > 50 && " : rapprochez-vous du stand, à découvert, et reprenez"}</span>
              </p>
            )}
          </div>
        </Panel>

        <Panel title="4. Menu">
          <div className="flex flex-col gap-3 p-4">
            {lines.map((l, i) => (
              <div key={l.key} className="flex flex-col gap-2 rounded-2xl bg-sand p-3">
                <div className="flex gap-2">
                  <input aria-label={`Plat ${i + 1}`} placeholder="Plat" maxLength={120} className={`${inputCls} min-w-0 flex-1`} value={l.name} onChange={(e) => setLine(l.key, { name: e.target.value })} />
                  <input aria-label={`Prix du plat ${i + 1}`} placeholder="Prix" type="number" min={50} max={100000} step={25} inputMode="numeric" className={`${inputCls} w-28`} value={l.price} onChange={(e) => setLine(l.key, { price: e.target.value })} />
                </div>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <input type="file" accept="image/*" capture="environment" aria-label={`Photo du plat ${i + 1} (facultatif)`} onChange={(e) => setLine(l.key, { photo: e.target.files?.[0] ?? null })} />
                  {lines.length > 1 && (
                    <button type="button" className="font-semibold text-clay-dark" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                      Retirer
                    </button>
                  )}
                </div>
              </div>
            ))}
            <Button type="button" variant="secondary" onClick={() => setLines((ls) => [...ls, empty(Math.max(...ls.map((x) => x.key)) + 1)])}>
              + Ajouter un plat
            </Button>
          </div>
        </Panel>

        {error && <p role="alert" className="text-sm font-medium text-clay-dark">{error}</p>}
        <Button type="submit" disabled={busy} className="h-14 text-base">
          {busy ? "Inscription…" : "Inscrire et mettre en ligne"}
        </Button>
      </form>
    </>
  );
}
