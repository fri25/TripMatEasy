# Référencement Google de Tripizi

## Comment ça marche

Chaque ville a sa propre page, que Google peut classer :

| Page | Contenu |
|---|---|
| `/hotels/ouidah`, `/hotels/natitingou`… | Hôtels de la ville |
| `/restaurants/ouidah`, `/restaurants/natitingou`… | Restaurants et maquis de la ville |
| `/hotels/atacora`, `/restaurants/atacora` | Toutes les villes de l'Atacora |
| `/hotels/<établissement>`, `/restaurants/<établissement>` | Une fiche |

- Les anciennes adresses (`/hotels?city=ouidah`) marchent toujours et désignent la nouvelle à Google.
- **Une ville sans établissement n'est pas proposée à Google** (`noindex`). Dès qu'un établissement y est actif, sa page devient visible et entre dans le plan du site en une heure environ.
- `/sitemap.xml` et `/robots.txt` se mettent à jour seuls.
- Chaque fiche décrit l'établissement à Google (adresse, GPS, équipements, prix, horaires, note), avec les seules informations affichées sur la page.
- Les pages privées (connexion, paiement, reçus, commandes, espaces partenaire, structure et admin) restent hors de Google.

Le code est dans `frontend/src/lib/seo.ts` (titres, descriptions, textes des villes) et `frontend/src/lib/links.ts` (adresses).

## Mots-clés visés

Liste établie d'après les recherches courantes de voyage et les pages déjà classées. Les volumes n'ont pas été mesurés : Search Console donnera les vrais chiffres après quelques semaines.

### Hôtels

| Recherche | Page |
|---|---|
| réservation hôtel Ouidah, hôtel Ouidah, hôtel Ouidah prix, chambre Ouidah, maison d'hôtes Ouidah, où dormir à Ouidah | `/hotels/ouidah` |
| hôtel Ouidah Vodun Days, hébergement Vodun Days 2027 | `/vodun-days`, `/hotels/ouidah` |
| réservation hôtel Natitingou, hôtel Natitingou, auberge Natitingou, où dormir à Natitingou | `/hotels/natitingou` |
| hôtel Tanguiéta, hôtel Pendjari, hôtel parc de la Pendjari | `/hotels/tanguieta` |
| hôtel Boukoumbé, dormir tata somba | `/hotels/boukoumbe` |
| hôtel Kouandé, Kérou, Péhunco, Cobly, Matéri, Toucountouna | `/hotels/<ville>` |
| hôtel Atacora, hôtel nord Bénin | `/hotels/atacora` |
| nom d'un hôtel (« hôtel Bellevue Natitingou ») | sa fiche |
| hôtel Bénin Mobile Money, réserver hôtel MTN MoMo | accueil et pages de ville |

### Restaurants

| Recherche | Page |
|---|---|
| restaurant Ouidah, maquis Ouidah, où manger à Ouidah | `/restaurants/ouidah` |
| où manger Vodun Days | `/vodun-days` |
| restaurant Natitingou, maquis Natitingou, où manger à Natitingou | `/restaurants/natitingou` |
| restaurant Tanguiéta, Boukoumbé… | `/restaurants/<ville>` |
| restaurant près de moi, restaurant autour de moi | `/autour` |
| nom d'un restaurant, plat et ville (« akassa Ouidah ») | sa fiche |

Les plus accessibles d'abord : les noms d'établissements et les petites villes, où il y a peu de concurrence. « Hôtel Ouidah » est tenu par Booking, Hotels.com et Expedia : il faudra des mois, des fiches complètes et des liens.

## À faire hors du code, dans l'ordre

1. **Décider du nom de domaine.** `tripmateasy.eflex.app` est un sous-domaine d'EFLEX et ne contient pas « Tripizi ». Un domaine à soi (`.bj` ou `.com`) est préférable, et il vaut mieux le choisir **avant** de chercher des liens. Le changement touche `docker-compose.yml` et `NEXT_PUBLIC_SITE_URL`.
2. **Mettre Ouidah en ligne** : importer la ville et activer les établissements, voir [mise-en-ligne-ouidah.md](mise-en-ligne-ouidah.md). Sans cela, aucune page de Ouidah ne peut apparaître, à part `/vodun-days`.
3. **Inscrire de vrais restaurants** : sans restaurant actif, les pages `/restaurants/…` restent hors de Google.
4. **Search Console** (https://search.google.com/search-console) :
   - ajouter le site en « Préfixe de l'URL », puis choisir « Balise HTML » ;
   - copier seulement le code contenu dans `content="…"` ;
   - le mettre dans la variable `GOOGLE_SITE_VERIFICATION` sur EFLEX, redéployer, puis valider ;
   - dans « Sitemaps », envoyer `sitemap.xml` ;
   - dans « Inspection de l'URL », demander l'indexation de l'accueil, `/vodun-days`, `/hotels/ouidah`, `/hotels/natitingou`, `/hotels/tanguieta`.
5. **Bing Webmaster Tools** : importer le site depuis Search Console. Bing alimente aussi d'autres moteurs.
6. **Compléter les fiches** : vraies photos, prix, GPS et description propre à chaque établissement. C'est ce qui départage deux sites sur la même recherche.
7. **Obtenir des liens** : chaque hôtel et restaurant partenaire (site, page Facebook, fiche Google) vers sa fiche Tripizi ; mairies, offices de tourisme, blogs de voyage, presse béninoise. Ne pas acheter de liens : Google les sanctionne.

## Suivi

Une fois par mois, dans Search Console : « Performances » (recherches, clics, position) et « Pages » (pages refusées). Une recherche avec beaucoup d'affichages mais peu de clics demande un meilleur titre.
