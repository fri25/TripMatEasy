# Tripizi : ce qui reste à faire

État au 23 décembre 2026.

**Calendrier** : gel du code le **31 décembre 2026**, Vodun Days à Ouidah du **2 au 9 janvier 2027**.

## Où en est le code

Tout est fusionné dans `main`. Le backend a **134 tests automatiques**, qui passent tous (2 sont ignorés hors Docker).

- **Socle du CDC Atacora** :
  - catalogue, réservation, commande, paiement Mobile Money par FedaPay, partage 10 / 90, reversements, reçus PDF ;
  - missions de groupe, espace partenaire, back-office ;
  - notifications WhatsApp avec le SMS en secours ;
  - mode hors ligne.
- **Protection de l'argent et des données** :
  - le déploiement lance seulement les migrations ;
  - import idempotent `tripmateasy:import-data` et commande de réparation, avec `--dry-run` ;
  - sauvegardes avant chaque déploiement, chaque jour, et copie chiffrée hors du serveur ([restauration.md](restauration.md)) ;
  - webhook de paiement : signature vérifiée, statut revérifié chez FedaPay, traitement par la file, aucun doublon ;
  - un paiement en retard sur une commande annulée ou expirée passe « à rembourser », avec une alerte admin.
- **Vodun Days (restauration)** :
  - recherche « autour de moi » (liste, carte, filtres) ;
  - commande à emporter avec numéro de retrait, paiement en ligne ou sur place ;
  - écran vendeur ouvert par un lien WhatsApp ;
  - frais de service et commission réglables par vendeur ;
  - inscription des vendeurs sur le terrain, avec GPS et photo ;
  - tableau de bord du festival avec le bloc « À traiter ».
- **Ajouts depuis le 10 décembre** :
  - paiement par carte via FedaPay Checkout, désactivé par défaut ([paiement-carte.md](paiement-carte.md)) ;
  - photos des établissements, compressées à l'envoi ;
  - nouvelle identité Tripizi ;
  - données de démo à Ouidah.

L'hébergement et les missions restent visibles pendant le festival, à côté de la restauration.

---

## 1. Bloquants avant le festival

Ils ne se règlent pas dans le code seul : il faut des comptes, des décisions ou du terrain. **Sans B1 à B4, rien ne peut ouvrir le 2 janvier.**

