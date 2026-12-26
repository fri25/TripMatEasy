"use client";

import type { Route } from "next";
import Link from "next/link";
import { useState, ViewTransition, type ReactNode } from "react";
import { FORWARD } from "./Screen";

/** Photo de la carte qu'on vient de toucher : elle s'affiche tout de suite en haut de la fiche. */
let tapped: { slug: string; src: string; at: number } | null = null;

/** Lien d'une carte vers sa fiche : avance dans l'application et emporte la photo avec lui. */
export function CardLink({ slug, photo, href, className, children }: { slug: string; photo?: string; href: string; className?: string; children: ReactNode }) {
  return (
    <Link
      href={href as Route}
      transitionTypes={FORWARD}
      onClick={() => {
        tapped = photo ? { slug, src: photo, at: Date.now() } : null;
      }}
      className={className}
    >
      {children}
    </Link>
  );
}

/** Photo partagée entre la carte et la fiche : même nom, le navigateur l'agrandit de l'une à l'autre. */
export function SharedPhoto({ slug, children }: { slug: string; children: ReactNode }) {
  return (
    <ViewTransition name={`photo-${slug}`} share="morph" default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * Attente d'une fiche. La photo est déjà dans le téléphone (elle était sur la carte) : on la montre
 * pendant que le reste arrive, au lieu d'un rectangle gris. Très visible sur un réseau lent.
 */
export function PhotoGhost({ className = "" }: { className?: string }) {
  const [photo] = useState(() => (tapped && Date.now() - tapped.at < 4000 ? tapped : null));
  if (!photo) return <div className={`skeleton ${className}`} />;
  return (
    <SharedPhoto slug={photo.slug}>
      <div className={`overflow-hidden bg-sand-deep ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- même fichier que la carte, déjà en cache */}
        <img src={photo.src} alt="" className="size-full object-cover" />
      </div>
    </SharedPhoto>
  );
}
