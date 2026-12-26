import { ViewTransition, type ReactNode } from "react";

/** Sens du changement de page : on avance vers la gauche, on revient vers la droite, sinon simple fondu. */
const DIRECTION = { "nav-forward": "vt-forward", "nav-back": "vt-back", default: "vt-fade" };

export const FORWARD = ["nav-forward"];
export const BACK = ["nav-back"];

/**
 * Contenu d'une page, animé quand on y arrive ou qu'on la quitte. À poser dans chaque page.tsx
 * (jamais dans un layout, qui reste en place d'une page à l'autre).
 */
export function Screen({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <ViewTransition enter={DIRECTION} exit={DIRECTION} default="none">
      <div className={`flex flex-1 flex-col ${className}`}>{children}</div>
    </ViewTransition>
  );
}