| # | Bloquant | Qui | Ce qui est prêt dans le code |
|---|---|---|---|
| B1 | **Compte FedaPay** : compte marchand vérifié (KYC), **transferts sortants (payouts) activés par API**, clés sandbox puis live, frais réels. Pour la carte, voir [paiement-carte.md](paiement-carte.md). | Porteur du projet + FedaPay | `FedaPayGateway`, webhook et revérification écrits et testés en simulation, **jamais contre FedaPay**. À valider en sandbox : transaction, paiement sans redirection, signature du webhook, payouts, Checkout carte. |
| B2 | **WhatsApp Business** : compte Meta Business vérifié, numéro dédié, **15 modèles approuvés** (liste en annexe, dont 4 propres au festival), `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, URL du webhook en HTTPS | Porteur du projet + Meta | Envoi par modèles avec boutons et liens, webhook signé, repli sur SMS : testés en simulation, **jamais contre Meta**. L'approbation Meta peut prendre plusieurs jours : **à lancer tout de suite.** |
| B3 | **Passerelle SMS** au Bénin : choix du fournisseur et nom d'expéditeur | Porteur du projet | `HttpSmsChannel` générique, à adapter à l'API du fournisseur choisi. Les codes de connexion partent par SMS : **sans SMS, personne ne peut se connecter.** |
| B4 | **Mise en ligne** : serveur, nom de domaine, HTTPS (Traefik), `APP_URL` et `FRONTEND_URL` corrects (les liens signés envoyés aux vendeurs en dépendent) | Technique | `docker-compose.yml` complet : PostgreSQL, Redis, API, worker, planificateur, sauvegardes. **Faire un premier déploiement, puis un essai de restauration**, avant le 31 décembre. |
| B5 | **Vendeurs de Ouidah** : inscription sur place, numéros Mobile Money et WhatsApp vérifiés, prise en main de l'écran vendeur | Équipe terrain | Formulaire d'inscription terrain (admin → Terrain). Les 13 établissements repérés (`backend/etablissements_ouidah.csv`) s'importent comme prospects invisibles, jusqu'à leur accord. |
| B6 | **Réglages admin du festival** : frais de service (150 FCFA par défaut), commission à 0 %, expiration des commandes non payées (10 min), délai de reversement après « Prête » | Porteur du projet | Tous modifiables dans admin → Paramètres. |
| B7 | **Cadre légal** : CGU, politique de confidentialité, consentement aux messages WhatsApp/SMS, mentions légales des reçus (raison sociale, IFU), déclaration à l'APDP | Porteur du projet + juriste/comptable | Reçus PDF générés. Aucune page CGU ni confidentialité dans l'application. |

---

## 2. À faire avant le gel du 31 décembre

- **Essai de bout en bout** sur un vrai téléphone Android d'entrée de gamme : recherche, commande, paiement (sandbox), écran vendeur, « Prête », retrait.
- **Remboursements** : aujourd'hui, une commande « à rembourser » est remboursée à la main dans FedaPay, puis marquée « remboursée » dans le bloc « À traiter ». Écrire la procédure pour l'équipe.
- **Pages CGU et confidentialité**, une fois les textes fournis (B7).
- **Sécurité minimale** : fait dans le code le 27 décembre (mode debug coupé par `docker-compose.yml`, en-têtes HTTP du site et de l'API). **Actif après le prochain déploiement**, à vérifier comme indiqué dans [mise-en-ligne-ouidah.md](mise-en-ligne-ouidah.md).

---

## Avant d'activer FedaPay en réel

Les deux risques trouvés à la relecture du 29 décembre (client débité sans commande, double versement) sont corrigés dans le code et testés contre un FedaPay simulé (`FedaPayReliabilityTest`), **jamais contre le vrai**. À valider en sandbox, dans cet ordre :

1. **Paiement** : demande reçue sur le téléphone, commande confirmée. La documentation donne deux adresses différentes pour cette demande (`POST /mtn_open`, utilisée ici, ou `POST /transactions/mtn_open`), et la sandbox a un mode à part, `momo_test`.
2. **Référence déjà utilisée** : une seconde création avec la même `merchant_reference` doit être refusée, pour une transaction comme pour un transfert.
3. **Transfert** : création, lecture par `GET /payouts/{id}` et `GET /payouts/merchant/{référence}`, puis départ par `PUT /payouts/start`. La documentation exige aussi un nom de famille (`lastname`) à la création : à vérifier.
4. **Deux départs du même transfert** : un seul versement doit partir. FedaPay ne documente pas ce cas ; notre code l'évite en relisant l'état avant chaque départ.
5. **Transfert qui échoue après son départ** : FedaPay n'annonce aucun webhook pour les transferts. Aujourd'hui, un reversement est « Versé » dès que FedaPay l'accepte ; un échec ultérieur ne se voit que dans le tableau de bord FedaPay.

Avec `WHATSAPP_DRIVER=log` et un vrai fournisseur SMS, les vendeurs ne reçoivent rien : le message est seulement écrit dans les journaux. Activer WhatsApp, ou décider de tout envoyer par SMS (payant).

---

## 3. Après le festival (pilote Atacora)

### Bloquants du CDC encore ouverts
- **Annulation des réservations de chambres et remboursements** : règles à définir avec les partenaires (CDC 5). Les commandes de repas, elles, s'annulent déjà avant « En préparation ».
- **Paiement des ministères** : Mobile Money ou virement ? Le virement existe dans le modèle de données, sans parcours.
- **Comptes des structures et des gestionnaires** : aucun écran ni API pour créer un ministère et habiliter ses gestionnaires. Sans cela, la réservation de groupe n'est pas utilisable.
- **Recevabilité des reçus** pour le remboursement des frais de mission, à valider avec la comptabilité des ministères.

### Agents
- Laisser un avis : l'API est prête et la modération existe dans l'admin, mais l'écran agent manque.
- Modifier son profil : l'API est prête (`PUT /me`), mais l'écran manque.
- Réserver plusieurs chambres en une fois : l'API le permet, mais l'écran se limite à une chambre.

### Structures (ministères)
- Page de détail d'une mission : affectation, documents, paiement.
- Modifier la liste des agents après validation.
- Export des dépenses par mission pour la comptabilité publique. Les agents peuvent déjà exporter leurs reçus en CSV.

### Partenaires
- Procédure de changement du numéro de versement, avec vérification d'identité.
- Horaires différents selon le jour : aujourd'hui, un seul créneau pour tous les jours.

### Back-office
- Gestion des structures et des gestionnaires.
- Ouverture d'une nouvelle commune (Natitingou, Boukoumbé…) depuis l'interface.
- Export comptable des commissions, et factures de commission aux partenaires.
- Journal des actions des administrateurs.

### Sécurité
- Le jeton de connexion est gardé dans `localStorage` : le passer en cookie `httpOnly`.
- Second facteur pour les comptes administrateurs, qui se connectent aujourd'hui par simple code SMS.
- Revue de sécurité complète.

### Qualité et exploitation
- Tests de bout en bout de l'interface (Playwright) et intégration continue : le frontend n'a aucun test automatique, et il n'y a pas de CI.
- Suivi des erreurs (Sentry ou équivalent), et alerte quand la file des reversements se bloque.
- Mesures sur le terrain, en 2G/3G locale. Les chiffres actuels viennent d'une simulation : 251 Ko et 1,8 s en « 3G lente ».
- Mode « économie de données » : ne pas charger les photos si le téléphone le demande.
- Ajuster la relance (20 min) et l'alerte (60 min) dans `config/platform.php`, selon les délais réels de confirmation.
- Comparer les frais réels de l'agrégateur à la marge, puis décider de la commission après la période de gratuité.

---

## Annexe : modèles WhatsApp à faire approuver par Meta

Catégorie « Utility », langue « fr ». Les noms sont configurables dans `backend/config/services.php` (`WA_TPL_*`). Les variables `{{n}}` suivent l'ordre des paramètres envoyés par `NotificationService` et `FieldSignupController`.

### Festival (commandes à emporter) : à faire approuver en priorité

Chacun porte un bouton « lien » dont l'URL est `https://<domaine>/{{1}}` : la fin du lien signé est envoyée en paramètre.

