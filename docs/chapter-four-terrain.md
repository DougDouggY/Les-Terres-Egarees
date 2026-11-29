# Chapitre IV — Deux terrains à valider

Le visuel du chapitre II est accepté par le joueur le 29 novembre 2026. Cette livraison ne change pas cette carte, ni son équilibrage. Le chapitre III conserve le château validé, son plan et sa direction artistique. L’herbe et les chemins extérieurs sont harmonisés avec le terrain de défense et le camp validé. Son accès reste « Explorer le château validé » dans l'atelier des prochaines cartes.

## Défense du château

- Carte de 42 × 48 cases à l'échelle rapprochée.
- Les dix-huit dernières rangées du château existant sont reprises en haut, sans déplacement horizontal ni nouvelle interprétation de la façade. Le château est entièrement exploré et rendu sans couche de toit avec `renderCastleExperiment` ; les cellules et collisions de la bande sont copiées du plan d'origine.
- Trente rangées supplémentaires devant le château : chemins reliés à son entrée, arbres individuels, buissons sur fond transparent, quatre fragments de murets, cours d'eau et pont.
- Portes ouvertes et plafonds visibles ; l’ancre d’aperçu est à l’intérieur du château. Aucun bâtiment extérieur ajouté. Les nouveaux arbres ne sont pas des secteurs forestiers régionaux.
- Aperçu nocturne activé à l'ouverture ; le bouton « Nuit » permet de comparer au jour. Aucun déclenchement temporel ni apparition de Sans-Repos n'est programmé ici.

## Ravitaillement

- Carte régionale de 48 × 38 cases, distincte de l'échelle rapprochée du camp et de la défense.
- Forêts en massifs, reliefs montagneux, rivière, franchissements et chemins secondaires. Les matériaux sont repris des ressources validées. Les forêts reprennent l’atlas et les canopées du prologue. Elles sont praticables : coût de déplacement 2, défense +2, sans opacité supplémentaire. Les illustrations de montagne sont dessinées intégralement ; leur taille est adaptée près des routes pour ne pas les recouvrir.
- Sept villages répartis sur le terrain. Chacun occupe exactement 3 × 3 cases, avec une entrée au-dessous du centre ; ce sont des repères à visiter et non des intérieurs accessibles. Un sprite original unique représente le village complet : maisons, cour et enceinte de bois avec porte au sud. Cette même illustration est répétée pour les sept villages ; les anciennes maisons séparées ne sont plus composées dans le rendu actuel.
- La charrette n’est plus placée sur la carte actuelle. Son illustration transparente reste disponible séparément via « Charrette PNG », pour préparer sa future traction. La version précédente conserve sa position ancienne uniquement pour comparaison.

## Périmètre et suite

Les cartes restent dans « Cartes suivantes · essais ». Elles n'activent aucune carte de campagne, n'écrivent pas de sauvegarde et ne contiennent aucune unité ni aucun événement. Les chapitres V et VI restent inchangés.

L'idée du dépôt des ressources dans la charrette est conservée pour l'étape de gameplay suivante : aucune modification d'inventaire, de capacité ou de transfert d'objet n'est faite dans cette livraison. Les groupes de bandits ou soldats, leur sortie des villages, les distances de déclenchement, les objectifs et l'équilibrage restent à définir.

Le plan narratif actuel situe « La trahison » au chapitre VI. Cette livraison ne déplace pas cette révélation et n'attribue pas d'identité ni de faction définitive aux futurs groupes du ravitaillement.

## Fichiers

- `src/data/chapter-four-terrain.ts` : géométrie et métadonnées des deux terrains.
- `src/rendering/chapter-four-terrain.ts` : composition des ressources existantes et couche de charrette.
- `src/data/future-terrain-maps.ts` : branchement des deux terrains du chapitre IV à la place des anciennes ébauches.
- `src/ui/future-terrain.ts` : aperçu, export, distinction des échelles et sélection nocturne.
- `tests/chapter2-integration.test.ts`, `tests/future-terrain.spec.ts` : raccord exact, villages joignables, indépendance de la campagne et affichage ordinateur/mobile.

