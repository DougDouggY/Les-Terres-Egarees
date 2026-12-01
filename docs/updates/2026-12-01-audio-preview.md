# Essai des sons et extrait d’accueil

- Accueil → Tests et aperçus → **Essai des sons** : toutes les musiques et tous les bruitages avec lecture, pause, arrêt, déplacement dans la piste et boucle. Une seule lecture à la fois ; l’ambiance habituelle est suspendue pendant l’essai et reprend à la sortie.
- L’accueil utilisait une seule composition de 3 min 10 environ. Il joue désormais son début calme, jusqu’à 1 min 10, selon le repère fourni. Fondu entre 1 min 06,5 et 1 min 10. La piste complète reste accessible dans les essais pour comparaison ; elle ne se lance pas dans le menu habituel.
- La même affiche de tempête rouge reste le fond des attentes coopératives. Le titre central « En attente de votre partenaire… » est maintenant aussi explicite pendant la préparation des groupes.
- Invocation : le squelette émerge progressivement du sol, masqué sous la ligne du terrain avec fissure et poussière ; aucun effet de soin autour de lui. Présentation partagée entre l’aperçu et l’animation tactique locale, sans changement de statistiques, de durée de vie ni d’initiative de la créature.
- Les libellés de l’aperçu rappellent les factions : boule de feu du Royaume, foudre des Vikings, feu de zone de l’Archimage. Aucun sort ni règle de classe n’a été ajouté ou modifié.

Fichiers principaux : `src/ui/audio-preview.ts`, `src/audio.ts`, `src/ui/summoning-effect.ts`, `src/ui/spell-preview.ts`, `src/main.ts`, `src/style.css`, piste d’accueil et référence complète dans `public/audio/`, provenance dans `docs/audio/pixabay-sources.json`.

Vérifications : 366 tests de logique/ressources réussis ; contrôles navigateur des 17 enregistrements (dont la référence complète), de l’exclusivité du lecteur, de la reprise du fond sonore, de l’invocation dans l’aperçu et sur la carte. La créature apparaît une seule fois et conserve ses 10 PV. Vérification coopérative de l’affiche et du message d’attente, puis démarrage commun. Compilation et contrôle de l’édition de test avant publication. Le parcours de stress des deux pions a demandé une seconde exécution : un dépôt du pion invité n’avait pas été retenu lors du premier essai, avant les écrans modifiés ; le second parcours complet est passé. Aucun changement de protocole réseau dans cette mise à jour.

L’extrait suit le repère temporel demandé et a été vérifié en durée et en lecture navigateur. Il reste à l’apprécier à l’écoute en situation réelle. La nouvelle émergence n’ajoute pas de nouvel événement réseau : elle conserve le fonctionnement existant des animations de capacités tactiques.