| Modèle | Destinataire | Texte proposé | Bouton |
|---|---|---|---|
| `vendeur_nouvelle_commande` | Vendeur | Nouvelle commande {{1}} : {{2}}. {{3}}. Touchez « En préparation » ou ouvrez vos commandes : | « En préparation » + lien |
| `vendeur_bienvenue` | Vendeur inscrit sur le terrain | Bienvenue sur Tripizi, {{1}} ! Les visiteurs des Vodun Days vous trouvent et commandent. Chaque commande arrive ici sur WhatsApp. Vos commandes, Ouvert / Fermé et plats épuisés : | Lien |
| `commande_prete` | Client | Votre commande {{1}} chez {{2}} est prête ! Allez la chercher et montrez ce numéro. {{3}} | Lien |
| `commande_annulee` | Vendeur | Commande {{1}} ({{2}}) annulée par le client. Ne la préparez pas. | — |

### Hébergement, missions et suivi

| Modèle | Destinataire | Texte proposé | Bouton |
|---|---|---|---|
| `nouvelle_reservation` | Hôtel | Nouvelle réservation {{1}} : {{2}}, {{3}}, du {{4}} au {{5}}. Déjà payée : {{6}}. Touchez « Confirmer » ou répondez OK. | Réponse rapide « Confirmer » |
| `nouvelle_mission_groupe` | Hôtel | Mission de groupe {{1}} ({{2}}) : {{3}}, du {{4}} au {{5}}. Déjà payée : {{6}}. Touchez « Confirmer » ou répondez OK. | « Confirmer » |
| `nouvelle_commande` | Restaurant / maquis | Nouvelle commande {{1}}, {{2}} : {{3}}. Déjà payée : {{4}}. Touchez « En préparation » ou répondez OK. | « En préparation » |
| `rappel_confirmation` | Hôtel | Rappel : la réservation {{1}} ({{2}}, arrivée le {{3}}) attend votre confirmation. | « Confirmer » |
| `versement_partenaire` | Partenaire | Tripizi vous a versé {{1}} (commission {{2}} retenue). | — |
| `reservation_payee` | Agent | Réservation {{1}} payée : {{2}}, {{3}}, du {{4}} au {{5}}. L'hôtel va la confirmer. | — |
| `reservation_confirmee` | Agent | {{1}} a confirmé votre réservation {{2}} (arrivée le {{3}}). Contact : {{4}}. | — |
| `suivi_commande` | Client | Commande {{1}} ({{2}}) : {{3}}. | — |
| `affectation_mission` | Agent d'une mission | Mission « {{1}} » : vous logez à {{2}} ({{3}}) du {{4}} au {{5}}. Contact : {{6}}. | — |
| `recu_paiement` | Payeur | Paiement {{1}} de {{2}} reçu. Votre reçu pour le remboursement de mission : | Lien |
| `alerte_admin` | Équipe | [ALERTE] {{1}} | — |

Les réponses libres (« Réservation confirmée… ») n'ont pas besoin de modèle : elles partent dans les 24 h qui suivent le message du partenaire.
