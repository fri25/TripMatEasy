"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { MenuManager } from "@/components/dashboard/MenuManager";
import { PhotosPanel, type PhotoFetch } from "@/components/dashboard/PhotosPanel";
import { Button, Empty, Field, inputCls, Loading, PageTitle, Pager, Panel, StatusBadge, Table, Tabs } from "@/components/dashboard/ui";
import { CheckIcon, PlusIcon, StarIcon } from "@/components/icons";
import { apiFetch } from "@/lib/api";
import { errorMessage, useResource, when, type Paginated } from "@/lib/dashboard";
import { rating } from "@/lib/format";
import { PARTNER_STATUS, PARTNER_TYPE } from "@/lib/labels";
import type { Photo } from "@/lib/types";
import { useQueryStatus } from "../useQueryStatus";

interface AdminPartner {
  id: number;
  name: string;
  slug: string;
  type: string;
  status: string;
  district: string | null;
  phone: string;
  payout_phone: string;
  payout_method: string;
  commission_rate: string | null;
  rating_avg: string;
  reviews_count: number;
  verified_at: string | null;
  owner: { id: number; name: string | null; phone: string; email?: string | null };
  city: { id: number; name: string };
}

/** Compte provisoire des fiches de prospection (AtacoraProspectsSeeder) : aucun gérant ne s'y connecte. */
const PROSPECT_OWNER_PHONE = "+2290190000099";

type Filter = "" | "prospect" | "pending" | "active" | "suspended";

