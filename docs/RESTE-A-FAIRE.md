# Mission&Séjour : ce qui reste à faire

État au 10 décembre 2026. Le code couvre le parcours du CDC : catalogue, réservation, commande, paiement simulé, répartition 10 / 90, reversement, reçus, missions de groupe, espace partenaire, back-office, notifications WhatsApp/SMS et mode hors ligne. 21 tests automatiques passent.

Ce qui manque se répartit en trois groupes : les **bloquants** (rien ne peut ouvrir au public sans eux), le **travail technique restant** avant le pilote, et les **améliorations** prévues pendant le pilote.

---

## 1. Bloquants

Ils ne se règlent pas dans le code seul : il faut des comptes, des décisions ou du terrain.

| # | Bloquant | Qui | Ce qui est prêt dans le code |
|---|---|---|---|
| B1 | **Compte FedaPay** : compte marchand vérifié, **transferts sortants (payouts) activés par API**, clés sandbox puis live, frais réels par transaction et par transfert | Porteur du projet + FedaPay | `FedaPayGateway` écrit mais **jamais testé** contre FedaPay. Avec les clés sandbox, à valider : création de transaction, paiement sans redirection, format de signature du webhook, payouts. |
| B2 | **WhatsApp Business** : compte Meta Business vérifié, numéro dédié, **11 modèles de messages approuvés** (liste en annexe), `WHATSAPP_APP_SECRET` et `WHATSAPP_VERIFY_TOKEN`, URL du webhook en HTTPS | Porteur du projet + Meta | Envoi par modèles avec boutons, webhook signé (bouton « Confirmer », réponse « OK »), repli sur SMS : écrits et testés en simulation, **jamais contre Meta** |
| B3 | **Passerelle SMS** au Bénin : choix du fournisseur, enregistrement du nom d'expéditeur (`MissionSej`) | Porteur du projet | `HttpSmsChannel` générique, à adapter à l'API du fournisseur retenu. Les SMS portent les codes de connexion : **sans SMS, personne ne peut se connecter**. |
| B4 | **Mise en ligne** : VPS, nom de domaine, HTTPS, `APP_URL` correct (les liens signés envoyés aux partenaires en dépendent) | Technique | `docker-compose.yml` (PostgreSQL, Redis, worker, planificateur, sauvegardes) écrit mais **jamais lancé** (Docker était arrêté sur le poste). Sauvegardes à copier hors du serveur. |
| B5 | **Règles d'annulation et de remboursement** (CDC 5 : « à définir avec les partenaires ») | Porteur du projet + partenaires | Rien côté agent : pas de bouton d'annulation, pas de remboursement par API. Aujourd'hui, une réservation non confirmée déclenche une relance au partenaire puis une alerte admin, c'est tout. |
| B6 | **Paiement des ministères** : Mobile Money ou virement ? délais ? (CDC 5) | Porteur du projet + ministères pilotes | Seul le Mobile Money fonctionne. Le virement existe dans le modèle de données mais n'a aucun parcours (facture d'abord, paiement plus tard, rapprochement manuel). |
| B7 | **Comptes des structures et des gestionnaires** | Technique | **Aucun écran ni API** pour créer un ministère et habiliter ses gestionnaires : seul le compte de démo existe. Sans cela, la réservation de groupe n'est pas utilisable. |
| B8 | **Photos des établissements** | Technique + terrain | Aucun envoi de photo (partenaire ou admin) et aucune compression : les fiches s'affichent avec des emplacements vides. Prévoir une compression à moins de 100 Ko par photo, pour la 3G. |
| B9 | **Cadre légal** : déclaration à l'APDP (Code du numérique du Bénin), CGU, politique de confidentialité, consentement aux messages WhatsApp/SMS, mentions légales des reçus (raison sociale, IFU de la plateforme) | Porteur du projet + juriste/comptable | Les reçus et factures PDF sont générés. **Leur recevabilité pour le remboursement des frais de mission reste à valider avec la comptabilité des ministères.** |
| B10 | **Terrain** (phase 1 du CDC) : partenaires engagés, accord de commission signé, numéros Mobile Money vérifiés, prise en main du WhatsApp par les gérants | Équipe terrain | L'inscription accompagnée et la validation après visite existent dans le back-office. |

---

## 2. Travail technique avant le pilote

### Agents
- Annuler une réservation, une fois B5 tranché.
- Laisser un avis : l'API est prête, l'écran manque.
- Modifier son profil (nom, fonction) après la première connexion.
- Réserver plusieurs chambres en une fois : l'API le permet, l'écran se limite à une chambre.

