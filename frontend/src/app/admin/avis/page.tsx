"use client";

import { useCallback, useState } from "react";
import { Button, Empty, Loading, PageTitle, Pager, StatusBadge } from "@/components/dashboard/ui";
import { StarIcon } from "@/components/icons";
import { apiFetch } from "@/lib/api";
import { useResource, when, type Paginated } from "@/lib/dashboard";
import { REVIEW_STATUS } from "@/lib/labels";

interface AdminReview {
  id: number;
  rating: number;
  comment: string | null;
  status: string;
  created_at: string;
  user: { id: number; name: string | null } | null;
  partner: { id: number; name: string };
}

/** Modération des avis (CDC 4.4.4) ; seuls des clients ayant payé peuvent en déposer. */
export default function ReviewsPage() {
  const [page, setPage] = useState(1);
  const { data, reload } = useResource(useCallback(() => apiFetch<Paginated<AdminReview>>(`/admin/reviews?page=${page}`), [page]));

  async function moderate(r: AdminReview) {
    await apiFetch(`/admin/reviews/${r.id}`, { method: "PUT", json: { status: r.status === "published" ? "hidden" : "published" } });
    reload();
  }

  return (
    <>
      <PageTitle title="Avis" subtitle="Masquer un avis le retire de la fiche et recalcule la note de l'établissement." />
      {!data ? <Loading /> : data.data.length === 0 ? <div className="rounded-[24px] bg-white"><Empty>Aucun avis pour l&apos;instant.</Empty></div> : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {data.data.map((r) => (
            <li key={r.id} className={`rise flex flex-col gap-2 rounded-[24px] bg-white p-4 shadow-card lg:p-5 ${r.status === "hidden" ? "opacity-70" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <span className="flex flex-col">
                  <span className="font-semibold">{r.partner.name}</span>
                  <span className="text-xs text-muted">{r.user?.name ?? "Agent"} · {when(r.created_at)}</span>
                </span>
                <span role="img" aria-label={`${r.rating} sur 5`} className="flex shrink-0 gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => <StarIcon key={n} size={15} className={n <= r.rating ? "text-sun" : "text-sand-deep"} />)}
                </span>
              </div>
              <p className="text-sm">{r.comment ?? <span className="text-muted">Sans commentaire</span>}</p>
              <div className="flex items-center justify-between border-t border-line pt-2">
                <StatusBadge status={r.status} map={REVIEW_STATUS} />
                <Button size="sm" variant={r.status === "published" ? "danger" : "ghost"} onClick={() => moderate(r)}>{r.status === "published" ? "Masquer" : "Republier"}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && <div className="mt-3 rounded-[24px] bg-white empty:hidden"><Pager page={data.current_page} last={data.last_page} onPage={setPage} /></div>}
    </>
  );
}
