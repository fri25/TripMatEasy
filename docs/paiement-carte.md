# Paiement par carte bancaire (Visa, Mastercard)

Pour les visiteurs étrangers des Vodun Days qui n'ont pas de Mobile Money béninois.

## Comment ça marche

1. Le client choisit « Carte (Visa, Mastercard) » sur l'écran de paiement. Le numéro de téléphone
   est facultatif et peut être étranger.
2. Il est redirigé vers la **page de paiement sécurisée de FedaPay** (FedaPay Checkout). Il y saisit
   sa carte, puis valide avec sa banque (3-D Secure).
3. FedaPay le renvoie sur `https://<site>/paiement/retour/<référence du paiement>`, qui attend la
   confirmation.
4. La suite est identique au Mobile Money : webhook signé, **revérification du statut et du montant
   chez FedaPay**, reçu PDF, reversement au partenaire après l'arrivée du client. Si le webhook
   tarde, la page de retour relit elle-même l'état chez FedaPay.

La carte n'est proposée que si `FEDAPAY_CARD_ENABLED=true`. Par défaut, elle est désactivée.

## À vérifier dans le compte FedaPay avant de l'activer

1. **Mode live et dossier validé** : le compte est en production (live) et le dossier marchand
   (KYC) est validé. Le paiement par carte en dépend souvent.
2. **Carte activée** : le moyen de paiement « Carte bancaire » (Visa, Mastercard) apparaît comme
   actif dans le tableau de bord. Sinon, il faut le demander au support FedaPay.
3. **Cartes étrangères** : elles sont acceptées (c'est tout l'intérêt pour les visiteurs), et la
   devise de débit est XOF ou convertie par la banque du client.
4. **Frais** : les frais d'un paiement par carte, s'ils diffèrent du Mobile Money. Ils sont déduits
   de la marge de la plateforme, comme aujourd'hui.
5. **Délai de disponibilité** : le délai avant que l'argent d'un paiement carte soit disponible
   pour les reversements aux partenaires.
6. **Remboursements** : comment rembourser un paiement carte (litige, paiement en double). Un
   remboursement sur carte ne se fait pas comme un renvoi Mobile Money.
7. **Adresse de retour** : `FEDAPAY_CALLBACK_URL` vaut l'adresse publique suivie de
   `/paiement/retour`, par exemple `https://tripmateasy.eflex.app/paiement/retour`. L'application y
   ajoute elle-même `/<référence>`.

## Tester en sandbox, puis activer

1. Dans le `.env` de **sandbox** : `FEDAPAY_ENV=sandbox`, la clé secrète sandbox,
   `FEDAPAY_CARD_ENABLED=true`.
2. Payer une réservation avec une **carte de test FedaPay** (voir leur documentation). Vérifier :
   le retour sur `/paiement/retour/…`, « Paiement confirmé », le reçu PDF et le reversement
   « programmé ».
3. Tester aussi une carte refusée : la page doit afficher « Paiement non abouti » avec « Réessayer ».
4. En production : `FEDAPAY_CARD_ENABLED=true` dans le `.env` géré par EFLEX, puis redéployer.

Pour couper la carte en urgence, il suffit de repasser `FEDAPAY_CARD_ENABLED=false` et de redéployer.
Le Mobile Money n'est pas touché.
