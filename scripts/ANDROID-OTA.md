# BudgetKazPei — mises à jour Android
La PWA et l'application Android restent deux canaux indépendants. Le code Android,
les dépendances, l'icône du lanceur, Google Play Billing et les nouvelles permissions
passent toujours par un AAB. Seuls les correctifs web compatibles et approuvés
peuvent être distribués par cette procédure. Ne jamais fusionner automatiquement main.

## Premier AAB (1.0.25 / 27)
Depuis le terminal CMD du dépôt Windows :
```bat
git pull --ff-only origin android/release-20261211
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\build-android-aab.ps1" -VersionCode 27 -VersionName "1.0.25" -Keystore "%USERPROFILE%\budgetkazpei-upload-2026.jks" -Alias "budgetkazpei" -InitializeOtaKey
```
Le script crée ou réutilise la clé de signature web dans
`%USERPROFILE%\.budgetkazpei-ota\private.pem`. Elle est différente de la clé
Google Play : sauvegarder ce dossier privé hors dépôt, ne jamais le partager ni
le téléverser. Le dossier contient également les références de builds natifs
et les séquences de publications. Garder la même clé lors des futurs builds.

Tester le nouvel AAB sur une piste interne : icône normale et thématique,
connexion, liste, scan, droits gratuits/Premium et Billing. Vérifier ensuite une
mise à jour web sans incidence métier : ouverture, téléchargement, passage en
arrière-plan, retour, données intactes, fonctionnement hors réseau. Tester aussi
un retour natif à un bundle fonctionnel en environnement de test, avant la
diffusion publique. Une erreur au démarrage avant l'accusé natif doit entraîner
le retour au bundle précédent ou intégré.

## Publier une modification web approuvée
Intégrer uniquement les modifications Android validées et committées sur la
branche Android. Le script compare le commit avec le dernier AAB et refuse les
modifications hors source/assets web, notamment Gradle et les dépendances.
Les modifications du backend Supabase/catalogue sont déployées séparément.
```bat
git pull --ff-only origin android/release-20261211
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\publish-android-ota.ps1" -VersionCode 27 -VersionName "1.0.25"
```
Depuis Cloudflare Pages, projet **budgetkazpei-android-updates** (production),
téléverser uniquement le dossier `%USERPROFILE%\.budgetkazpei-ota\pages-upload`.
Jamais son dossier parent. Ce projet Direct Upload est séparé du site public.
Si Wrangler est déjà installé et authentifié pour l'espace Cloudflare correct,
ajouter `-Deploy` à la commande pour déployer directement le dossier.
Les téléchargements sont signés, hébergés sur HTTPS et validés nativement.
Aucune clé privée ni donnée personnelle n'est incluse ; pas d'API Capgo distante.
Attention : le plafond Pages par fichier est de 25 MiB. Le script refuse tout
bundle trop volumineux. Conserver les dossiers des versions natives encore utilisées.
Ne pas effacer l'ancien contenu du dossier pages-upload entre deux publications.

## Après la mise en service
L'application vérifie au lancement puis au retour au premier plan (au maximum
toutes les 15 minutes). Elle prépare le prochain bundle et l'active lors d'un
passage en arrière-plan / redémarrage, sans rechargement forcé pendant une course.
Si le réseau, la signature ou le téléchargement échoue, le bundle en place reste
utilisé. Pas de publication automatique sur chaque commit : les tests et
l'approbation de la version Android restent obligatoires.
