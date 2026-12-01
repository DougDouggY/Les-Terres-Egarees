# Aperçu de la carte de voyage — deuxième version

## Illustration et interface

Nouvelle illustration originale dans le style cartographique approuvé, sans bord de parchemin dessiné. Camp en bâtiments, refuge dans une montagne boisée, villages éloignés du camp, route commerciale, port abandonné et forêt sur la route du pont. Les coordonnées sont adaptées aux repères réellement dessinés. Le départ est dans la forêt, en retrait de la côte.

Les panneaux de bois portent des noms de lieux génériques. Les numéros restent uniquement dans la navigation de test. Vue plein écran dans l’application, avec retour aux commandes, zoom et déplacement conservés. Le paysage garde ses proportions.

## Parcours

- Rencontre sur le chemin forestier, puis passage par la grotte avant le camp.
- Ravitaillement : un pion quitte le château, l’autre y reste. Retour au château avant le départ commun vers la grande route.
- Retour commun après le convoi, avant la séparation du chapitre 6.
- Chapitre 6 : boutons pour simuler lequel des combats finit d’abord. Le pion concerné rejoint l’autre ; un second bouton termine le combat restant. Les deux reviennent au château avant le départ vers la forteresse. Le parcours complet enchaîne automatiquement ces phases.
- Ports, navigation, halte nocturne entre le port abandonné et le pont, puis citadelle. Le choix de poursuivre ou de s’arrêter pour le combat modifie l’indication de cette halte dans l’aperçu ; il ne déclenche pas de combat réel.

Cycle de lumière continu pendant les déplacements : journée, crépuscule, nuit et aube. La sortie de ravitaillement mène vers la nuit, le retour vers le matin. L’horloge est suspendue avec le voyage ; éclairages manuels disponibles pour comparer. Les durées sont des réglages de présentation provisoires, pas un calendrier définitif du scénario.

## Périmètre et vérification

Uniquement Accueil → Tests et aperçus → Test carte du monde. Aucun branchement aux sauvegardes ni aux véritables résultats des combats coopératifs. Attribution loup mobile / ours défenseur toujours provisoire. Les cartes tactiques, dialogues, règles de combat et réglages audio précédents ne sont pas modifiés.

Fichiers principaux : src/data/world-journey.ts, src/ui/world-journey-preview.ts et .css, src/assets/ui/world-journey-map.webp. Tests : tests/world-journey.test.ts et tests/world-journey.spec.ts.

Vérifié : 76 tests visuels, 300 tests systèmes, 3 parcours navigateur ; compilation TypeScript et build prototype ; contrôle prototype. Les tests couvrent les deux ordres de victoire, l’attente entre les deux fins de combat, les retours, la grotte, la halte nocturne, la lumière, le plein écran, le zoom, la brume, la pause et la sauvegarde inchangée. Captures inspectées pour les panneaux et la vue nocturne plein écran. L’aperçu n’a pas été branché ni testé dans une véritable campagne à deux appareils.
