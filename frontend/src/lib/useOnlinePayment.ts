"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "./api";

let known: boolean | null = null;

/** Paiement en ligne ouvert par l'admin (Paramètres). Fermé tant que la réponse n'est pas connue. */
export function useOnlinePayment(): boolean {
  const [online, setOnline] = useState(known ?? false);
  useEffect(() => {
    apiFetch<{ online: boolean }>("/payment-options").then((o) => {
      known = o.online;
      setOnline(o.online);
    }, () => {});
  }, []);
  return online;
}
