# Mission&Séjour : plateforme missions Atacora

Hôtels, restaurants et maquis pour les agents de l'État en mission dans l'Atacora : réservation, commande de repas, paiement Mobile Money (MTN MoMo, Moov Money), reçus pour les remboursements et réservations de groupe pour les ministères.
Sources : `Cahier des charges – Plateforme missions Atacora.pdf` (CDC) et `Maquette plateforme missions Atacora.html`.

## Architecture

```
tripmateasy/
├── backend/            API REST Laravel 13 (PHP 8.4), Sanctum, PostgreSQL
├── frontend/           PWA Next.js 16 (React 19, Tailwind 4) : agent, structure, partenaire, admin
└── docker-compose.yml  postgres, redis, api, worker, scheduler, web, backup
```

Une seule API sert toutes les interfaces et centralise le paiement, la commission et les notifications (CDC 7).

```
 PWA agent   Espace structure   Partenaire   Back-office      (frontend/)
      └────────────┴────────────────┴────────────┘
                         │  /api/v1  (jeton Sanctum)
                  ┌──────┴───────┐
                  │  API Laravel │──► file « payouts » ──► reversement 90 %
                  └──────┬───────┘
        ┌────────────────┼──────────────────┐
   PostgreSQL     FedaPay (webhook)    WhatsApp / SMS
```

### Backend (`backend/app`)

