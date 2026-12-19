import { redirect } from "next/navigation";

/** Adresse courte, facile à dire ou à écrire sur une affiche : /ouidah → /vodun-days. */
export default function OuidahPage() {
  redirect("/vodun-days");
}
