import type { ReactNode } from "react";
import { LoopDone, LoopLoader, RING, THREAD } from "@/components/motion/Thread";

/** Attente, réussite ou échec d'un paiement : le même fil, dans trois états. */
export function Outcome({ state, title, children }: { state: "waiting" | "done" | "failed"; title: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-7 px-6 py-14 text-center lg:mx-auto lg:my-12 lg:w-full lg:max-w-2xl lg:flex-none lg:rounded-[44px] lg:bg-white lg:p-16 lg:shadow-lift">
      {state === "waiting" && <LoopLoader className="w-60 lg:w-72" />}
      {state === "done" && <LoopDone className="w-64 lg:w-80" />}
      {state === "failed" && (
        <svg viewBox="0 0 400 230" aria-hidden="true" className="w-60 lg:w-72">
          <path d={THREAD} fill="none" stroke="var(--color-sand-deep)" strokeWidth="20" strokeLinecap="round" />
          <circle cx={RING.x} cy={RING.y} r="58" fill="var(--color-flame)" className="pop [transform-box:fill-box] [transform-origin:center]" />
          <path d="M196 108L236 148M236 108L196 148" pathLength="1" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" className="draw [--draw:400ms] [--wait:350ms]" />
        </svg>
      )}
      <h1 key={state} className="rise font-display text-[32px] leading-tight text-balance [--wait:200ms] lg:text-5xl">{title}</h1>
      <div className="rise flex max-w-md flex-col items-center gap-5 text-[16px] leading-relaxed text-muted [--wait:320ms]">{children}</div>
    </div>
  );
}
