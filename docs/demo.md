# Présenter Tripizi

La démo tourne **en local**, avec des données fictives à Ouidah. Le site en ligne (https://tripmateasy.eflex.app) n'a encore ni chambre ni plat : y montrer le site, pas une réservation.

## Lancer

Double-cliquer sur `demo.cmd`, à la racine du projet. Quatre fenêtres s'ouvrent, puis le navigateur sur http://localhost:3000.

- Garder la fenêtre **Tripizi Messages** visible : elle affiche les codes de connexion et les messages WhatsApp.
- Aucun vrai SMS, WhatsApp ni paiement ne part. Un paiement se valide seul après quelques secondes.
- Pour arrêter : fermer les quatre fenêtres Tripizi.

Après une modification du site : `npm run build` dans `frontend`, puis relancer.

## Comptes

| Numéro | Rôle | Adresse |
|---|---|---|
| +229 01 90 00 00 01 | Client | `/connexion` |
| +229 01 90 00 00 03 | Partenaire | `/partenaire` |
| +229 01 90 00 00 00 | Administrateur | `/admin` |
| +229 01 90 00 00 02 | Ministère | `/structure` |

Pour montrer plusieurs rôles à la fois, ouvrir une fenêtre de navigation privée.

## Parcours conseillé

1. **Manger** : accueil → « Autour de moi » → un vendeur → un plat → payer. Hors de Ouidah, choisir **Ouidah** dans « Choisir une ville » : la recherche se limite à 3 km.
2. **Vendeur** : ouvrir le lien de la commande affiché dans « Tripizi Messages » → « En préparation » → « Prête ». Le suivi du client change en direct.
3. **Dormir** : un hôtel de Ouidah → dates → payer → le reçu PDF dans « Reçus ».
4. **Admin** : bloc « À traiter », reversements 90 / 10, tableau de bord du festival.
