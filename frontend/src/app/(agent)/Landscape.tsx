import type { CSSProperties } from "react";
import { FESTIVAL_CITY } from "@/lib/festival";

/*
 * La ville où l'on arrive, dessinée avec les formes du logo : traits ronds, arcs, et la maison.
 * Chaque maison est une vraie adresse de la ville ; sa porte s'éclaire quand l'adresse est ouverte.
 *
 * Repère de 1200 × 292. Le téléphone n'en montre que le milieu (de 350 à 850) : les maisons sont
 * rangées du centre vers les bords, pour que les premières se voient partout.
 */
type Spot = [x: number, y: number, size: number];

const COAST: Spot[] = [
  [424, 176, 0.86], [478, 170, 0.7], [386, 186, 1], [770, 174, 0.8], [816, 184, 0.96], [530, 178, 0.82], [724, 180, 0.72],
  [590, 184, 0.7], [660, 186, 0.78], [868, 178, 0.84], [336, 178, 0.78], [286, 188, 1], [920, 188, 1], [972, 178, 0.8],
  [234, 180, 0.8], [1024, 188, 0.96], [180, 188, 0.96], [1078, 180, 0.82], [128, 182, 0.8], [1130, 190, 0.96], [74, 190, 0.96], [24, 184, 0.8],
];
const HILLS: Spot[] = [
  [452, 184, 0.86], [798, 184, 0.86], [506, 178, 0.7], [392, 186, 0.96], [844, 188, 0.96], [556, 186, 0.74], [604, 188, 0.7],
  [650, 188, 0.74], [900, 186, 0.8], [336, 182, 0.8], [282, 186, 0.96], [956, 184, 0.96], [1010, 178, 0.8], [228, 182, 0.8],
  [1066, 180, 0.96], [172, 184, 0.96], [1120, 182, 0.8], [118, 184, 0.8], [66, 186, 0.96], [1168, 186, 0.8], [1186, 160, 0.6], [20, 176, 0.7],
];
export const MAX_HOUSES = COAST.length;

