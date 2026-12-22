"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { apiFetch } from "@/lib/api";

export interface Establishment {
  id: number;
  name: string;
  slug: string;
  type: "hotel" | "restaurant" | "maquis" | "stand";
  status: "pending" | "active" | "suspended";
  city: { id: number; name: string } | null;
}

interface Ctx {
  establishments: Establishment[];
  current: Establishment | null;
  select: (id: number) => void;
  /** apiFetch vers /partner/* avec l'établissement choisi (en-tête X-Partner-Id). */
  pfetch: <T>(path: string, init?: RequestInit & { json?: unknown }) => Promise<T>;
}

const PartnerCtx = createContext<Ctx | null>(null);
const KEY = "ms_partner";

export function PartnerProvider({ children }: { children: ReactNode }) {
  const [establishments, setEstablishments] = useState<Establishment[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<Establishment[]>("/partner/establishments").then((list) => {
      setEstablishments(list);
      const saved = Number(localStorage.getItem(KEY));
      setCurrentId(list.find((e) => e.id === saved)?.id ?? list[0]?.id ?? null);
    }, () => {});
  }, []);

  const select = useCallback((id: number) => {
    localStorage.setItem(KEY, String(id));
    setCurrentId(id);
  }, []);

  const pfetch = useCallback(
    <T,>(path: string, init: RequestInit & { json?: unknown } = {}) => {
      const headers = new Headers(init.headers);
      if (currentId) headers.set("X-Partner-Id", String(currentId));
      return apiFetch<T>(`/partner${path}`, { ...init, headers });
    },
    [currentId],
  );

  const value = useMemo(
    () => ({ establishments, current: establishments.find((e) => e.id === currentId) ?? null, select, pfetch }),
    [establishments, currentId, select, pfetch],
  );

  return <PartnerCtx.Provider value={value}>{children}</PartnerCtx.Provider>;
}

export function usePartner() {
  const ctx = useContext(PartnerCtx);
  if (!ctx) throw new Error("usePartner hors de PartnerProvider");
  return ctx;
}

export const isHotel = (e: Establishment | null) => e?.type === "hotel";
