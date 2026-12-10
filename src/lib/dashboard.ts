"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch, NETWORK_ERROR } from "./api";
import type { User } from "./types";

export const LOAD_ERROR = "ms:load-error";
export const RETRY = "ms:retry";

export interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
}

/** Utilisateur connecté (null tant que non chargé, false si la session est invalide). */
export function useMe(enabled: boolean) {
  const [me, setMe] = useState<User | null | false>(null);
  useEffect(() => {
    if (enabled) apiFetch<User>("/me").then(setMe, () => setMe(false));
  }, [enabled]);
  return me;
}

/** Chargement d'une ressource avec rechargement manuel après une action. */
export function useResource<T>(load: (() => Promise<T>) | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!load) return;
    let alive = true;
    load().then(
      (d) => {
        if (alive) {
          setData(d);
          setError(null);
        }
      },
      (e: Error) => {
        if (!alive) return;
        setError(e.message);
        window.dispatchEvent(new CustomEvent(LOAD_ERROR, { detail: e.message }));
      },
    );
    return () => {
      alive = false;
    };
  }, [load, version]);

  // « Réessayer » du bandeau réseau, ou retour automatique de la connexion
  useEffect(() => {
    const retry = () => setVersion((v) => v + 1);
    window.addEventListener(RETRY, retry);
    window.addEventListener("online", retry);
    return () => {
      window.removeEventListener(RETRY, retry);
      window.removeEventListener("online", retry);
    };
  }, []);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, reload };
}

/** Message d'erreur lisible depuis une erreur d'API (validation Laravel comprise). */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return Object.values(e.errors)[0]?.[0] ?? e.message;
  return NETWORK_ERROR;
}

const dateTime = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
export const when = (iso: string | null) => (iso ? dateTime.format(new Date(iso)) : "—");
