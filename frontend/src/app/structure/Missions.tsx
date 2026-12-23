"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, LoadError } from "@/components/ui";
import { apiFetch } from "@/lib/api";
import { day, money } from "@/lib/format";
import { useRequireAuth } from "@/lib/useSession";

interface MissionRow {
  id: number;
  reference: string;
  title: string;
  start_date: string;
  end_date: string;
  status: string;
  total_amount: number;
  members_count: number;
}

/** Suivi des missions en cours et passées, dépenses par mission (CDC 4.2.7). */
export function Missions() {
  const ready = useRequireAuth();
  const [rows, setRows] = useState<MissionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (ready) apiFetch<MissionRow[]>("/structure/missions").then((r) => (setRows(r), setError(null)), (e: Error) => setError(e.message));
  }, [ready, attempt]);

  if (error && !rows) return <div className="pt-4"><LoadError message={error} onRetry={() => setAttempt((a) => a + 1)} /></div>;

  if (!rows) return <div className="mx-4 mt-4 h-24 animate-pulse rounded-[18px] bg-white" />;
  if (!rows.length) return <div className="pt-4"><EmptyState>Aucune mission pour l&apos;instant.</EmptyState></div>;

  return (
    <ul className="flex flex-col gap-2.5 px-4 pt-4 lg:mx-auto lg:w-full lg:max-w-3xl lg:px-8 lg:pt-8">
      {rows.map((m) => (
        <li key={m.id} className="flex flex-col gap-1 rounded-[18px] bg-white p-3.5">
          <span className="text-[15px] font-semibold">{m.title}</span>
          <span className="text-xs text-muted">
            {m.reference} · {day(m.start_date)} → {day(m.end_date)} · {m.members_count} agents
          </span>
          <span className="font-display text-sm font-bold">{money(m.total_amount)} FCFA</span>
        </li>
      ))}
    </ul>
  );
}

export function NewMissionLink() {
  return (
    <Link href="/structure/missions/nouvelle" className="mx-4 mt-4 flex h-12 lg:mx-auto lg:mt-8 lg:w-full lg:max-w-[calc(48rem-4rem)] items-center justify-center rounded-2xl bg-lagoon text-sm font-semibold text-white">
      + Nouvelle mission de groupe
    </Link>
  );
}