## Vérifications effectuées

- 270 tests de la suite Node active réussis, dont la comparaison cellule par cellule des dix-huit rangées du château et le calcul d'un chemin vers chacune des sept entrées de village.
- Six tests navigateur réussis sur les terrains IV/V/VI : ordinateur et téléphone, zoom/grille, comparaison jour/nuit, exports de couches et conservation de la sauvegarde témoin. Le rendu du chapitre IV a ensuite été revérifié après le dernier ajustement des textures.
- Six tests de l'accueil compilé réussis : ordinateur/téléphone, chargements lents, erreurs de module et actualisation sans perte de sauvegarde.
- Compilation TypeScript/Vite et contrôle du prototype réussis.

Ces vérifications portent sur les décors et leurs outils de prévisualisation ; aucune bataille du chapitre IV ni aucun équilibrage n'est annoncé comme testé.

## Révision après retour visuel

- Raccord élargi de 10 à 18 rangées de château, entièrement explorées : aucun toit, plafonds et façades conservés. Le château d’origine conserve la découverte progressive et les toits sur les plafonds encore cachés, notamment les exemples 280/291 et le plafond 627.
- Même texture d’herbe, même échelle de matière et même masque de chemins dans les deux rendus du château et dans ses abords. Le rendu du chapitre II n’est pas modifié.
- Arbres extérieurs redistribués en bosquets irréguliers avec des intervalles ; aucune rangée ou colonne de trois arbres contigus.
- Ravitaillement : silhouettes complètes, villages palissadés sur les mêmes 3×3 cases et mêmes entrées accessibles. Aucun ennemi ou événement ajouté.
- Le bouton « Version précédente » conserve exactement le premier rendu du ravitaillement, dans `src/rendering/chapter-four-previous.ts`. L’export précédent est nommé distinctement pour éviter de remplacer le PNG actuel.

Fichiers complémentaires : `src/rendering/local-outdoor-ground.ts` (matériaux extérieurs partagés), `src/rendering/regional-landmarks.ts` (silhouettes et enceintes), les rendus et règles de toiture du château, et leurs tests.

Vérification de cette révision : **270 tests Node et 12 tests navigateur réussis**. Le contrôle navigateur du château d’origine comprend l’ouverture de la porte principale, la révélation complète puis la réinitialisation des portes et toitures. Les deux versions du ravitaillement sont vérifiées sur ordinateur et téléphone, avec une sauvegarde témoin conservée. Le raccord de 18 rangées, les plafonds explorés, les toits initiaux 280/291/627 et l’absence de rangées d’arbres contigus sont couverts par les tests de données. Les vues d’ensemble du château et du ravitaillement ont été inspectées visuellement. Compilation TypeScript/Vite et contrôle du prototype réussis.

## Village régional, forêt du prologue et rivière

- `public/assets/chapter-4/supply-village.png` : nouveau sprite unique de village palissadé, carré, en vrai RGBA transparent ; les mêmes proportions sont conservées lors de sa pose sur les neuf cases. Ressource créée en prenant les ruines du prologue comme référence graphique et d’échelle.
- `src/rendering/prologue-draft-woods.ts` reprend le dessin de canopées approuvé avec un tableau de cellules explicite. Le prologue et ses fichiers protégés ne sont pas modifiés. Une comparaison navigateur vérifie que le dessin est identique pour un même plateau et le même atlas.
- Forêts régionales : cases praticables, coût 2, défense +2, atlas du prologue. Les valeurs de terrain sont disponibles dans l’aperçu.
- Défense : les cases 916, 875 et 833 sont en herbe. Le cours d’eau tourne vers l’est sur les rangées 22–23 (index zéro) et sort par le bord droit. Le cours aval et son franchissement sont conservés.
- Suppression de l’arbre de la case 978, et filtrage général des arbres/buissons superposés à un muret ou à l’eau. Le muret reste en place.
- Plus de position provisoire de charrette dans l’aperçu actuel. Son PNG reste récupérable séparément. La traction n’est pas implémentée dans cette livraison.

