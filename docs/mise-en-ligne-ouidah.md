# Mise en ligne : Ouidah et les fiches d'hôtels

L'étape 1 se fait **toute seule** au déploiement. Les étapes 0 et 2 se lancent **une fois**, sur le serveur, dans le dossier du projet.

Elles ont été essayées le 27 décembre 2026 sur une copie PostgreSQL remise dans l'état de la production (9 villes, 21 hôtels). Les relancer ne crée aucun doublon.

## Ce qui va changer dans la base

| Étape | Changement | Visible du public ? |
|---|---|---|
| 1 | Ville **Ouidah** créée et ouverte | Oui, tout de suite |
| 1 | **13 adresses** de `etablissements_ouidah.csv` (7 hébergements, 6 restaurants), statut « prospect » | Non, jusqu'à leur activation |
| 2 | Texte de **21 fiches d'hôtels** de l'Atacora : « Fiche de prospection… » devient « Informations en cours de vérification. Chambres et prix bientôt disponibles. » | Oui, tout de suite |

Rien n'est supprimé.

## 0. Sauvegarder

```sh
docker compose exec backup backup.sh once avant-ouidah
```

## 1. Ouidah et ses 13 adresses : automatique

Rien à lancer : la migration `2026_12_31_000001_import_ouidah` s'en charge au déploiement, après la sauvegarde automatique. À la moindre erreur, rien n'est enregistré, la migration échoue dans les journaux et sera réessayée au déploiement suivant.

Avec un terminal, on peut contrôler le résultat. La commande doit annoncer « Bilan : 13 inchangé. » :

```sh
docker compose exec api php artisan tripmateasy:import-data etablissements_ouidah.csv --dry-run
```

## 2. Texte des 21 fiches d'hôtels

```sh
# Liste, sans rien changer : doit finir par « 21 fiche(s) à modifier. »
docker compose exec api php artisan tripmateasy:refresh-prospect-notes

# Enregistrement
docker compose exec api php artisan tripmateasy:refresh-prospect-notes --apply
```

## 3. Vérifier

- `https://tripmateasy.eflex.app/hotels?city=ouidah` s'ouvre avec le nom « Ouidah ».
- Une fiche d'hôtel de Natitingou affiche le nouveau texte.
- `https://tripmateasy.eflex.app/api/v1/adresse-inexistante` affiche seulement un court message, sans « trace » ni « file ».
- Aide → « Écrire à l'équipe » ouvre WhatsApp sur le bon numéro.

Le catalogue est gardé en cache : attendre quelques minutes avant de conclure qu'une page n'a pas changé.

## 4. Rendre les adresses de Ouidah visibles

Dans l'admin, **Partenaires → Prospects**, une adresse à la fois, après accord de l'établissement :

1. rattacher le gérant et son numéro de versement ;
2. passer le statut à « Actif » ;
3. pour un restaurant, **ajouter au moins un plat disponible**. Sans plat, il n'apparaît pas dans « Manger autour de moi ».

## En cas de problème

Restaurer la sauvegarde de l'étape 0 : voir [restauration.md](restauration.md).