/** Partenaires : inscription accompagnée, validation après visite, suspension (CDC 4.3.1 et 4.4.1). */
export default function AdminPartnersPage() {
  const [status, setStatus] = useQueryStatus<Filter>("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [assigning, setAssigning] = useState<AdminPartner | null>(null);
  const [photosOf, setPhotosOf] = useState<Pick<AdminPartner, "id" | "name" | "type"> | null>(null);
  const { data, reload } = useResource(useCallback(() => apiFetch<Paginated<AdminPartner>>(`/admin/partners?page=${page}${status ? `&status=${status}` : ""}`), [page, status]));
  /** Commission propre au vendeur (vide = taux global). Ex. 0 % pendant le festival. */
  async function editCommission(p: AdminPartner) {
    const value = window.prompt(`Commission de ${p.name} en % (vide = taux global) :`, p.commission_rate === null ? "" : String(Number(p.commission_rate)));
    if (value === null) return;
    try {
      await apiFetch(`/admin/partners/${p.id}/commission`, { method: "PUT", json: { commission_rate: value.trim() === "" ? null : Number(value.replace(",", ".")) } });
      reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const [error, setError] = useState<string | null>(null);

  async function update(p: AdminPartner, change: { status?: string; verified?: boolean }) {
    if (change.status && change.status !== "active" && p.status === "active"
      && !confirm(`${change.status === "suspended" ? "Suspendre" : "Remettre en attente"} ${p.name} ? L'établissement ne sera plus visible des agents.`)) return;
    if (change.verified === false && !confirm(`Retirer la mention « vérifié sur place » de ${p.name} ?`)) return;
    setError(null);
    try {
      await apiFetch(`/admin/partners/${p.id}/status`, { method: "PUT", json: change });
    } catch (err) {
      setError(errorMessage(err));
    }
    reload();
  }

  async function remove(p: AdminPartner) {
    if (!confirm(`Supprimer définitivement la fiche « ${p.name} » (${p.owner.name ?? p.owner.phone}) ? Ses photos et ses plats disparaîtront aussi du site.`)) return;
    setError(null);
    try {
      await apiFetch(`/admin/partners/${p.id}`, { method: "DELETE" });
      if (photosOf?.id === p.id) setPhotosOf(null);
      if (assigning?.id === p.id) setAssigning(null);
    } catch (err) {
      setError(errorMessage(err));
    }
    reload();
  }

  return (
    <>
      <PageTitle title="Partenaires" subtitle="Hôtels, restaurants et maquis. Un établissement n'est visible qu'après vérification sur place." action={<Button onClick={() => (setAssigning(null), setPhotosOf(null), setCreating(true))}><PlusIcon size={15} /> Inscrire un partenaire</Button>} />

      {assigning && <OwnerForm key={assigning.id} partner={assigning} onDone={() => (setAssigning(null), reload())} onCancel={() => setAssigning(null)} />}
      {creating && <NewPartnerForm onDone={(p) => (setCreating(false), setPhotosOf(p), setStatus("pending"), reload())} onCancel={() => setCreating(false)} />}
      {photosOf && <CompleteSheet key={photosOf.id} partner={photosOf} onClose={() => setPhotosOf(null)} />}

      {error && <p role="alert" className="mb-3 text-sm font-medium text-clay-dark">{error}</p>}
      <Tabs value={status} onChange={(v) => (setStatus(v), setPage(1))} options={[["", "Tous"], ["prospect", "Prospects"], ["pending", "À vérifier"], ["active", "Actifs"], ["suspended", "Suspendus"]]} />
      <Panel>
        {!data ? <Loading /> : data.data.length === 0 ? <Empty>Aucun partenaire dans cette liste.</Empty> : (
          <>
            <Table head={["Établissement", "Propriétaire", "Versements", "Commission", "Avis", "Statut", ""]}>
              {data.data.map((p) => (
                <tr key={p.id}>
                  <td>
                    <span className="flex flex-col">
                      <Link href={`/${p.type === "hotel" ? "hotels" : "restaurants"}/${p.slug}`} className="font-semibold text-ink hover:underline">{p.name}</Link>
                      <span className="text-sm text-muted">{PARTNER_TYPE[p.type]} · {p.city.name}{p.district ? ` · ${p.district}` : ""}</span>
                      <button type="button" onClick={() => (setCreating(false), setAssigning(null), setPhotosOf(p), window.scrollTo({ top: 0, behavior: "smooth" }))} className="self-start text-left text-sm font-semibold text-clay hover:underline">Photos, plats et position</button>
                      <button type="button" onClick={() => remove(p)} aria-label={`Supprimer ${p.name}`} className="self-start text-sm text-muted hover:text-clay-dark hover:underline">Supprimer</button>
                    </span>
                  </td>
                  <td>
                    {p.owner.phone === PROSPECT_OWNER_PHONE ? (
                      <span className="flex flex-col items-start gap-1">
                        <span className="rounded-lg bg-blush px-2 py-0.5 text-sm font-semibold text-clay-dark">Aucun gérant</span>
                        <button type="button" onClick={() => (setCreating(false), setPhotosOf(null), setAssigning(p))} className="text-sm font-semibold text-clay hover:underline">Rattacher au gérant</button>
                      </span>
                    ) : (
                      <span className="flex flex-col">
                        <span>{p.owner.name ?? "—"}</span>
                        <span className="text-sm text-muted">{p.owner.phone}</span>
                        <button type="button" onClick={() => (setCreating(false), setPhotosOf(null), setAssigning(p))} className="self-start text-sm text-muted hover:text-clay hover:underline">Changer</button>
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-muted">{p.payout_phone ? <>{p.payout_phone}<br /><span className="text-sm">{p.payout_method === "moov_money" ? "Moov" : "MTN"}</span></> : "—"}</td>
                  <td className="whitespace-nowrap">
                    {p.commission_rate !== null ? `${Number(p.commission_rate)} %` : <span className="text-muted">taux global</span>}
                    <button type="button" onClick={() => editCommission(p)} className="block text-sm text-muted hover:text-clay hover:underline">Modifier</button>
                  </td>
                  <td className="whitespace-nowrap">{p.reviews_count ? <span className="flex items-center gap-1"><StarIcon size={14} className="text-sun" /> {rating(p.rating_avg)} ({p.reviews_count})</span> : <span className="text-muted">—</span>}</td>
                  <td>
                    <StatusBadge status={p.status} map={PARTNER_STATUS} />
                    {p.verified_at ? (
                      <span className="flex items-center gap-1.5 pt-1 text-sm text-muted">
                        <CheckIcon size={12} className="shrink-0 text-forest" /> vérifié le {when(p.verified_at)}
                        <button type="button" onClick={() => update(p, { verified: false })} className="font-semibold text-clay hover:underline">Retirer</button>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 pt-1 text-sm text-muted">
                        Pas encore visité
                        <button type="button" onClick={() => update(p, { verified: true })} className="font-semibold text-clay hover:underline">Marquer vérifié</button>
                      </span>
                    )}
                  </td>
                  <td className="text-right whitespace-nowrap">
                    <span className="flex items-center justify-end gap-2">
                      {p.status === "pending" && (
                        <Button size="sm" variant="secondary" onClick={() => update(p, { status: "active", verified: true })}>Valider après visite</Button>
                      )}
                      <select
                        aria-label={`Statut de ${p.name}`}
                        value={p.status}
                        onChange={(e) => update(p, { status: e.target.value })}
                        className="h-9 rounded-2xl border-2 border-sand-deep bg-white px-2 text-sm outline-none focus:border-clay"
                      >
                        <option value="pending">En attente</option>
                        <option value="active">Actif (visible)</option>
                        <option value="suspended">Suspendu</option>
                      </select>
                    </span>
                  </td>
                </tr>
              ))}
            </Table>
            <Pager page={data.current_page} last={data.last_page} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  );
}

/** L'équipe complète la fiche à la place du gérant : photos, position GPS et plats. */
function CompleteSheet({ partner, onClose }: { partner: { id: number; name: string; type: string }; onClose: () => void }) {
  const pfetch: PhotoFetch = useCallback((path, init) => {
    const headers = new Headers(init?.headers);
    headers.set("X-Partner-Id", String(partner.id));
    return apiFetch(`/admin${path}`, { ...init, headers });
  }, [partner.id]);
  const { data } = useResource(useCallback(() => pfetch<{ photos: Photo[]; latitude: string | null; longitude: string | null }>("/profile"), [pfetch]));
  if (!data) return <Loading />;

  return (
    <section className="mb-8 flex flex-col gap-5 border-b-2 border-sand-deep pb-8">
      <PhotosPanel initial={data.photos} pfetch={pfetch} title={`Photos : ${partner.name}`} onClose={onClose} />
      <PositionForm initial={data.latitude && data.longitude ? `${Number(data.latitude)}, ${Number(data.longitude)}` : ""} pfetch={pfetch} />
      <div><MenuManager hotel={partner.type === "hotel"} pfetch={pfetch} title={`Plats : ${partner.name}`} extra={<Button variant="ghost" onClick={onClose}>Fermer</Button>} /></div>
    </section>
  );
}

/** Sans position, l'établissement n'apparaît pas dans « Autour de moi ». */
function PositionForm({ initial, pfetch }: { initial: string; pfetch: PhotoFetch }) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(!!initial);
  const [message, setMessage] = useState<string | null>(null);

  function locate() {
    if (!navigator.geolocation) return setMessage("Cet appareil ne donne pas sa position.");
    setMessage("Recherche de la position…");
    navigator.geolocation.getCurrentPosition(
      (p) => (setValue(`${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`), setMessage(`Position trouvée à ${Math.round(p.coords.accuracy)} m près : enregistrez-la.`)),
      () => setMessage("Position refusée ou introuvable : collez-la depuis Google Maps."),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const found = value.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (!found) return setMessage("Écrivez la latitude puis la longitude, par exemple : 6.3628, 2.0857");
    try {
      await pfetch("/profile", { method: "PUT", json: { latitude: Number(found[1]), longitude: Number(found[2]) } });
      setSaved(true);
      setMessage("Position enregistrée.");
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  return (
    <Panel title="Position GPS">
      <form onSubmit={save} className="flex flex-col gap-3 p-4 lg:p-5">
        {!saved && <p className="rounded-2xl bg-blush px-3.5 py-2.5 text-sm text-clay-dark">Position manquante : l&apos;établissement n&apos;apparaît pas dans « Autour de moi ».</p>}
        <Field label="Latitude, longitude" hint="Dans Google Maps, appuyez longtemps sur l'établissement, puis copiez les deux nombres affichés.">
          <input required className={inputCls} placeholder="6.3628, 2.0857" value={value} onChange={(e) => setValue(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Enregistrer la position</Button>
          <Button type="button" variant="ghost" onClick={locate}>Je suis sur place : prendre ma position</Button>
        </div>
        {message && <p role="status" className="text-sm font-medium text-forest">{message}</p>}
      </form>
    </Panel>
  );
}

/** Rattache un établissement existant à son gérant, qui se connecte ensuite avec son numéro. */
function OwnerForm({ partner, onDone, onCancel }: { partner: AdminPartner; onDone: () => void; onCancel: () => void }) {
  const prospect = partner.owner.phone === PROSPECT_OWNER_PHONE;
  const [form, setForm] = useState({
    owner_name: prospect ? "" : partner.owner.name ?? "",
    owner_phone: prospect ? "+229" : partner.owner.phone,
    owner_email: prospect ? "" : partner.owner.email ?? "",
    phone: partner.phone || "+229",
    whatsapp: "+229",
    payout_phone: partner.payout_phone || "+229",
    payout_method: partner.payout_method || "mtn_momo",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const clean = (v: string) => v.replace(/\s/g, "");
  const optional = (v: string) => (clean(v).length > 4 ? clean(v) : null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiFetch(`/admin/partners/${partner.id}/owner`, {
        method: "PUT",
        json: {
          owner_name: form.owner_name,
          owner_phone: clean(form.owner_phone),
          owner_email: form.owner_email.trim() || undefined,
          phone: optional(form.phone),
          whatsapp: optional(form.whatsapp),
          payout_phone: clean(form.payout_phone),
          payout_method: form.payout_method,
        },
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={`${prospect ? "Rattacher au gérant" : "Changer de gérant"} : ${partner.name}`} className="mb-5">
      <form onSubmit={submit} className="grid gap-4 p-4 lg:grid-cols-3 lg:p-5">
        <p className="text-sm text-muted lg:col-span-3">
          Le gérant se connectera à l&apos;espace partenaire avec son numéro et son e-mail, puis complétera ses chambres, tarifs et photos.
          Le statut de la fiche ne change pas.
        </p>
        <Field label="Nom du gérant"><input required className={inputCls} value={form.owner_name} onChange={set("owner_name")} /></Field>
        <Field label="Téléphone du gérant" hint="Sert à se connecter."><input required className={inputCls} value={form.owner_phone} onChange={set("owner_phone")} /></Field>
        <Field label="E-mail du gérant" hint="Reçoit le code de connexion et les commandes."><input type="email" maxLength={190} className={inputCls} value={form.owner_email} onChange={set("owner_email")} /></Field>
        <Field label="Téléphone de l'établissement"><input className={inputCls} value={form.phone} onChange={set("phone")} /></Field>
        <Field label="WhatsApp (notifications)"><input className={inputCls} value={form.whatsapp} onChange={set("whatsapp")} /></Field>
        <Field label="Numéro Mobile Money de versement"><input required className={inputCls} value={form.payout_phone} onChange={set("payout_phone")} /></Field>
        <Field label="Opérateur">
          <select className={inputCls} value={form.payout_method} onChange={set("payout_method")}>
            <option value="mtn_momo">MTN MoMo</option>
            <option value="moov_money">Moov Money</option>
          </select>
        </Field>
        {error && <p role="alert" className="text-sm font-medium text-clay-dark lg:col-span-3">{error}</p>}
        <div className="flex gap-2 lg:col-span-3">
          <Button type="submit" disabled={busy}>{busy ? "Un instant…" : "Rattacher"}</Button>
          <Button type="button" variant="ghost" onClick={onCancel}>Annuler</Button>
        </div>
      </form>
    </Panel>
  );
}

function NewPartnerForm({ onDone, onCancel }: { onDone: (created: { id: number; name: string; type: string }) => void; onCancel: () => void }) {
  const cities = useResource(useCallback(() => apiFetch<{ id: number; name: string; is_active: boolean }[]>("/admin/cities"), []));
  const [form, setForm] = useState({
    owner_name: "", owner_phone: "+229", owner_email: "", type: "hotel", name: "", city_id: "", district: "",
    phone: "+229", whatsapp: "+229", payout_phone: "+229", payout_method: "mtn_momo", commission_rate: "",
  });
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // La référence bloque aussi un deuxième appui arrivé avant que le bouton ne se grise
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      const created = await apiFetch<{ id: number; name: string; type: string }>("/admin/partners", {
        method: "POST",
        json: {
          ...form,
          city_id: Number(form.city_id || cities.data?.[0]?.id),
          whatsapp: form.whatsapp.length > 4 ? form.whatsapp : null,
          commission_rate: form.commission_rate === "" ? null : Number(form.commission_rate),
        },
      });
      onDone(created);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <Panel title="Inscrire un partenaire" className="mb-5">
      <form onSubmit={submit} className="grid gap-4 p-4 lg:grid-cols-3 lg:p-5">
        <Field label="Nom de l'établissement"><input required className={inputCls} value={form.name} onChange={set("name")} /></Field>
        <Field label="Type">
          <select className={inputCls} value={form.type} onChange={set("type")}>
            {Object.entries(PARTNER_TYPE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field label="Commune">
          <select className={inputCls} value={form.city_id} onChange={set("city_id")}>
            {cities.data?.map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_active ? "" : " (pas encore ouverte)"}</option>)}
          </select>
        </Field>
        <Field label="Quartier"><input className={inputCls} value={form.district} onChange={set("district")} /></Field>
        <Field label="Propriétaire"><input required className={inputCls} value={form.owner_name} onChange={set("owner_name")} /></Field>
        <Field label="Téléphone du propriétaire" hint="Sert à se connecter."><input required className={inputCls} value={form.owner_phone} onChange={set("owner_phone")} /></Field>
        <Field label="E-mail du gérant" hint="Reçoit le code de connexion et les commandes."><input type="email" maxLength={190} className={inputCls} value={form.owner_email} onChange={set("owner_email")} /></Field>
        <Field label="Téléphone de l'établissement"><input required className={inputCls} value={form.phone} onChange={set("phone")} /></Field>
        <Field label="WhatsApp (notifications)"><input className={inputCls} value={form.whatsapp} onChange={set("whatsapp")} /></Field>
        <Field label="Commission spécifique (%)" hint="Vide = taux global. 0 pour les premiers partenaires.">
          <input type="number" min={0} max={50} step={0.5} className={inputCls} value={form.commission_rate} onChange={set("commission_rate")} />
        </Field>
        <Field label="Numéro Mobile Money de versement"><input required className={inputCls} value={form.payout_phone} onChange={set("payout_phone")} /></Field>
        <Field label="Opérateur">
          <select className={inputCls} value={form.payout_method} onChange={set("payout_method")}>
            <option value="mtn_momo">MTN MoMo</option>
            <option value="moov_money">Moov Money</option>
          </select>
        </Field>
        {error && <p role="alert" className="text-sm font-medium text-clay-dark lg:col-span-3">{error}</p>}
        <div className="flex gap-2 lg:col-span-3">
          <Button type="submit" disabled={busy}>{busy ? "Enregistrement…" : "Inscrire, puis ajouter photos et plats"}</Button>
          <Button type="button" variant="ghost" onClick={onCancel}>Annuler</Button>
        </div>
      </form>
    </Panel>
  );
}
