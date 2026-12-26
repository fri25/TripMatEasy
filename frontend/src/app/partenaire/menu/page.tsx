"use client";

import { useCallback, useState } from "react";
import { Button, Empty, Field, inputCls, Loading, PageTitle, Panel } from "@/components/dashboard/ui";
import { PlusIcon } from "@/components/icons";
import { errorMessage, useResource } from "@/lib/dashboard";
import { money } from "@/lib/format";
import { MEAL_PLAN } from "@/lib/labels";
import { isHotel, usePartner } from "../PartnerContext";

interface Item {
  id: number;
  menu_category_id: number | null;
  name: string;
  description: string | null;
  price: number;
  meal_plan: string | null;
  is_available: boolean;
}

interface Category {
  id: number;
  name: string;
  items: Item[];
}

type Draft = Omit<Item, "id"> & { id?: number };

/** Menu et prix (CDC 4.3.2). « Pension de groupe » rend un plat utilisable pour les missions. */
export default function MenuPage() {
  const { current, pfetch } = usePartner();
  const profile = useResource(
    useCallback(() => (current ? pfetch<{ menu_categories: Category[]; menu_items?: Item[] }>("/profile") : Promise.resolve(null)), [current, pfetch]),
  );
  const [draft, setDraft] = useState<Draft | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [error, setError] = useState<string | null>(null);

  const categories = profile.data?.menu_categories ?? [];
  const loose = (profile.data?.menu_items ?? []).filter((i) => !i.menu_category_id);
  const groups: Category[] = loose.length ? [...categories, { id: 0, name: "Sans catégorie", items: loose }] : categories;

  async function saveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError(null);
    try {
      await pfetch(draft.id ? `/menu-items/${draft.id}` : "/menu-items", { method: draft.id ? "PUT" : "POST", json: draft });
      setDraft(null);
      profile.reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function toggle(item: Item) {
    await pfetch(`/menu-items/${item.id}`, { method: "PUT", json: { ...item, is_available: !item.is_available } });
    profile.reload();
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCategory.trim()) return;
    await pfetch("/menu-categories", { method: "POST", json: { name: newCategory.trim() } });
    setNewCategory("");
    profile.reload();
  }

  const blank = (categoryId: number | null): Draft => ({ menu_category_id: categoryId, name: "", description: "", price: 0, meal_plan: null, is_available: true });

  return (
    <>
      <PageTitle
        title={isHotel(current) ? "Repas" : "Menu"}
        subtitle={isHotel(current) ? "Petits-déjeuners et repas servis à l'hôtel, notamment pour les missions de groupe." : "Plats, boissons et prix affichés aux agents."}
        action={<Button onClick={() => setDraft(blank(categories[0]?.id ?? null))}><PlusIcon size={15} /> Plat</Button>}
      />

      {draft && (
        <Panel title={draft.id ? `Modifier « ${draft.name} »` : "Nouveau plat"} className="mb-5">
          <form onSubmit={saveItem} className="grid gap-4 p-4 lg:grid-cols-3 lg:p-5">
            <Field label="Nom"><input required className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
            <Field label="Prix (FCFA)"><input required type="number" min={0} step={100} className={inputCls} value={draft.price} onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })} /></Field>
            <Field label="Catégorie">
              <select className={inputCls} value={draft.menu_category_id ?? ""} onChange={(e) => setDraft({ ...draft, menu_category_id: e.target.value ? Number(e.target.value) : null })}>
                <option value="">Sans catégorie</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Description courte"><input className={inputCls} value={draft.description ?? ""} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
            <Field label="Pension de groupe" hint="Proposé automatiquement aux missions de groupe.">
              <select className={inputCls} value={draft.meal_plan ?? ""} onChange={(e) => setDraft({ ...draft, meal_plan: e.target.value || null })}>
                <option value="">Non</option>
                {Object.entries(MEAL_PLAN).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold">
              <input type="checkbox" className="size-5" checked={draft.is_available} onChange={(e) => setDraft({ ...draft, is_available: e.target.checked })} />
              Disponible aujourd&apos;hui
            </label>
            {error && <p role="alert" className="text-sm font-medium text-clay-dark lg:col-span-3">{error}</p>}
            <div className="flex gap-2 lg:col-span-3">
              <Button type="submit">Enregistrer</Button>
              <Button type="button" variant="ghost" onClick={() => setDraft(null)}>Annuler</Button>
            </div>
          </form>
        </Panel>
      )}

      {!profile.data ? <Loading /> : (
        <div className="grid gap-5 lg:grid-cols-2">
          {groups.length === 0 && <Panel><Empty>Créez une catégorie (Plats, Boissons…) puis ajoutez vos plats.</Empty></Panel>}
          {groups.map((c) => (
            <Panel key={c.id} title={c.name} action={<Button size="sm" variant="ghost" onClick={() => setDraft(blank(c.id || null))}><PlusIcon size={15} /> Ajouter</Button>}>
              {c.items.length === 0 ? <Empty>Aucun plat dans cette catégorie.</Empty> : (
                <ul className="divide-y divide-line">
                  {c.items.map((i) => (
                    <li key={i.id} className={`flex items-center gap-3 px-4 py-3 lg:px-5 ${i.is_available ? "" : "opacity-60"}`}>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-semibold">{i.name}</span>
                        <span className="text-xs text-muted">
                          {money(i.price)} FCFA{i.meal_plan ? ` · pension ${MEAL_PLAN[i.meal_plan].toLowerCase()}` : ""}{i.is_available ? "" : " · épuisé"}
                        </span>
                      </span>
                      <Button size="sm" variant="ghost" onClick={() => toggle(i)}>{i.is_available ? "Épuisé" : "Disponible"}</Button>
                      <Button size="sm" variant="ghost" onClick={() => setDraft({ ...i })}>Modifier</Button>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          ))}
          <Panel title="Nouvelle catégorie">
            <form onSubmit={addCategory} className="flex gap-2 p-4 lg:p-5">
              <input className={`${inputCls} flex-1`} placeholder="Ex. Boissons" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} />
              <Button type="submit" variant="secondary">Créer</Button>
            </form>
          </Panel>
        </div>
      )}
    </>
  );
}
