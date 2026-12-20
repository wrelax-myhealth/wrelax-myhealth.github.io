# MyHealth 1.0.0

Application personnelle, statique et hors ligne. Aucun compte, aucune dépendance externe, aucune transmission de données de santé.

## Test local (Notepad++ / Windows)
- Décompresser les fichiers dans le dossier myhealth.
- Ouvrir les fichiers source dans Notepad++ (UTF-8).
- Pour tester la PWA, utiliser un serveur HTTP local (et non un double-clic sur index.html). Si Python est installé : ouvrir PowerShell dans le dossier myhealth, exécuter `py -m http.server 8000`, puis ouvrir http://localhost:8000/.
- Les données saisies sur localhost restent propres à cette adresse. Exporter un JSON avant de passer à GitHub Pages et le restaurer ensuite sur la nouvelle adresse.

## Publication GitHub Pages
1. Créer un dépôt GitHub nommé myhealth.
2. Déposer tous les fichiers du dossier à la racine du dépôt. Ne jamais y déposer de sauvegardes JSON ou CSV de données personnelles.
3. Settings > Pages > Deploy from a branch, branche main, /(root), Save.
4. Ouvrir l'adresse HTTPS fournie par GitHub Pages. Installer via le menu du navigateur si disponible.
5. Vérifier la sauvegarde locale, la restauration JSON et le mode hors ligne après le premier chargement.

## Fonctionnement
- Les cases et valeurs sont sauvegardées en IndexedDB sur l'appareil. Le nombre de verres et le nombre de portions restent distincts de zéro tant qu'ils ne sont pas saisis.
- Le poids est affiché dès qu'il est saisi. Pour une note définitive, renseigner les deux quantités puis clôturer la journée. Une modification remet la note au statut provisoire.
- Une note est calculée à partir des points définis (sur 10), avec normalisation si des activités ne sont pas prévues ou si la journée est adaptée au repos. Les marques de respect des repas autorisent des alternatives équilibrées.
- Le programme de vélo démarre à 15 min, progresse toutes les deux semaines vers 40 min, avec 5 jours prévus par semaine par défaut. Le niveau est indicatif : prolonger dans les paramètres si nécessaire et adapter les journées en cas de douleur ou de fatigue. Aucune progression forcée.
- Le graphique agrège les moyennes de poids et de note par jour, semaine (lundi à dimanche) ou mois calendaire. Données absentes exclues. Le tableau affiche les valeurs.
- Les horaires et portions sont à adapter. Le suivi n'est ni une prescription ni un diagnostic ; la note n'est pas une mesure de santé.
- Une sauvegarde JSON restaure les données et les paramètres (remplacement complet après confirmation). Le CSV est destiné à la consultation.
- Une mise à jour de code ne supprime pas IndexedDB. Changer d'origine, de profil, d'appareil ou effacer les données du site peut faire perdre l'historique : exporter régulièrement.

## Fichiers
- index.html, style.css : interface
- app.js : interactions, navigation, sauvegardes et historique
- db.js : IndexedDB
- menus.js : 15 petits-déjeuners, 30 déjeuners, 30 dîners
- programme.js : dates, barème, planning
- charts.js : graphe Canvas autonome (pas de bibliothèque externe)
- manifest.json, sw.js, icon-192.png, icon-512.png : PWA

Pour une future mise à jour des ressources hors ligne, augmenter le nom CACHE dans sw.js avant publication. Fermer toutes les fenêtres de l'application puis la rouvrir pour activer une nouvelle version du service worker.
