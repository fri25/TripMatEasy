"use client";

import { useEffect, useState } from "react";
import { DownloadIcon, ReceiptIcon } from "@/components/icons";
import { CTA_SOFT, EmptyState, ListSkeleton, LoadError } from "@/components/ui";
import { apiFetch } from "@/lib/api";
import { downloadDocument } from "@/lib/receipts";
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
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    if (ready) apiFetch<DocumentItem[]>("/documents").then((d) => (setDocs(d), setError(null)), (e: Error) => setError(e.message));
  }, [ready, attempt]);

  async function download(path: string, filename: string) {
    setOpening(filename);
    const ok = await downloadDocument(path, filename);
    setOpening(null);
    if (!ok) {
      setError("Ce reçu n'a pas encore été ouvert sur ce téléphone : il faut du réseau la première fois. Il vous a aussi été envoyé par SMS.");
    }
  }

  if (error && !docs) return <div className="pt-4"><LoadError message={error} onRetry={() => setAttempt((a) => a + 1)} /></div>;
  if (!docs) return <ListSkeleton count={4} />;

  return (
    <div className="flex flex-col gap-3 px-4 pt-6 lg:mx-auto lg:w-full lg:max-w-3xl lg:px-8 lg:pt-12">
      {docs.length > 0 && (
        <button onClick={() => download("/documents/export", "recus-mission.csv")} className={`${CTA_SOFT} rise self-start`}>
          <DownloadIcon size={18} className="text-clay" /> Exporter l&apos;historique (CSV)
        </button>
      )}
      {error && <p key={error} role="alert" className="shake rounded-[24px] bg-blush px-5 py-4 text-[15px] leading-relaxed text-clay-dark">{error}</p>}
      {docs.length === 0 && <EmptyState>Vos reçus apparaîtront ici après chaque paiement.</EmptyState>}
      {docs.map((d, i) => {
        const file = `${d.number}.pdf`;
        return (
          <button
            key={d.id}
            onClick={() => download(`/documents/${d.number}`, file)}
            aria-busy={opening === file}
            className="press rise group flex items-center gap-4 rounded-[28px] bg-white p-4 text-left shadow-card"
            style={{ "--i": Math.min(i, 8) } as React.CSSProperties}
          >
            <span aria-hidden className="flex size-13 shrink-0 items-center justify-center rounded-t-[26px] rounded-b-[14px] bg-forest text-clay-light"><ReceiptIcon size={22} /></span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-display text-[19px] font-black">{money(d.amount)} F</span>
              <span className="text-[14px] leading-snug text-muted">{day(d.issued_at)} · {TYPE[d.type]} {d.number}</span>
            </span>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sand text-clay">
              <DownloadIcon size={20} className={opening === file ? "animate-bounce" : "transition-transform duration-300 ease-soft group-hover:translate-y-0.5"} />
              <span className="sr-only">PDF</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
