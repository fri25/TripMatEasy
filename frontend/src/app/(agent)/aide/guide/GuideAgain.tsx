"use client";

import { useRouter } from "next/navigation";
import { WelcomeGuide } from "@/components/WelcomeGuide";

export function GuideAgain() {
  const router = useRouter();
  return <WelcomeGuide onDone={() => router.push("/vodun-days")} doneLabel={["Trouver à manger", "Find food"]} />;
}