| Dossier | Rôle |
|---|---|
| `Enums/` | Rôles, statuts (réservation, commande, paiement, reversement…), types de partenaire |
| `Models/` | `Partner` (hôtel/restaurant/maquis), `RoomType`, `RoomAvailability`, `MenuItem`, `Booking`, `Order`, `GroupBooking` + membres, `Payment`, `Payout`, `Document`, `Review`, `WebhookEvent`, `Setting` |
| `Services/Payments/` | `PaymentGateway` (interface) + `FedaPayGateway` / `FakeGateway`, `PaymentService`, `CommissionCalculator`, `WebhookProcessor` |
| `Services/Booking/` | `AvailabilityService` (stock et prix jour par jour), `GroupAllocationService` (répartition d'une mission dans les hôtels) |
| `Services/Notifications/` | WhatsApp d'abord, SMS en secours, chaque envoi journalisé |
| `Services/Documents/` | Reçus, devis, factures PDF (dompdf) |
| `Jobs/ProcessPayout` | Reversement idempotent, nouvelles tentatives puis alerte admin |
| `Http/Controllers/Api/` | `Agent/`, `Structure/`, `Partner/`, `Admin/`, `CatalogController`, `AuthController`, `WebhookController` |

Routes : `backend/routes/api.php` (préfixe `/api/v1`, rôles contrôlés par le middleware `role:`).

### Flux de paiement (CDC 5)

1. `POST /api/v1/payments` : transaction créée chez l'agrégateur, demande de confirmation envoyée au téléphone.
2. L'agrégateur appelle `POST /api/v1/webhooks/payments`. La signature est vérifiée et l'évènement journalisé (`webhook_events`, unique par identifiant).
3. Le paiement est verrouillé, l'objet passe à « payé » et une ligne `payouts` est créée par partenaire, avec 10 % de commission et 90 % de part nette. La clé d'idempotence est unique.
4. `ProcessPayout` verse les 90 % sur le Mobile Money du partenaire. En cas d'échec : nouvelles tentatives (1 min, 5 min, 15 min, 1 h), puis statut `failed` et alerte admin.
5. Le reçu PDF est généré et les confirmations partent vers l'agent et le partenaire.

Les frais de l'agrégateur réduisent la marge de la plateforme, jamais la part du partenaire. Le taux est modifiable dans le back-office (`settings.commission_rate`) et peut être fixé par partenaire (ex. 0 % pour les premiers partenaires).

### Notifications aux partenaires (WhatsApp, SMS en secours)

Chaque réservation, commande ou mission de groupe **payée** part sur le WhatsApp de l'établissement, sans passer par l'application :

1. Le message (modèle Meta approuvé) porte un bouton « Confirmer » ou « En préparation ». Le partenaire peut aussi répondre **OK**.
2. Meta renvoie le clic ou la réponse sur `POST /api/v1/webhooks/whatsapp`, signé avec `WHATSAPP_APP_SECRET`. L'expéditeur doit être le numéro enregistré de l'établissement.
3. Le message contient aussi un **lien signé** valable 7 jours (`/p/reservation/{id}`, `/p/commande/{id}`, `/p/mission/{id}/{partenaire}`) vers une page de 2 Ko sans JavaScript, ouverte sans connexion. L'action se fait par un bouton (POST) : l'aperçu automatique du lien par WhatsApp ne confirme rien.
4. Si WhatsApp échoue, le même message part par SMS avec le lien. Les envois passent par la file (`DeliverMessage`, nouvelles tentatives) et sont journalisés dans `notification_logs`.
5. Une mission de groupe envoie **un seul message par hôtel** pour toutes ses chambres.

Les mêmes actions passent par `PartnerActionService`, qu'elles viennent du tableau de bord, du bouton WhatsApp, du « OK » ou du lien. Les modèles à faire approuver par Meta sont listés dans [docs/RESTE-A-FAIRE.md](docs/RESTE-A-FAIRE.md#annexe--modèles-whatsapp-à-faire-approuver-par-meta).

### Réseau faible (CDC 6)

- **Service worker** (`frontend/public/sw.js`, actif en production) :
  - code, polices et icônes servis depuis le téléphone ;
  - pages : réseau limité à 4 s, sinon copie locale, sinon page « Pas de réseau » ;
  - catalogue : copie locale immédiate, mise à jour en arrière-plan ;
  - réservations, reçus, données partenaire : réseau limité à 6 s, sinon dernière copie ;
  - paiements et commandes ne sont jamais mis en cache.
- Un bandeau indique « hors ligne » ou « données enregistrées le … ».
- Appels API : délai de 20 s par tentative, lectures rejouées 2 fois. Un paiement ou une commande n'est jamais envoyé deux fois.
- L'attente de confirmation d'un paiement continue malgré les coupures, pendant 15 min ; la confirmation arrive aussi par SMS.
- Mesuré sur le build de production en « 3G lente » simulée (400 kbit/s, 400 ms) : premier affichage en 1,8 s, 251 Ko transférés à la première visite, 0,2 s aux visites suivantes.

### Frontend (`frontend/src`)

| Route | Écran de la maquette |
|---|---|
| `/` | 1. Accueil |
| `/hotels`, `/hotels/[slug]` | 2. Hôtel et réservation |
| `/restaurants`, `/restaurants/[slug]` | 3. Restaurant et commande |
| `/paiement?type=…&id=…` | 4. Paiement Mobile Money |
| `/structure/missions/nouvelle` | 5. Réservation de groupe |
| `/reservations`, `/recus`, `/aide`, `/connexion` | Navigation basse et connexion OTP (pas de maquette, même charte) |
| `/partenaire/*` | Espace partenaire : tableau de bord, réservations à confirmer, commandes, chambres et calendrier, menu, paiements reçus, fiche (sans maquette, même charte) |
| `/admin/*` | Back-office : vue d'ensemble et encaissements par jour, partenaires (inscription, validation, suspension), transactions, reversements (relance des échecs), avis, taux de commission |

Les couleurs et les polices de la maquette (Sora, Inter) sont définies comme jetons Tailwind dans `src/app/globals.css`.
Côté PWA, `manifest.ts` rend l'application installable et `public/sw.js` permet de consulter hors ligne les réservations et les reçus. `useOffline` affiche un bandeau quand le réseau tombe.

## Démarrer en local (XAMPP, sans Docker)

```bash
# API : SQLite en local, agrégateur simulé, notifications écrites dans storage/logs
cd backend
composer install
php artisan migrate:fresh --seed
php artisan serve                 # http://localhost:8000
php artisan queue:work --queue=webhooks,payouts,default   # autre terminal : paiements, reversements, reçus

# PWA
cd frontend
cp .env.example .env.local
npm install
npm run dev                       # http://localhost:3000
```

Comptes de démo (connexion par OTP : le code s'affiche dans `backend/storage/logs/laravel.log`) :

| Téléphone | Rôle |
|---|---|
| +22990000001 | Agent |
| +22990000002 | Gestionnaire de structure (Ministère démo) |
| +22990000003 | Partenaire (Hôtel démo Pendjari, Maquis démo) |
| +22990000000 | Administrateur |

En local, `migrate:fresh --seed` ajoute aussi 30 jours d'activité fictive (`DemoActivitySeeder`) : paiements, un reversement en échec, une réservation à confirmer, des avis, un établissement en attente.

Pour simuler la confirmation d'un paiement avec `PAYMENT_GATEWAY=fake`, envoyez à `/api/v1/webhooks/payments` un JSON `{"id":"evt_…","transaction_id":"<provider_transaction_id>","status":"approved"}` signé par HMAC-SHA256 avec `APP_KEY`, dans l'en-tête `X-Fake-Signature`. Voir `tests/Feature/PaymentFlowTest.php`.

## Docker (production sur VPS)

```bash
cp backend/.env.example backend/.env    # renseigner FedaPay, WhatsApp, SMS
docker compose up -d --build            # sauvegarde, puis migrations (service « migrate »)
docker compose exec api php artisan key:generate
# Données réelles, à la main et jamais au déploiement (simulation d'abord) :
docker compose exec api php artisan tripmateasy:import-data --dry-run
docker compose exec api php artisan tripmateasy:import-data
```

Chaque déploiement sauvegarde la base **avant** les migrations, puis une fois par jour (volume `pgbackups`, 7 jours, copie chiffrée hors serveur en option). Restauration et configuration : [docs/restauration.md](docs/restauration.md). `migrate --seed` (données de démo) est refusé hors local.

## Tests

```bash
cd backend && php artisan test              # parcours paiement, idempotence, rôles, OTP (SQLite)
```

Avant chaque mise en production, relancer aussi la suite sur **PostgreSQL**, comme en production :
SQLite ignore les verrous de ligne et accepte des requêtes que PostgreSQL refuse. Les tests de
course sur la dernière chambre (`--group=postgres`) ne tournent que là.

```bash
docker run -d --name tme-pg-test -p 55432:5432 -e POSTGRES_PASSWORD=test postgres:17-alpine
cd backend && DB_CONNECTION=pgsql DB_HOST=127.0.0.1 DB_PORT=55432 DB_DATABASE=postgres \
  DB_USERNAME=postgres DB_PASSWORD=test php -d extension=pdo_pgsql vendor/bin/phpunit
docker rm -f tme-pg-test
cd frontend && npx tsc --noEmit && npx eslint src && npm run build
```

## Reste à faire

Bloquants avant ouverture (FedaPay, WhatsApp Business, SMS, hébergement, annulations, comptes des ministères, photos, cadre légal) et travaux restants : voir **[docs/RESTE-A-FAIRE.md](docs/RESTE-A-FAIRE.md)**.
