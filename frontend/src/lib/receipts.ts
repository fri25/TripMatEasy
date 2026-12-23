import { API_BASE, session } from "./api";

/**
 * Reçus PDF : passent par le service worker, qui garde une copie (consultables hors ligne
 * une fois ouverts ou préchargés).
 */
async function fetchDocument(path: string): Promise<Blob | null> {
  const res = await fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${session.token()}` } }).catch(() => null);
  return res?.ok ? res.blob() : null;
}

/** Télécharge un document ; false s'il n'est disponible ni en ligne ni dans le cache. */
export async function downloadDocument(path: string, filename: string): Promise<boolean> {
  const blob = await fetchDocument(path);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

/**
 * Précharge les reçus des séjours à venir pendant qu'il y a du réseau, pour pouvoir les
 * montrer à l'hôtel sans connexion. Quelques dizaines de Ko chacun ; rien si l'utilisateur
 * a activé l'économie de données.
 */
export function warmReceipts(numbers: string[]): void {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (!navigator.onLine || saveData) return;
  numbers.slice(0, 5).forEach((n) => void fetchDocument(`/documents/${encodeURIComponent(n)}`));
}
