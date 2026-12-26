"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowIcon, GroupIcon, PlusIcon } from "@/components/icons";
import { FORWARD } from "@/components/motion/Screen";
import { CTA, EmptyState, ListSkeleton, LoadError } from "@/components/ui";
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

  if (!rows) return <ListSkeleton />;
  if (!rows.length) return <div className="pt-4"><EmptyState>Aucune mission pour l&apos;instant.</EmptyState></div>;

  return (
    <ul className="flex flex-col gap-3 px-4 pt-5 lg:mx-auto lg:w-full lg:max-w-3xl lg:px-8 lg:pt-8">
      {rows.map((m, i) => (
        <li key={m.id} className="rise flex flex-col gap-3 rounded-[28px] bg-white p-5 shadow-card" style={{ ["--i" as string]: Math.min(i, 6) }}>
          <span className="flex items-start justify-between gap-4">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-display text-[19px] leading-tight font-extrabold">{m.title}</span>
              <span className="text-[14px] text-muted">{m.reference}</span>
            </span>
            <span className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-mint px-3 text-[14px] font-bold text-forest">
              <GroupIcon size={17} /> {m.members_count}<span className="sr-only"> agents</span>
            </span>
          </span>
          <span className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <span className="flex items-center gap-2 text-[15px]">{day(m.start_date)} <ArrowIcon size={15} className="text-clay" /> {day(m.end_date)}</span>
            <span className="font-display text-[18px] font-black">{money(m.total_amount)} <span className="text-[13px] font-bold text-muted">FCFA</span></span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function NewMissionLink() {
  return (
    <Link href="/structure/missions/nouvelle" transitionTypes={FORWARD} className={`${CTA} rise relative z-10 mx-4 -mt-5 shadow-lift lg:mx-auto lg:w-full lg:max-w-[calc(48rem-4rem)]`}>
      <PlusIcon size={20} /> Nouvelle mission de groupe
    </Link>
  );
}
