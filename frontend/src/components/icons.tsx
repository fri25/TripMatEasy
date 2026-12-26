/*
 * Icônes Tripizi, dessinées dans la langue du logo : des formes pleines et rondes comme sa maison,
 * sa porte en arche, son anneau et ses arcs. Repère de 24 × 24, une seule couleur (currentColor).
 *
 *  - `Solid` : les choses et les lieux (lit, couverts, ticket, boutique…), pleins, détails évidés ;
 *  - `Line` : les gestes et les directions (flèche, coche, recherche…), en trait épais à bouts ronds.
 *
 * Aucun emoji ni caractère à la place d'une icône (✓ ★ → ✕) : leur dessin change d'un téléphone à l'autre.
 */
import type { ReactElement, SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

function Line({ size = 20, strokeWidth = 2.6, children, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

function Solid({ size = 20, children, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

/** Rectangle arrondi ; dans un tracé `Solid`, un second rectangle à l'intérieur du premier l'évide. */
const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`;
const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`;

/* --- Dormir, manger, se repérer --- */

/** La maison du logo, telle quelle. */
export const HomeIcon = (p: P) => <Solid {...p}><path stroke="currentColor" strokeWidth="1.2" d="M12 3.4L21 12.4H18.9V20.4H14.5V16a2.5 2.5 0 0 0-5 0V20.4H5.1V12.4H3Z" /></Solid>;
export const LogoIcon = HomeIcon;
export const BedIcon = (p: P) => <Solid {...p}><path fill="none" stroke="currentColor" strokeWidth="2.6" d="M2.8 5.4V19.4M21.2 16V19.4" /><path d={`M10.4 8h5.4a6.7 6.7 0 0 1 6.7 6.7V17.2H1.6V14.4H9.2V9.2A1.2 1.2 0 0 1 10.4 8z${disc(6.4, 10.9, 2.3)}`} /></Solid>;
export const ForkIcon = (p: P) => (
  <Solid {...p}>
    <path fill="none" stroke="currentColor" strokeWidth="2.1" d="M4.1 3.2V8M7.6 3.2V8M11.1 3.2V8" />
    <path d="M3.05 7.6h9.1v.6c0 2.3-1.3 4-3.2 4.6V20.6a1.35 1.35 0 0 1-2.7 0V12.8C4.35 12.2 3.05 10.5 3.05 8.2z" />
    <path d="M17.6 2.2c2.1 0 3.6 2.3 3.6 5.2 0 2.4-.9 4.3-2.25 5V20.6a1.35 1.35 0 0 1-2.7 0V12.4C14.9 11.7 14 9.8 14 7.4c0-2.9 1.5-5.2 3.6-5.2z" />
  </Solid>
);
export const PinIcon = (p: P) => <Solid {...p}><path d={`M12 1.8a8.4 8.4 0 0 1 8.4 8.4c0 4.9-4.7 9.3-7.2 11.4a1.9 1.9 0 0 1-2.4 0C8.3 19.5 3.6 15.1 3.6 10.2A8.4 8.4 0 0 1 12 1.8z${disc(12, 10.1, 3.1)}`} /></Solid>;
export const WalkIcon = (p: P) => (
  <Solid {...p}>
    <circle cx="13.6" cy="4.1" r="2.3" />
    <path fill="none" stroke="currentColor" strokeWidth="2.7" d="M12.2 9.2L10.8 14.2L14 16.8L14.8 21.2M10.6 14.6L9.8 17.8L6.8 21" />
    <path fill="none" stroke="currentColor" strokeWidth="2.3" d="M11.8 9.1L8.2 10.8L7.2 13.8M12.6 9.2L14.8 12L17.8 12.8" />
  </Solid>
);
/** « Autour de moi » : l'anneau du logo, avec vous au milieu. */
export const TargetIcon = (p: P) => <Line {...p}><circle cx="12" cy="12" r="6.4" /><circle cx="12" cy="12" r="2.3" fill="currentColor" stroke="none" /><path d="M12 1.9V4.6M12 19.4V22.1M1.9 12H4.6M19.4 12H22.1" /></Line>;
export const StoreIcon = (p: P) => (
  <Solid {...p}>
    <path d="M5.3 3h13.4a1.5 1.5 0 0 1 1.4 1L22 8.6a2.7 2.7 0 0 1-5 1.5 2.8 2.8 0 0 1-5 0 2.8 2.8 0 0 1-5 0 2.7 2.7 0 0 1-5-1.5L3.9 4a1.5 1.5 0 0 1 1.4-1z" />
    <path d="M4.2 13.4c1 .1 2-.2 2.8-.7 1.5 1 3.5 1 5 0 1.5 1 3.5 1 5 0 .8.5 1.8.8 2.8.7V19.4A1.6 1.6 0 0 1 18.2 21H14.6V18a2.6 2.6 0 0 0-5.2 0V21H5.8A1.6 1.6 0 0 1 4.2 19.4z" />
  </Solid>
);

/* --- Commander, payer, garder une preuve --- */

export const TicketIcon = (p: P) => <Solid {...p}><path d={`M4 5h16a1.8 1.8 0 0 1 1.8 1.8V9.3a2.75 2.75 0 0 0 0 5.4v2.5A1.8 1.8 0 0 1 20 19H4a1.8 1.8 0 0 1-1.8-1.8V14.7a2.75 2.75 0 0 0 0-5.4V6.8A1.8 1.8 0 0 1 4 5z${box(13.8, 7.2, 1.8, 2.6, 0.9)}${box(13.8, 10.7, 1.8, 2.6, 0.9)}${box(13.8, 14.2, 1.8, 2.6, 0.9)}`} /></Solid>;
export const BookingsIcon = TicketIcon;
export const BagIcon = (p: P) => <Solid {...p}><path fill="none" stroke="currentColor" strokeWidth="2.3" d="M8.4 8.4V6.8a3.6 3.6 0 0 1 7.2 0V8.4" /><path d="M6 7.6H18A1.8 1.8 0 0 1 19.8 9.2L20.8 19.4A2 2 0 0 1 18.8 21.6H5.2A2 2 0 0 1 3.2 19.4L4.2 9.2A1.8 1.8 0 0 1 6 7.6zM7.6 11.9a4.4 4.4 0 0 0 8.8 0 1 1 0 0 0-2 0 2.4 2.4 0 0 1-4.8 0 1 1 0 0 0-2 0z" /></Solid>;
/** Bas du papier en arcs, comme les vagues du logo. */
export const ReceiptIcon = (p: P) => <Solid {...p}><path d={`M6.4 2.2H17.6A2 2 0 0 1 19.6 4.2V20.6a1 1 0 0 1-1.7.7 1.9 1.9 0 0 0-2.7 0 1.9 1.9 0 0 1-2.7 0 .7.7 0 0 0-1 0 1.9 1.9 0 0 1-2.7 0 1.9 1.9 0 0 0-2.7 0 1 1 0 0 1-1.7-.7V4.2A2 2 0 0 1 6.4 2.2z${box(7.8, 6.6, 8.4, 2.1, 1.05)}${box(7.8, 11.1, 5.2, 2.1, 1.05)}`} /></Solid>;
export const WalletIcon = (p: P) => <Solid {...p}><path d={`M5.6 5.4L15.4 2.6A1.8 1.8 0 0 1 17.7 4.3V5.4z`} /><path d={`M5 6.6H18.8A2.8 2.8 0 0 1 21.6 9.4V18.4A2.8 2.8 0 0 1 18.8 21.2H5A2.8 2.8 0 0 1 2.2 18.4V9.4A2.8 2.8 0 0 1 5 6.6zM21.6 11.6H16.6a2.4 2.4 0 0 0 0 4.8H21.6z${disc(16.9, 14, 1.15)}`} /></Solid>;
export const PhoneIcon = (p: P) => <Solid {...p}><path d={`${box(6, 1.8, 12, 20.4, 3)}${box(8.2, 4.8, 7.6, 11.4, 1.2)}${disc(12, 19.1, 1.15)}`} /></Solid>;
export const LockIcon = (p: P) => <Solid {...p}><path fill="none" stroke="currentColor" strokeWidth="2.6" d="M7.8 11V7.6a4.2 4.2 0 0 1 8.4 0V11" /><path d={`${box(4.2, 9.8, 15.6, 11.8, 3)}M10.3 18.6V15.4a1.7 1.7 0 0 1 3.4 0V18.6z`} /></Solid>;
export const StarIcon = (p: P) => <Solid {...p}><path stroke="currentColor" strokeWidth="2" d="M12 3.4L14.6 8.8L20.4 9.6L16.2 13.7L17.2 19.5L12 16.7L6.8 19.5L7.8 13.7L3.6 9.6L9.4 8.8Z" /></Solid>;

/* --- Temps --- */

export const CalendarIcon = (p: P) => <Solid {...p}><path fill="none" stroke="currentColor" strokeWidth="2.4" d="M7.8 2.6V6M16.2 2.6V6" /><path d={`${box(2.6, 4.2, 18.8, 17.4, 3.6)}${box(5, 10, 14, 9.2, 1.6)}`} /><path d={box(13, 13.2, 3.8, 3.8, 1.2)} /></Solid>;
export const ClockIcon = (p: P) => <Line {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7.2V12.2L15.2 14.2" /></Line>;

/* --- Personnes, échanges --- */

export const UserIcon = (p: P) => <Solid {...p}><circle cx="12" cy="7.4" r="4.7" /><path d="M12 13.8c4.9 0 8.6 2.9 8.6 6.6a1.4 1.4 0 0 1-1.4 1.4H4.8a1.4 1.4 0 0 1-1.4-1.4c0-3.7 3.7-6.6 8.6-6.6z" /></Solid>;
export const GroupIcon = (p: P) => <Solid {...p}><circle cx="8.6" cy="8" r="3.9" /><path d="M8.6 13.4c4 0 7 2.4 7 5.6a1.3 1.3 0 0 1-1.3 1.3H2.9A1.3 1.3 0 0 1 1.6 19c0-3.2 3-5.6 7-5.6z" /><circle cx="17.2" cy="8.8" r="3" /><path d="M17.2 13.4c3 0 5.2 2 5.2 4.6a1.2 1.2 0 0 1-1.2 1.2H17.6c0-2.2-1-4.1-2.7-5.4.7-.3 1.5-.4 2.3-.4z" /></Solid>;
export const ChatIcon = (p: P) => <Solid {...p}><path d={`M12 2.6c5.5 0 9.8 3.7 9.8 8.5s-4.3 8.5-9.8 8.5c-1.1 0-2.2-.2-3.2-.4L4.6 21.6A1 1 0 0 1 3.1 20.5L4.2 16.7C2.9 15.2 2.2 13.2 2.2 11.1 2.2 6.3 6.5 2.6 12 2.6z${disc(7.7, 11.1, 1.35)}${disc(12, 11.1, 1.35)}${disc(16.3, 11.1, 1.35)}`} /></Solid>;

/* --- Équipements --- */

export const SnowIcon = (p: P) => <Line strokeWidth={2.3} {...p}><path d="M12 2.4V21.6M3.7 7.2L20.3 16.8M3.7 16.8L20.3 7.2M9.4 4.2L12 6.6L14.6 4.2M9.4 19.8L12 17.4L14.6 19.8" /></Line>;
export const BoltIcon = (p: P) => <Solid {...p}><path stroke="currentColor" strokeWidth="1.8" d="M13.4 3L5 13.6H11.2L10.2 21L19 10.2H12.6Z" /></Solid>;
export const WifiIcon = (p: P) => <Line {...p}><path d="M2.4 9.4a13.6 13.6 0 0 1 19.2 0M6 13.6a8.6 8.6 0 0 1 12 0" /><circle cx="12" cy="18.6" r="2" fill="currentColor" stroke="none" /></Line>;
export const ParkingIcon = (p: P) => <Solid {...p}><path d={`${box(2.8, 2.8, 18.4, 18.4, 5)}M8.4 16.8V7.8A1.2 1.2 0 0 1 9.6 6.6H13a4 4 0 0 1 0 8H11V16.8a1.3 1.3 0 0 1-2.6 0zM11 9.1V12.1H12.9a1.5 1.5 0 0 0 0-3z`} /></Solid>;

/* --- Gestes et directions --- */

export const SearchIcon = (p: P) => <Line strokeWidth={2.9} {...p}><circle cx="10.6" cy="10.6" r="6.9" /><path d="M15.8 15.8L20.8 20.8" /></Line>;
export const ArrowIcon = (p: P) => <Line strokeWidth={2.9} {...p}><path d="M4 12H19.4M13.2 5.6L19.6 12L13.2 18.4" /></Line>;
export const BackIcon = (p: P) => <Line strokeWidth={3} {...p}><path d="M14.8 5L7.8 12L14.8 19" /></Line>;
export const ChevronIcon = (p: P) => <Line strokeWidth={3} {...p}><path d="M5.6 9L12 15.4L18.4 9" /></Line>;
export const CheckIcon = (p: P) => <Line strokeWidth={3.4} {...p}><path d="M4.6 12.8L9.6 17.8L19.4 7" /></Line>;
export const CloseIcon = (p: P) => <Line strokeWidth={3.4} {...p}><path d="M6 6L18 18M18 6L6 18" /></Line>;
export const MinusIcon = (p: P) => <Line strokeWidth={3} {...p}><path d="M5 12H19" /></Line>;
export const PlusIcon = (p: P) => <Line strokeWidth={3} {...p}><path d="M12 5V19M5 12H19" /></Line>;
export const DownloadIcon = (p: P) => <Line strokeWidth={2.8} {...p}><path d="M12 3.4V14.6M6.6 9.8L12 15.2L17.4 9.8M4.6 20.4H19.4" /></Line>;
export const TransferIcon = (p: P) => <Line strokeWidth={2.8} {...p}><path d="M3.6 8H19.6L15.8 4.2M20.4 16H4.4L8.2 19.8" /></Line>;
export const LogoutIcon = (p: P) => <Line strokeWidth={2.8} {...p}><path d="M12.6 3.6H7.4A3 3 0 0 0 4.4 6.6V17.4A3 3 0 0 0 7.4 20.4H12.6M10.4 12H20.4M16.4 7.8L20.6 12L16.4 16.2" /></Line>;

/* --- États et tableaux de bord --- */

export const InfoIcon = (p: P) => <Solid {...p}><path d={`${disc(12, 12, 10)}${disc(12, 7.4, 1.5)}${box(10.7, 10.4, 2.6, 7, 1.3)}`} /></Solid>;
/** Attention : la même pastille, le point en bas. */
export const AlertIcon = (p: P) => <Solid {...p}><path d={`${disc(12, 12, 10)}${box(10.7, 6, 2.6, 7.4, 1.3)}${disc(12, 16.6, 1.5)}`} /></Solid>;
export const DashboardIcon = (p: P) => <Solid {...p}><path d={`${box(2.6, 2.6, 8.2, 10.6, 2.4)}${box(13.2, 2.6, 8.2, 6, 2.4)}${box(13.2, 10.8, 8.2, 10.6, 2.4)}${box(2.6, 15.4, 8.2, 6, 2.4)}`} /></Solid>;
export const SettingsIcon = (p: P) => <Line {...p}><path d="M3.4 7.4H10M18.4 7.4H20.6M3.4 16.6H5.6M14 16.6H20.6" /><circle cx="14.2" cy="7.4" r="2.7" /><circle cx="9.8" cy="16.6" r="2.7" /></Line>;

export const amenityIcon: Record<string, (p: P) => ReactElement> = {
  air_conditioning: SnowIcon,
  generator: BoltIcon,
  wifi: WifiIcon,
  parking: ParkingIcon,
};
