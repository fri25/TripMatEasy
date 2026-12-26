"use client";

import { useEffect, useRef } from "react";

/**
 * Section qui arrive après le reste de la page : si l'adresse la vise (« …#a-cote »), on y descend
 * au moment où elle s'affiche. Le navigateur, lui, a déjà cherché l'ancre sans la trouver.
 */
export function ScrollToMe() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const section = ref.current?.closest("section[id]");
    if (section && location.hash === `#${section.id}`) section.scrollIntoView();
  }, []);
  return <span ref={ref} hidden />;
}
