# MyHealth 1.3.0

Journal personnel de santé et d'activité, statique et hors ligne. Les données restent dans IndexedDB, dans le navigateur ou l'application installée. Aucun compte, aucune synchronisation distante, aucun transfert automatique des saisies.

## Mise à jour depuis 1.0.1, 1.1.0, 1.2.0 ou 1.2.1
- Conserver la même adresse Internet et le même navigateur/appareil.
- Exporter une sauvegarde JSON avant la mise à jour.
- Pour une mise à jour depuis Notepad++, sauvegarder les fichiers du dossier actuel dans une copie distincte.
- Remplacer uniquement les fichiers actualisés : app.js, programme.js, style.css, index.html, sw.js et README.md. Ne jamais publier de sauvegardes personnelles.
- Tester sur localhost puis publier les six fichiers ensemble. Le fichier sw.js utilise le nouveau nom de cache.
- Après déploiement GitHub, ouvrir l'application en ligne, attendre le chargement et fermer toutes ses fenêtres/onglets puis rouvrir. Si nécessaire, répéter l'ouverture/fermeture une fois, sans effacer les données du site.
- Ne pas désinstaller l'application, ne pas vider les données du navigateur. IndexedDB conserve le même nom et la même version.

## Nouveautés de la version 1.3.0
- Détail en direct des points de sommeil, alimentation et sport. Les maximums correspondent au barème de la journée et aux exercices prévus ; les jours de repos sont ramenés sur 10 comme auparavant.
- Statut des trois sections (À faire, En cours, Terminé ou Clôturé). Les exercices non prévus ne bloquent pas le statut et restent cochables en gris, sans points. Les statuts ne sont pas une condition de clôture.
- Progression : moyennes du poids et du sommeil sur les 7 derniers jours calendaires (uniquement les valeurs renseignées), total des séances de vélo cochées, jours sans vin parmi les journées clôturées, dernier tour de taille et écart depuis la première mesure.
- Historique : pourcentage provisoire suivi d’un astérisque, toujours exclu des moyennes et du graphe de notes.
- Paramètres en cinq sections repliables indépendantes.
- Barème, format JSON 4, colonnes CSV et base IndexedDB inchangés par rapport à 1.2.1.

## Fonctionnalités conservées
- Durée de sommeil en heures et minutes, mémorisée en minutes ; objectif configurable (7 h par défaut).
- 19 critères : durée du sommeil, abdominaux, ceinture abdominale, poids, repas, compléments, médicaments, levers de chaise, pointes et mollets, gainage, pompes, haltères, élastiques, vélo, vin et chocolat. Les six exercices de renforcement sont rangés sur deux colonnes.
- Affichage mobile compact et sections indépendamment repliables. Menus remplaçables par le bouton ↻. Compteurs modifiables directement ou avec +, − et 0.
- Barème versionné : les journées existantes utilisent leur barème d'origine ; les nouvelles journées utilisent le barème 1.2.1 (sommeil 2 pts, alimentation 4 pts, sport 4 pts les jours complets). Pointes et mollets : 0,25 pt ; vélo : 1,25 pt. Ceinture abdominale (routine de stimulation électrique de 20 min) : 0,25 pt ; gainage : 0,25 pt. La ceinture est prévue chaque matin et exclue de la notation en cas de repos adapté, comme les autres activités sportives. Une journée non clôturée du jour peut être convertie explicitement au nouveau barème.
- Le score du sommeil est proportionnel à la durée, plafonné à 2 pts à l'objectif de la journée. Le sommeil doit être renseigné avant de clôturer une nouvelle journée.
- Pour les anciennes journées, les nouveaux champs peuvent être renseignés sans modifier leur barème. Les notes déjà clôturées ne sont pas recalculées par la mise à jour.
- Vin et chocolat restent initialisés à zéro. Les points correspondants sont donc inclus dans la note provisoire.
- Repos prévu ou adapté sans pénalité ; les jours de renforcement concernent chaise, pointes et mollets, pompes, haltères et élastiques. Les exercices doivent rester adaptés à la récupération et à la mobilité.
- Exports JSON format 4 et CSV enrichis. La restauration accepte les sauvegardes format 1, 2, 3 et 4 ; les versions précédentes ne savent pas restaurer le nouveau format JSON.

## Test local (Notepad++ / Windows)
Depuis le dossier MyHealth, ouvrir cmd puis exécuter :
```
py -m http.server 8765 --bind 127.0.0.1
```
Ouvrir http://127.0.0.1:8765/index.html. Les données sur localhost et celles du site GitHub sont indépendantes. Effectuer les tests en local, y compris la simulation mobile dans Firefox (Ctrl+Maj+M).

## Publication GitHub Pages
Le site MyHealth utilise https://wrelax-myhealth.github.io/. Le dépôt est public, mais seules les ressources de programmation y sont déposées. Les saisies restent sur l'appareil.
- Déposer à la racine du dépôt les fichiers de programmation, jamais les sauvegardes personnelles.
- GitHub Pages : branche main, dossier /(root).
- Sur smartphone, ouvrir l'adresse HTTPS et installer via le menu du navigateur.
- Sauvegarder régulièrement en JSON et conserver le fichier de façon privée. Un changement d'appareil, de profil ou d'origine ne transfère pas les données automatiquement.

## Fichiers
- index.html, style.css : interface
- app.js : interactions, historique, exports, restauration et paramètres
- db.js : IndexedDB
- menus.js : 15 petits-déjeuners, 30 déjeuners, 30 dîners
- programme.js : dates, barèmes, planning
- charts.js : graphe Canvas autonome, poids et notes
- manifest.json, sw.js, icon-192.png, icon-512.png : PWA
- .nojekyll : publication GitHub Pages

La note reflète le suivi du programme, pas l'état de santé. Les menus sont des suggestions à adapter à ses besoins ; les médicaments restent ceux prescrits.
