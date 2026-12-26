"use client";

import { useId, useState } from "react";
import { FALLBACK_CITIES, useCities } from "@/lib/city";
import type { City } from "@/lib/types";

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Choix d'une ville avec recherche : on tape quelques lettres (accents facultatifs,
 * « tangu » trouve Tanguiéta), puis on choisit à la souris ou au clavier.
 */
export function CityCombobox({
  value,
  onChange,
  label = "Ville",
  className = "",
  inputClassName = "",
  initialCities,
}: {
  value: string;
  onChange: (slug: string) => void;
  label?: string;
  className?: string;
  inputClassName?: string;
  /** Liste fournie par le serveur, pour afficher le nom de la ville dès le premier rendu. */
  initialCities?: City[] | null;
}) {
  const cities = useCities() ?? (initialCities?.length ? initialCities : FALLBACK_CITIES);
  const id = useId();
  const [query, setQuery] = useState<string | null>(null); // null : on affiche la ville choisie
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const current = cities.find((c) => c.slug === value);
  const results = query ? cities.filter((c) => normalize(c.name).includes(normalize(query))) : cities;
  const highlighted = results[Math.min(active, results.length - 1)];

  function pick(slug: string) {
    setQuery(null);
    setOpen(false);
    if (slug !== value) onChange(slug);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.max(0, Math.min(results.length - 1, a + (e.key === "ArrowDown" ? 1 : -1))));
    } else if (e.key === "Enter" && open && highlighted) {
      e.preventDefault();
      pick(highlighted.slug);
    } else if (e.key === "Escape") {
      setQuery(null);
      setOpen(false);
    }
  }

  return (
    <div className={`relative ${className}`}>
      <input
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && highlighted ? `${id}-${highlighted.slug}` : undefined}
        autoComplete="off"
        placeholder="Rechercher une ville"
        value={query ?? current?.name ?? ""}
        onFocus={(e) => {
          e.target.select();
          setActive(Math.max(0, cities.findIndex((c) => c.slug === value)));
          setOpen(true);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onBlur={() => {
          setQuery(null);
          setOpen(false);
        }}
        onKeyDown={onKeyDown}
        className={`w-full min-w-0 ${inputClassName}`}
      />
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={label} className="absolute top-full left-0 z-40 mt-2 max-h-72 w-full min-w-56 overflow-auto rounded-[22px] bg-white p-1.5 text-ink shadow-lift animate-[tz-drop_0.3s_var(--ease-soft)]">
          {results.length ? (
            results.map((c) => (
              <li
                key={c.slug}
                id={`${id}-${c.slug}`}
                role="option"
                aria-selected={c.slug === value}
                onMouseDown={(e) => {
                  e.preventDefault(); // garde le focus jusqu'au choix
                  pick(c.slug);
                }}
                onMouseEnter={() => setActive(results.indexOf(c))}
                className={`cursor-pointer rounded-[16px] px-3 py-2.5 text-[16px] transition-colors ${c === highlighted ? "bg-mint text-forest" : ""} ${c.slug === value ? "font-semibold" : ""}`}
              >
                {c.name}
              </li>
            ))
          ) : (
            <li className="px-3 py-2.5 text-sm text-muted">Aucune ville trouvée</li>
          )}
        </ul>
      )}
    </div>
  );
}
