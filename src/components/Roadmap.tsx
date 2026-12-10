/**
 * Écran d'attente pour les espaces sans maquette validée (partenaire, back-office) :
 * liste les fonctions prévues et les points d'API déjà disponibles.
 */
export function Roadmap({ title, subtitle, items }: { title: string; subtitle: string; items: { label: string; endpoint: string }[] }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-1">
        <span className="text-xs font-semibold tracking-[0.08em] text-clay uppercase">Mission&amp;Séjour</span>
        <h1 className="font-display text-3xl font-semibold text-forest">{title}</h1>
        <p className="text-sm text-muted">{subtitle}</p>
      </header>
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((i) => (
          <li key={i.endpoint} className="flex flex-col gap-1 rounded-[18px] bg-white p-4">
            <span className="font-semibold">{i.label}</span>
            <code className="text-xs text-muted">{i.endpoint}</code>
          </li>
        ))}
      </ul>
    </main>
  );
}