/** `lit[i]` : l'adresse n° i est ouverte en ce moment. */
export function Landscape({ city, lit }: { city: string; lit: boolean[] }) {
  const coast = city === FESTIVAL_CITY;
  return (
    <svg viewBox="0 0 1200 292" aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/2 -z-10 block w-[max(100%,900px)] -translate-x-1/2">
      {coast ? <Coast /> : <Hills />}
      {(coast ? COAST : HILLS).slice(0, lit.length).map(([x, y, size], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${size})`}>
          <g className="pop [transform-box:fill-box] [transform-origin:50%_100%]" style={{ "--wait": `${650 + i * 45}ms` } as CSSProperties}>
            <path d="M0-44L24-20H18V0H-18V-20H-24Z" fill="var(--wall)" stroke="var(--wall)" strokeWidth="4" strokeLinejoin="round" />
            <path d="M-7 1V-12a7 7 0 0 1 14 0V1Z" fill="var(--door)" />
            <path d="M-7 1V-12a7 7 0 0 1 14 0V1Z" fill="var(--color-sun)" className="lamp" data-on={lit[i]} style={{ transitionDelay: `${(i % 9) * 60}ms` }} />
          </g>
        </g>
      ))}
      <path d={coast ? "M0 188C160 178 300 196 470 184S790 180 940 192 1120 184 1200 190V292H0Z" : "M0 186C140 178 260 196 420 186S700 196 860 190 1090 176 1200 188V292H0Z"} fill="var(--near)" />
      {coast ? <CoastFront /> : <HillsFront />}
    </svg>
  );
}

/** Ouidah : la mer au loin, avec les arcs du logo pour vagues. */
function Coast() {
  return (
    <>
      <g className="land" style={{ "--i": 0 } as CSSProperties}>
        <path d="M0 132H1200V292H0Z" fill="var(--far)" />
        <g fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="5" strokeLinecap="round">
          {[[40, 150], [150, 144], [262, 152], [372, 145], [486, 151], [604, 144], [716, 151], [830, 145], [944, 152], [1050, 145], [1150, 151]].map(([x, y]) => (
            <path key={x} d={`M${x - 24} ${y}q12-11 24 0q12 11 24 0`} />
          ))}
        </g>
      </g>
      <path className="land" style={{ "--i": 2 } as CSSProperties} d="M0 172C180 158 330 176 520 166S840 160 1000 172 1140 166 1200 168V292H0Z" fill="var(--mid)" />
      <Palm x={352} y={178} size={0.92} lean={-14} />
      <Palm x={862} y={176} size={1.04} lean={16} />
      <Palm x={1096} y={178} size={0.9} lean={-10} />
      <Palm x={206} y={180} size={1.05} lean={12} />
    </>
  );
}

function CoastFront() {
  return (
    <>
      <Palm x={404} y={204} size={1.18} lean={12} front />
      <Palm x={832} y={206} size={0.86} lean={-12} front />
      <Palm x={1040} y={208} size={1.2} lean={14} front />
      <Palm x={104} y={206} size={1.15} lean={-14} front />
    </>
  );
}

/** Cocotier : un tronc et sept palmes, tous des arcs à bouts ronds. */
function Palm({ x, y, size, lean, front = false }: { x: number; y: number; size: number; lean: number; front?: boolean }) {
  const tone = front ? "var(--front)" : "var(--palm)";
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g className="land" style={{ "--i": front ? 6 : 4 } as CSSProperties} fill="none" stroke={tone} strokeLinecap="round">
        <path d={`M0 6C${lean * 0.1}-30 ${lean * 0.5}-66 ${lean}-96`} strokeWidth="6.5" />
        <g transform={`translate(${lean} -98)`} strokeWidth="7">
          <path d="M0 0C-12-15-32-17-46-3" />
          <path d="M0 0C-14-6-32 2-40 20" />
          <path d="M0 0C-6-20-20-31-36-30" />
          <path d="M0 0C12-15 32-17 46-3" />
          <path d="M0 0C14-6 32 2 40 20" />
          <path d="M0 0C6-20 20-31 36-30" />
          <path d="M0 0C-3 6-10 14-12 26" />
        </g>
      </g>
    </g>
  );
}

/** Atacora : la chaîne au loin, les tours en terre à toit de chaume, les baobabs. */
function Hills() {
  return (
    <>
      <path className="land" style={{ "--i": 0 } as CSSProperties} d="M0 148C70 118 120 92 190 96S290 134 350 118 440 58 520 62 620 118 690 104 790 50 870 60 970 122 1040 106 1140 84 1200 104V292H0Z" fill="var(--far)" />
      <path className="land" style={{ "--i": 2 } as CSSProperties} d="M0 168C100 142 190 150 280 160S450 132 560 146 720 166 830 146 1030 156 1200 146V292H0Z" fill="var(--mid)" />
      <Baobab x={352} y={186} size={0.9} />
      <Baobab x={1052} y={184} size={0.8} />
      <Towers x={742} y={190} size={0.92} />
      <Towers x={196} y={188} size={0.8} />
    </>
  );
}

function HillsFront() {
  return (
    <>
      <Baobab x={420} y={210} size={1.02} front />
      <Baobab x={966} y={212} size={1.15} front />
    </>
  );
}

function Towers({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g className="land" style={{ "--i": 5 } as CSSProperties} strokeLinejoin="round" strokeLinecap="round">
        <path d="M-30 4V-34H34V4Z" fill="var(--wall)" />
        <path d="M-56 4L-52-52H-22L-18 4ZM20 4L23-44H49L53 4Z" fill="var(--wall)" stroke="var(--wall)" strokeWidth="3" />
        <path d="M-37-92L-60-54H-14ZM36-78L16-46H56Z" fill="var(--thatch)" stroke="var(--thatch)" strokeWidth="6" />
        <path d="M-8 5V-12a9 9 0 0 1 18 0V5Z" fill="var(--door)" />
        <g fill="var(--door)">
          <circle cx="-37" cy="-34" r="3.6" />
          <circle cx="36" cy="-28" r="3.4" />
        </g>
      </g>
    </g>
  );
}

function Baobab({ x, y, size, front = false }: { x: number; y: number; size: number; front?: boolean }) {
  const tone = front ? "var(--front)" : "var(--palm)";
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g className="land" style={{ "--i": front ? 6 : 4 } as CSSProperties} fill="none" stroke={tone} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-15 6C-11-16-14-40-19-60H19C14-40 11-16 15 6Z" fill={tone} />
        <path d="M-14-58C-20-76-36-80-54-78M-10-60C-14-80-26-96-38-100M0-60C0-82-4-96-8-110M10-60C14-80 22-94 32-104M14-58C22-74 38-78 56-80M-36-80C-44-86-52-92-62-92M38-79C46-86 54-94 64-94M22-92C30-90 38-94 46-98M-24-90C-30-86-40-90-48-104" />
      </g>
    </g>
  );
}