Idées conservées pour la suite : une unité adjacente pourrait prendre/poser une charrette non ciblable, avec attaque indisponible pendant la traction ; les coûts et règles d’activation restent à définir. La défense par vagues de Sans-Repos jusqu’au lever du jour est également notée, sans nombre de tours ni vagues fixé ici.

Le remplacement de la pierre du château n’est pas effectué. Il est réalisable en isolant ou recréant les fenêtres, bannières et torches sur fond transparent, puis en les posant sur une pierre plus réaliste. Certains décors étant actuellement intégrés aux tuiles, un remplacement brut de texture ne suffit pas.

Vérifications de cette livraison : **271 tests Node et 12 contrôles navigateur réussis**. Les forêts de l’aperçu et celles du prologue sont comparées pixel pour pixel sur un même plateau. Les tests couvrent les valeurs de terrain forestier, les trois cases remises en herbe, l’absence d’arbres sur les murets ou dans l’eau, la connexion de la rivière au bord droit, la disponibilité du nouveau PNG de village carré avec canal alpha et l’absence de position fixe de la charrette. Le PNG a également été inspecté : RGBA, transparence réelle de 0 à 255. Les vues des deux cartes ont été contrôlées visuellement. Compilation TypeScript/Vite et contrôle du prototype réussis.

## Pierre du château, villages et préparatifs (29 novembre)

- Le rendu du château validé partage désormais les matériaux des murets du chapitre II : façade sur trois quarts de case, dessus sur un quart ; les pans verticaux gardent un dessus complet. Une façade haute de deux cases n’a qu’un seul couronnement, en haut. Les fenêtres, bannières et torches viennent d’un atlas RGBA séparé. Le toit utilise une ardoise vieillie et moussue. Les coordonnées, collisions, portes et mécanismes de découverte sont conservés. La défense reprend ce même rendu, sans toit.
- La porte des sept villages est la case centrale de leur rangée inférieure : elle est praticable, les huit autres cases sont bloquées. Un aperçu d’incendie est disponible pour le village du nord-est ; il ne déclenche aucun événement de campagne.
- Deux types forestiers reprennent le dessin du prologue : forêt claire (coût 2, défense +2, non opaque) et forêt dense (coût 3, défense +3, opaque), toutes deux praticables.
- `chapterFourScenarioDraft` prépare deux villages royalistes opposés (1 et 6), un village incendié au round 3 (5) et quatre villages de ressources (2, 3, 4, 7). Les arrivées hostiles proposées sont au sud-est et dans la forêt du haut, sous les montagnes. Le départ est au sud-ouest. Les positions exactes des unités, quantités de ressources et équilibrage restent à tester ; ces événements ne sont pas encore exécutés par le moteur.
- Défense : départ envisagé dans le château, ennemis uniquement à l’extérieur, survie jusqu’au jour ; durée et composition des vagues non fixées.

Corrections de campagne associées : un bandage initial par équipe dans les nouvelles parties ; action Fouiller sur le convoi détruit et l’épave de Drakkar pour obtenir un bandage unique par site, événement conservé en sauvegarde ; porteur de torche du chapitre II autorisé à attaquer sur son trajet ; interface agrandie sur ordinateur et portraits de fiche alignés en bas ; brume de l’introduction chevalier renforcée. Les sauvegardes antérieures conservent leurs réserves.

Validation de cette révision : **275 tests Node réussis**, **15 contrôles navigateur distincts réussis** (terrains et couches V–VI, cartes IV sur ordinateur/téléphone avec aperçu brûlé, deux introductions complètes, fiche sans défilement, accueil et actualisation des versions). Compilation TypeScript/Vite et contrôle des ressources du prototype réussis. Les sources protégées du prologue sont inchangées ; l’accès aux épaves est appliqué lors de l’activation de la carte. Les tests moteur couvrent le bandage unique, le verrou de fouille après sauvegarde, l’avance et l’attaque du porteur de torche et les deux densités forestières. La recherche sur épave n’a pas été jouée manuellement dans une partie complète en coopération.