### Structures (ministères)
- Page de détail d'une mission : affectation, documents, paiement.
- Modifier la liste des agents après validation.
- Export des dépenses par mission (CSV ou PDF) pour la comptabilité publique.

### Partenaires
- Procédure de changement du numéro de versement (vérification d'identité).
- Prévenir le partenaire en cas d'annulation, après B5.
- Horaires différents selon le jour (aujourd'hui, un seul créneau tous les jours).

### Back-office
- Gestion des structures et des gestionnaires (voir B7).
- Ouverture d'une nouvelle commune (Natitingou, Boukoumbé…) depuis l'interface.
- Export comptable des commissions, et factures de commission adressées aux partenaires.
- Journal des actions des administrateurs.

### Sécurité
- Le jeton de connexion est gardé dans le stockage du navigateur : le passer en cookie `httpOnly` avant l'ouverture au public.
- Ajouter des en-têtes de sécurité (CSP, HSTS) sur le serveur.
- Les comptes administrateurs se connectent par simple code SMS : ajouter un second facteur.
- Revue de sécurité complète avant la mise en production.

### Qualité et exploitation
- Tests de bout en bout de l'interface (Playwright) et intégration continue.
- Suivi des erreurs (Sentry ou équivalent) et alerte quand la file des reversements se bloque.
- Vérifier la compression gzip/brotli de l'API en production (activée par défaut dans FrankenPHP).

---

## 3. Pendant le pilote (Tanguiéta)

- Tester sur de vrais téléphones Android d'entrée de gamme, en 2G/3G locale. Les mesures actuelles ont été faites en simulation : 251 Ko et 1,8 s avant le premier affichage en « 3G lente », 0,2 s aux visites suivantes.
- Mode « économie de données » : ne pas charger les photos si le téléphone le demande.
- Mesurer le délai de confirmation des partenaires et ajuster la relance (20 min) et l'alerte (60 min) dans `config/platform.php`.
- Suivre les frais réels de l'agrégateur face à la marge de 10 %, puis décider de la gratuité pour les premiers partenaires (taux par partenaire déjà prévu).

---

## Annexe : modèles WhatsApp à faire approuver par Meta

Catégorie « Utility », langue « fr ». Les noms sont configurables dans `config/services.php` (`WA_TPL_*`). Les variables `{{n}}` suivent l'ordre des paramètres envoyés par `NotificationService`.

| Modèle | Destinataire | Texte proposé | Bouton |
|---|---|---|---|
| `nouvelle_reservation` | Hôtel | Nouvelle réservation {{1}} : {{2}}, {{3}}, du {{4}} au {{5}}. Déjà payée : {{6}}. Touchez « Confirmer » ou répondez OK. | Réponse rapide « Confirmer » |
| `nouvelle_mission_groupe` | Hôtel | Mission de groupe {{1}} ({{2}}) : {{3}}, du {{4}} au {{5}}. Déjà payée : {{6}}. Touchez « Confirmer » ou répondez OK. | « Confirmer » |
| `nouvelle_commande` | Restaurant / maquis | Nouvelle commande {{1}}, {{2}} : {{3}}. Déjà payée : {{4}}. Touchez « En préparation » ou répondez OK. | « En préparation » |
| `rappel_confirmation` | Hôtel | Rappel : la réservation {{1}} ({{2}}, arrivée le {{3}}) attend votre confirmation. | « Confirmer » |
| `versement_partenaire` | Partenaire | Mission&Séjour vous a versé {{1}} (commission {{2}} retenue). | — |
| `reservation_payee` | Agent | Réservation {{1}} payée : {{2}}, {{3}}, du {{4}} au {{5}}. L'hôtel va la confirmer. | — |
| `reservation_confirmee` | Agent | {{1}} a confirmé votre réservation {{2}} (arrivée le {{3}}). Contact : {{4}}. | — |
| `suivi_commande` | Agent | Commande {{1}} ({{2}}) : {{3}}. | — |
| `affectation_mission` | Agent d'une mission | Mission « {{1}} » : vous logez à {{2}} ({{3}}) du {{4}} au {{5}}. Contact : {{6}}. | — |
| `recu_paiement` | Payeur | Paiement {{1}} de {{2}} reçu. Votre reçu pour le remboursement de mission est disponible dans l'application. | — |
| `alerte_admin` | Équipe | [ALERTE] {{1}} | — |

Les réponses libres (« ✓ Réservation confirmée… ») n'ont pas besoin de modèle : elles partent dans les 24 h qui suivent le message du partenaire.
