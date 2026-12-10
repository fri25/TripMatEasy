"use client";

import { useState } from "react";
import { useQueryParam } from "@/lib/useQueryParam";

/** Filtre de statut : ?status= de l'URL (liens de la vue d'ensemble), puis choix de l'utilisateur. */
export function useQueryStatus<T extends string>(fallback: T): [T, (v: T) => void] {
  const fromUrl = useQueryParam("status") as T | null;
  const [chosen, setChosen] = useState<T | null>(null);
  return [chosen ?? fromUrl ?? fallback, setChosen];
}
