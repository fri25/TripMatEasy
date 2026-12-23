# Sauvegardes et restauration de la base

## Ce qui est sauvegardé, et où

| Quand | Par quoi | Fichier |
|---|---|---|
| À chaque déploiement, **avant** les migrations | service `predeploy-backup` | `missions-AAAAMMJJ-HHMMSS-avant-deploiement.dump` |
| Tous les jours à 3 h (heure du Bénin) | service `backup` | `missions-…-quotidien.dump` |
| À la demande | `docker compose exec backup backup.sh once manuel` | `missions-…-manuel.dump` |

- Les fichiers sont dans le volume Docker **`pgbackups`**, séparé du volume de la base (`pgdata`).
- Ils sont conservés **7 jours** (`BACKUP_RETENTION_DAYS`). Les plus anciens ne sont supprimés qu'après une nouvelle sauvegarde réussie.
- Chaque sauvegarde est relue (`pg_restore --list`) ; un fichier illisible est jeté et l'erreur apparaît dans les logs.
- Si la sauvegarde avant déploiement échoue, **les migrations ne sont pas lancées**.
- Si une copie hors serveur est configurée (voir plus bas), chaque sauvegarde y est aussi envoyée, **chiffrée**.

Les fichiers sont au format « custom » de PostgreSQL (compressé) : on les restaure avec `pg_restore`, pas avec `psql`.

Les commandes ci-dessous se lancent sur le serveur, dans le dossier du projet.

## Vérifier que les sauvegardes tournent

```sh
docker compose ps backup                    # doit afficher « healthy »
docker compose logs --tail=50 backup        # lignes « [backup] … OK »
docker compose exec backup ls -lh /backups  # liste des sauvegardes
```

`unhealthy` veut dire : aucune sauvegarde réussie depuis plus de 26 h. Regarder les logs.

## Restaurer

> ⚠️ La restauration **remplace** le contenu de la base. Les réservations et paiements
> reçus après l'heure de la sauvegarde seront perdus : notez-les avant (admin → Transactions,
> et le tableau de bord FedaPay, qui fait foi pour les paiements).

### 1. Choisir la sauvegarde

```sh
docker compose exec backup ls -lh /backups
```

### 2. Arrêter tout ce qui écrit dans la base

```sh
docker compose stop api worker scheduler web
```

### 3. Sauvegarder l'état actuel, même abîmé

Pour pouvoir revenir en arrière si la restauration n'est pas la bonne :

```sh
docker compose exec backup backup.sh once avant-restauration
```

### 4. (Conseillé) Tester d'abord dans une base à part

```sh
F=/backups/missions-20270103-020000-quotidien.dump   # le fichier choisi
docker compose exec backup sh -c "createdb missions_test && pg_restore --no-owner --exit-on-error -d missions_test $F"
docker compose exec backup psql -d missions_test -c "select count(*) from bookings; select max(created_at) from payments;"
docker compose exec backup dropdb missions_test
```

### 5. Restaurer la vraie base

```sh
docker compose exec backup pg_restore --clean --if-exists --no-owner --single-transaction --exit-on-error -d missions $F
```

`--single-transaction` : en cas d'erreur, rien n'est modifié.

### 6. Redémarrer et vérifier

```sh
docker compose start api worker scheduler web
docker compose run --rm migrate          # si la sauvegarde date d'avant une migration
```

Puis : se connecter à l'admin, ouvrir une fiche partenaire, une réservation récente, la liste des reversements.
Comparer les derniers paiements avec le tableau de bord FedaPay : un paiement reçu par FedaPay mais absent
de la base doit être traité à la main (confirmer la réservation ou rembourser).

## Restaurer depuis la copie hors serveur

Utile si le serveur est perdu. Sur n'importe quelle machine avec Docker :

```sh
# 1. Télécharger (mêmes variables BACKUP_S3_* que sur le serveur)
docker run --rm -v "$PWD:/data" \
  -e RCLONE_CONFIG_OFFSITE_TYPE=s3 -e RCLONE_CONFIG_OFFSITE_PROVIDER=Other \
  -e RCLONE_CONFIG_OFFSITE_ENDPOINT=https://… -e RCLONE_CONFIG_OFFSITE_REGION=… \
  -e RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=… -e RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY=… \
  rclone/rclone ls offsite:MON-BUCKET/tripmateasy/
docker run --rm -v "$PWD:/data" -e … rclone/rclone copy offsite:MON-BUCKET/tripmateasy/missions-….dump.enc /data/

# 2. Déchiffrer (demande la phrase de passe BACKUP_ENCRYPTION_PASSPHRASE)
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in missions-….dump.enc -out missions.dump
```

Puis copier `missions.dump` dans le volume (`docker compose cp missions.dump backup:/backups/`) et
suivre les étapes 2 à 6 ci-dessus.

## Configurer la copie hors serveur (stockage compatible S3)

Tout fournisseur compatible S3 convient : Backblaze B2, Scaleway, OVHcloud, Cloudflare R2, Wasabi, AWS S3…

1. **Créer un bucket privé**, par exemple `tripmateasy-sauvegardes`, si possible dans une autre région
   ou chez un autre hébergeur que le serveur.
2. **Activer le versioning** ou le verrouillage d'objets (object lock), et une **règle de cycle de vie**
   qui supprime les fichiers après 30 jours. Le script n'efface jamais rien hors du serveur : c'est le
   bucket qui gère la durée de conservation.
3. **Créer une clé d'accès limitée à ce bucket**, avec le droit d'écrire et de lire mais **sans le droit
   de supprimer** si le fournisseur le permet. Si le serveur était piraté, les copies resteraient intactes.
4. **Choisir une phrase de passe de chiffrement** longue (5 mots ou plus) et la ranger dans le
   gestionnaire de mots de passe de l'équipe, **hors du serveur**. Sans elle, les copies sont illisibles :
   la perdre, c'est perdre les copies.
5. **Ajouter les variables** dans le `.env` de production (géré par EFLEX), puis redéployer :

   ```sh
   BACKUP_S3_BUCKET=tripmateasy-sauvegardes
   BACKUP_S3_ENDPOINT=https://s3.fr-par.scw.cloud   # adresse S3 du fournisseur (vide pour AWS)
   BACKUP_S3_REGION=fr-par
   BACKUP_S3_PROVIDER=Other                          # ou AWS, Scaleway, Wasabi, Cloudflare…
   BACKUP_S3_ACCESS_KEY=…
   BACKUP_S3_SECRET_KEY=…
   BACKUP_ENCRYPTION_PASSPHRASE=…
   # Facultatif : BACKUP_S3_PREFIX=tripmateasy  BACKUP_RETENTION_DAYS=7  BACKUP_HOUR_UTC=2
   ```

6. **Vérifier** :

   ```sh
   docker compose exec backup backup.sh once test-copie
   docker compose logs --tail=20 backup     # « copie hors serveur OK : offsite:… »
   ```

   puis faire une fois l'exercice de la section « Restaurer depuis la copie hors serveur ».

Sans `BACKUP_ENCRYPTION_PASSPHRASE`, l'envoi est refusé : la base contient des numéros de téléphone
et l'historique des paiements, qui ne doivent pas sortir du serveur en clair.

## À faire régulièrement

- Chaque semaine : `docker compose ps backup` → `healthy`.
- Chaque mois : restaurer une sauvegarde dans `missions_test` (étape 4) pour s'assurer qu'elle est utilisable.
