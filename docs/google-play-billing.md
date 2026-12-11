# Google Play Billing de BudgetKazPéi

## Catalogue de JG Digital

| Paramètre | Valeur |
| --- | --- |
| Application | `com.budgetkazpei.app` |
| Abonnement | `budgetkazpei-premium` |
| Forfait mensuel | `monthly` · renouvellement automatique · 4,99 € |
| Forfait annuel | `annual` · renouvellement automatique · 49,90 € |

Une fois le profil marchand JG Digital validé, créer cet abonnement avec les deux forfaits. Vérifier les prix et la disponibilité pour les comptes Google Play à La Réunion avant d’activer les forfaits. Le parcours Android affiche les tarifs localisés renvoyés par Google Play.

## Supabase et Google Cloud

1. Appliquer la migration `20261211055507_budgetkazpei_play_billing.sql` dans l’environnement de validation. Déployer `budgetkazpei-play-billing` et la mise à jour de `assistant-aisupabase`.
2. Activer l’API Google Play Android Developer et autoriser un compte de service sur BudgetKazPéi pour la vérification et l’acquittement des abonnements. Enregistrer ses identifiants dans le secret serveur `PLAY_PUBLISHER_SERVICE_ACCOUNT`.
3. Relier Play Console à un sujet Pub/Sub pour les RTDN. Régler la livraison push authentifiée vers la fonction `budgetkazpei-play-billing`. Renseigner `PLAY_PUBSUB_AUDIENCE` avec l’audience exacte du jeton et `PLAY_PUBSUB_PUSH_EMAIL` avec l’adresse du compte de service push. Envoyer la notification de test Play Console, puis vérifier un événement réel de test.
4. Appeler la fonction toutes les cinq minutes avec `{"action":"reconcile"}` et `Authorization: Bearer <PLAY_RECONCILE_SECRET>`. Mettre la valeur dans les secrets du planificateur et de la fonction. Chaque passage traite jusqu’à 50 achats dont la dernière vérification date d’une heure ou plus. Les RTDN traitent les changements au fil de l’eau.
5. Pour les e-mails BudgetKazPéi, renseigner `PLAY_BILLING_EMAIL_FROM` avec un expéditeur vérifié dans Resend et `RESEND_API_KEY` côté serveur. Les rappels concernent les renouvellements attendus dans les trois jours. Un échec est signalé durant la période de grâce ou la suspension. Les envois sont dédupliqués par achat, échéance et type de notification.
6. Renseigner `PLAY_ACCEPT_TEST_PURCHASES=true` uniquement dans l’environnement de validation. Inscrire les comptes de test de licence autorisés dans Play Console.

L’accès Premium est calculé à partir de l’état attesté par Google et de l’échéance. Une résiliation laisse le temps déjà payé. Une suspension, une révocation ou une expiration retire le droit Play. Un droit Stripe actif demeure utilisable. Google Play et l’API de préparation bloquent les nouveaux achats Android lorsqu’un abonnement actif ou récupérable est détecté. Les liens Stripe déjà copiés restent utilisables hors du parcours contrôlé par l’application.

## AAB et recette

Compiler le web avec la configuration publique de l’environnement retenu, puis synchroniser Capacitor et lancer la compilation Android.

```sh
npm ci
npm run build
npx cap sync android
cd android
./gradlew bundleRelease -PbkpVersionCode=<code_supérieur_à_Play_Console> -PbkpVersionName=<version>
```

Signer le bundle avec la clé d’import Play autorisée, vérifier sa signature et l’importer sur une piste interne. L’installation depuis Google Play et les achats avec licence de test permettent de vérifier les cas suivants.

| Cas | Résultat attendu |
| --- | --- |
| Achat mensuel et annuel | Tarif Google correct, ticket Play acquitté, Premium actif sur Android et web |
| Achat en attente ou achat annulé | Accès accordé après confirmation uniquement, nouvel essai possible après annulation |
| Restauration après réinstallation | Accès rétabli avec les mêmes comptes Google et BudgetKazPéi, achat refusé pour un autre compte BudgetKazPéi |
| Abonnement Stripe ou Play existant | Ouverture de la gestion ou blocage du nouvel achat selon le parcours |
| Renouvellement puis résiliation | Échéance avancée au renouvellement, accès maintenu jusqu’à l’échéance après résiliation |
| Paiement refusé puis corrigé | Notification, maintien pendant la grâce, suspension ensuite si le paiement reste en échec, accès rétabli à la reprise |
| Remboursement avec révocation | Retrait du droit Play, maintien de tout droit Stripe valable |
| Rappel et répétition des RTDN | Un envoi par échéance et type, absence de double attribution si le même événement est rejoué |
| Web et PWA | Paiement et gestion Stripe, accès au scanner et au Conseiller selon le droit actif |

Le passage en production suit la validation de la piste interne et des scénarios de paiement.
