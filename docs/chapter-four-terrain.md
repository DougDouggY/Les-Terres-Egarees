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
- Forêts en massifs, reliefs montagneux, rivière, franchissements et chemins secondaires. Les matériaux sont repris des ressources validées. Les arbres utilisent des silhouettes entières, raccordées à la palette régionale. Les illustrations de montagne sont dessinées intégralement ; leur taille est adaptée près des routes pour ne pas les recouvrir.
- Sept villages répartis sur le terrain. Chacun occupe exactement 3 × 3 cases, avec une entrée au-dessous du centre ; ce sont des repères à visiter et non des intérieurs accessibles. Le dessin assemble des bâtiments entiers déjà validés à l’intérieur d’une enceinte de bois, avec une entrée visible.
- Petite charrette dans une couche indépendante de 2 × 2 cases, visible avec « Décor mobile » et exportable via « Objets PNG ». Elle n'est pas incorporée au terrain. Sa position n'est qu'un repère d'aperçu, pas un déploiement définitif.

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
