/** Données structurées lues par Google (schema.org). « < » est échappé : un nom d'établissement ne peut pas fermer la balise. */
export function JsonLd({ data }: { data: Record<string, unknown>[] }) {
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": data }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
