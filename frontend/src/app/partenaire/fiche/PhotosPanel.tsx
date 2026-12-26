"use client";

import { useRef, useState } from "react";
import { Button, Panel } from "@/components/dashboard/ui";
import { PlusIcon } from "@/components/icons";
import { photoUrl } from "@/lib/api";
import { errorMessage } from "@/lib/dashboard";
import type { Photo } from "@/lib/types";
import { usePartner } from "../PartnerContext";

const MAX_PHOTOS = 12;
/** Envoi depuis un téléphone sur réseau lent : délai large par photo. */
const UPLOAD_TIMEOUT_MS = 180_000;

const isIllustration = (p: Photo) => p.path.startsWith("illustrations/");

/**
 * Photos de la fiche : la première est celle que les agents voient dans les résultats.
 * Les photos d'illustration de la prospection disparaissent à la première vraie photo.
 */
export function PhotosPanel({ initial }: { initial: Photo[] }) {
  const { pfetch } = usePartner();
  const [photos, setPhotos] = useState<Photo[]>(initial);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const own = photos.filter((p) => !isIllustration(p));
  const onlyIllustrations = photos.length > 0 && own.length === 0;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files).slice(0, MAX_PHOTOS - own.length);
    try {
      for (const [i, file] of list.entries()) {
        setProgress(`Envoi de la photo ${i + 1} sur ${list.length}…`);
        const body = new FormData();
        body.append("photo", file);
        const photo = await pfetch<Photo>("/photos", { method: "POST", body, signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS) });
        setPhotos((current) => [...current.filter((p) => !isIllustration(p)), photo]);
      }
      if (list.length < files.length) setError(`${MAX_PHOTOS} photos au plus : les suivantes n'ont pas été envoyées.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }

  async function act(photo: Photo, action: "cover" | "delete") {
    if (action === "delete" && !confirm("Supprimer cette photo ?")) return;
    setError(null);
    try {
      setPhotos(
        await pfetch<Photo[]>(action === "cover" ? `/photos/${photo.id}/cover` : `/photos/${photo.id}`, { method: action === "cover" ? "PUT" : "DELETE" }),
      );
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <Panel
      title="Photos"
      action={
        <Button size="sm" onClick={() => input.current?.click()} disabled={!!progress || own.length >= MAX_PHOTOS}>
          + Ajouter des photos
        </Button>
      }
    >
      <div className="flex flex-col gap-4 p-4 lg:p-5">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />

        {onlyIllustrations ? (
          <p className="rounded-2xl bg-blush px-3.5 py-2.5 text-sm text-clay-dark">
            Ces images sont des <strong>illustrations provisoires</strong>, pas votre établissement. Ajoutez vos vraies photos : elles les remplaceront
            automatiquement.
          </p>
        ) : (
          <p className="text-sm text-muted">
            Façade, chambres, salle de bain : des photos nettes, prises de jour. La première est celle que les agents voient dans les résultats.
          </p>
        )}

        {photos.length === 0 ? (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex h-36 flex-col items-center justify-center gap-1 rounded-[20px] border-2 border-dashed border-sand-deep text-sm text-muted hover:border-clay hover:text-clay"
          >
            <PlusIcon size={24} />
            Ajouter vos premières photos
          </button>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((p, i) => (
              <li key={p.id} className="group relative overflow-hidden rounded-2xl bg-sand">
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatures déjà compressées par l'API */}
                <img src={photoUrl(p.path)} alt={p.alt ?? ""} loading="lazy" className={`aspect-[4/3] w-full object-cover ${isIllustration(p) ? "opacity-60" : ""}`} />
                {i === 0 && <span className="absolute top-2 left-2 rounded-lg bg-forest px-2 py-0.5 text-[11px] font-semibold text-white">Couverture</span>}
                {isIllustration(p) && <span className="absolute right-2 bottom-2 rounded-lg bg-white/90 px-2 py-0.5 text-[11px] text-muted">Illustration</span>}
                {!isIllustration(p) && (
                  <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1.5 bg-gradient-to-t from-black/60 p-2">
                    {i > 0 && (
                      <button type="button" onClick={() => act(p, "cover")} className="rounded-lg bg-white/90 px-2 py-1 text-[11px] font-semibold text-ink">
                        Mettre en couverture
                      </button>
                    )}
                    <button type="button" onClick={() => act(p, "delete")} aria-label="Supprimer la photo" className="rounded-lg bg-white/90 px-2 py-1 text-[11px] font-semibold text-clay-dark">
                      Supprimer
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {progress && <p role="status" className="text-sm font-medium text-forest">{progress}</p>}
        {error && <p role="alert" className="text-sm font-medium text-clay-dark">{error}</p>}
        <p className="text-xs text-muted">{own.length} / {MAX_PHOTOS} photos · JPEG, PNG ou WebP · elles sont allégées automatiquement.</p>
      </div>
    </Panel>
  );
}
