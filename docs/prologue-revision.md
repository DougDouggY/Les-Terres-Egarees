# Prologue et interfaces — révision du 29 novembre 2026

## Parcours

- Nouvelles parties : Vikings et Chevaliers démarrent à proximité de leur épave respective. Les anciennes sauvegardes conservent leurs positions.
- Les deux compagnons vikings répondent séparément ; le héros n’est plus appelé « chef » dans ces répliques. Les Chevaliers cherchent leurs disparus, constatent le convoi détruit et cherchent un abri.
- La rencontre exige une ligne de vue réelle et une portée de vision suffisante entre deux unités vivantes des factions opposées. La proximité des ruines ne suffit plus. Elle peut survenir ailleurs.
- Les interlocuteurs sont les unités qui se voient, pas obligatoirement les héros. Leurs identifiants, les trajets et la résolution du sauvetage sont conservés dans la sauvegarde.
- L’avertissement précède l’arrivée du portrait du Sans-Repos. Le clic déclenche ensuite le sauvetage : sortie de la ruine, trajet case par case, approche du sauveteur, impact lumineux et secousse. Le sauveteur garde sa nouvelle case. Les autres alliés restent en place.
- Cinq sentinelles de niveau 2–3 sortent successivement des ruines, puis participent au combat. Elles se placent dans le rayon de cinq cases qui bloque la préparation de l’entrée : la défense ne peut pas être ignorée immédiatement. L’ordre déjà joué dans l’initiative est conservé, et la fusion ne les ajoute pas deux fois.
- Toutes les unités alliées non invoquées peuvent préparer l’entrée de leur équipe depuis la porte ou les trois cases de devant. Il faut toujours sécuriser les abords. Déplacer un autre membre de l’équipe n’annule plus cette préparation.
- Un déplacement qui découvre un ennemi est engagé ; le clic droit ne peut pas restaurer l’ancienne position. Les déplacements interrompus par un obstacle ou ennemi caché restent également engagés.

## Présentation

Création plus ample sur ordinateur, liste des compagnons agrandie avec arme en main et armes de réserve réellement prévues par leur classe. Aucun portrait n’est révélé avant validation. Inventaire : icônes agrandies. Statistiques : quatre jauges verticales de liquide au-dessus des libellés ; précision, mouvement, vue et parade alignés dessous, séparés par un trait fin. Les taux de remplissage conservent la même échelle.

Prévision : noms/équipements abaissés dans le papier, interlignes resserrés, multiplicateur de dégâts agrandi en exposant à droite du chiffre. Pause après le déplacement automatique avant l’attaque. Les gains de niveau restent affichés sous la forme valeur précédente + gain jusqu’au clic Continuer ; les statistiques réelles sont déjà mises à jour.

Le prologue utilise désormais les silhouettes de montagne validées pour le ravitaillement. Seul le dessin change : coordonnées, collisions et terrains sont conservés. La référence d’intégrité de `src/terrain.ts` a été actualisée pour cette modification graphique explicitement demandée ; `src/game/map.ts`, `src/landscape.ts` et les images originales restent inchangés.

## Précision et classes

L’audit reproductible `scripts/audit-prologue-combat.ts` exécute 10 000 combats pour chacun des taux 80, 84, 90, 94 et 95 %. Résultats dans `docs/audits/prologue-combat.json`. À 95 % affichés : 95,05 % de touches observées ; à 84 % : 83,57 %. Les frappes utilisent bien la prévision ; une parade éventuelle constitue un jet séparé après une touche.

Pour deux jets indépendants, rater au moins une attaque à 95 % arrive dans 9,75 % des cas ; manquer les deux à 84 % dans 2,56 % des cas. Un critique peut remplacer la seconde frappe selon les règles déjà présentes ; cet audit ne les modifie pas.

La Lame nordique et l’Épéiste ont le même profil nominal : 18 PV, 5 FOR, 3 DEF, 11 AGI, sans bouclier. Le Pillard possède 21 PV, 6 FOR, 6 DEF, 8 AGI avant pénalité de hache/bouclier, avec parade. Le profil rapide est nettement avantagé contre les premiers adversaires lents et fragiles ; cela ne démontre pas à lui seul une supériorité contre tous les équipements et terrains. Aucun rééquilibrage global n’est appliqué sans essai de campagne. Les sentinelles plus proches et de niveau 2–3 constituent l’ajustement local demandé pour la fin du prologue.

## Sauvegardes et vérifications

Les anciennes sauvegardes en cours de rencontre reçoivent leurs trajets une seule fois sans déplacer leurs unités. Les tests couvrent la double validation coopérative du sauvetage, la conservation des positions des autres personnages, la reprise de sauvegarde et l’unicité des sentinelles. Le test navigateur observe l’avertissement avant le portrait ennemi, la marche, le flash/secousse, le maintien de la case finale, les sorties successives puis le retour à la carte.

Les images d’introduction et les symboles/noms définitifs des factions restent pour plus tard. Les pistes sonores et les limites de vérification sont consignées dans `docs/sound-candidates.md` ; aucun pack sonore tiers n’est intégré dans cette livraison.

## Bilan de vérification

**282 tests moteur et 15 contrôles navigateur réussis**, compilation TypeScript/prototype et contrôle des ressources sous le préfixe GitHub Pages réussis. L’audit de précision compte séparément 50 000 combats simulés. Le contrôle supplémentaire de brume effectue un déplacement réel vers un ennemi caché, un clic droit puis une sauvegarde et vérifie que la case atteinte et le verrou de déplacement sont conservés. Les essais de coopération portent sur la double validation et les états sauvegardés ; une partie complète avec deux connexions humaines n’a pas été jouée.

Fichiers principaux : `src/game/prologue-meeting.ts`, `src/game/prologue.ts`, `src/game/prologue-enemies.ts`, `src/game/campaign.ts`, `src/game/movement.ts`, `src/game/save.ts`, `src/data/prologue.ts`, `src/ui/chapter-dialogue.ts`, `src/ui/dialogue-presentation.ts`, `src/ui/level-gains.ts`, `src/ui/introduction-scene.ts`, `src/ui/character-sheet.ts`, `src/terrain.ts`, `src/main.ts`, `src/style.css`. Tests dédiés : `tests/prologue-revision.spec.ts` et ajouts aux suites moteur du prologue ; le rapport JSON d’audit et son script sont conservés dans le dépôt.
