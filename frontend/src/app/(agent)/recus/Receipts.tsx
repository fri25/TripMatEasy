"use client";

import { useEffect, useState } from "react";
import { EmptyState, LoadError } from "@/components/ui";
import { API_BASE, apiFetch, session } from "@/lib/api";
import { day, money } from "@/lib/format";
import type { DocumentItem } from "@/lib/types";
import { useRequireAuth } from "@/lib/useSession";

const TYPE: Record<DocumentItem["type"], string> = { receipt: "Reçu", quote: "Devis", invoice: "Facture" };

/** Reçus PDF et export pour le remboursement des frais de mission (CDC 4.1.7). */
export function Receipts() {
  const ready = useRequireAuth();
  const [docs, setDocs] = useState<DocumentItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (ready) apiFetch<DocumentItem[]>("/documents").then((d) => (setDocs(d), setError(null)), (e: Error) => setError(e.message));
  }, [ready, attempt]);

  async function download(path: string, filename: string) {
    const res = await fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${session.token()}` } }).catch(() => null);
    if (!res?.ok) return setError("Téléchargement impossible sans réseau. Le reçu vous a aussi été envoyé par SMS.");
    const url = URL.createObjectURL(await res.blob());
    const a = Object.assign(document.createElement("a"), { href: url, download: filename });
    a.click();
    URL.revokeObjectURL(url);
  }

  if (error && !docs) return <div className="pt-4"><LoadError message={error} onRetry={() => setAttempt((a) => a + 1)} /></div>;
  if (!docs) return <div className="mx-4 mt-4 h-24 animate-pulse rounded-[18px] bg-white" />;

  return (
    <div className="flex flex-col gap-2.5 px-4 pt-4 lg:mx-auto lg:w-full lg:max-w-3xl lg:px-8 lg:pt-8">
      {docs.length > 0 && (
        <button onClick={() => download("/documents/export", "recus-mission.csv")} className="h-12 rounded-2xl border-2 border-forest bg-white text-sm font-semibold text-forest">
          Exporter l&apos;historique (CSV)
        </button>
      )}
      {docs.length === 0 && <EmptyState>Vos reçus apparaîtront ici après chaque paiement.</EmptyState>}
      {docs.map((d) => (
        <button key={d.id} onClick={() => download(`/documents/${d.number}`, `${d.number}.pdf`)} className="flex items-center justify-between rounded-[18px] bg-white p-3.5 text-left">
          <span className="flex flex-col gap-0.5">
            <span className="text-[15px] font-semibold">{TYPE[d.type]} {d.number}</span>
            <span className="text-xs text-muted">{day(d.issued_at)} · {money(d.amount)} FCFA</span>
          </span>
          <span className="text-[13px] font-semibold text-clay">PDF</span>
        </button>
      ))}
    </div>
  );
}
