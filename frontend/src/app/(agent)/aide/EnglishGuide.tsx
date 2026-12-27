"use client";

import Link from "next/link";
import { FORWARD } from "@/components/motion/Screen";
import { setLang } from "@/lib/lang";

/** Ouvre le guide en anglais, et garde l'anglais pour la suite du parcours repas. */
export function EnglishGuide({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/aide/guide"
      transitionTypes={FORWARD}
      onClick={() => setLang("en")}
      lang="en"
      aria-label="English: read the guide in English"
      className={`press flex h-11 items-center rounded-full border-2 border-white px-4 text-base font-bold text-white hover:text-white ${className}`}
    >
      English
    </Link>
  );
}
