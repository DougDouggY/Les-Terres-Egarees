# Chapitre IV — Deux terrains à valider

Le visuel du chapitre II est accepté par le joueur le 29 novembre 2026. Cette livraison ne change pas cette carte, ni son équilibrage. Le chapitre III conserve le château validé, son plan et son rendu. Son accès reste « Explorer le château validé » dans l'atelier des prochaines cartes.

## Défense du château

- Carte de 42 × 40 cases à l'échelle rapprochée.
- Les dix dernières rangées du château existant sont reprises en haut, sans déplacement horizontal ni nouvelle interprétation de la façade. Le rendu utilise exactement `renderCastleExperiment` et sa couche de toit ; les cellules et collisions de la bande sont copiées du plan d'origine.
- Trente rangées supplémentaires devant le château : chemins reliés à son entrée, arbres individuels, buissons sur fond transparent, quatre fragments de murets, cours d'eau et pont.
- Aucun bâtiment extérieur ajouté. Les nouveaux arbres ne sont pas des secteurs forestiers régionaux.
- Aperçu nocturne activé à l'ouverture ; le bouton « Nuit » permet de comparer au jour. Aucun déclenchement temporel ni apparition de Sans-Repos n'est programmé ici.

## Ravitaillement

- Carte régionale de 48 × 38 cases, distincte de l'échelle rapprochée du camp et de la défense.
- Forêts en massifs, reliefs montagneux, rivière, franchissements et chemins secondaires. Les matériaux sont repris des ressources validées ; les contours des massifs utilisent des masques continus plutôt que des cadres individuels.
- Sept villages répartis sur le terrain. Chacun occupe exactement 3 × 3 cases, avec une entrée au-dessous du centre ; ce sont des repères à visiter et non des intérieurs accessibles. Le dessin assemble des bâtiments entiers déjà validés.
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

- 270 tests de la suite Node active réussis, dont la comparaison cellule par cellule des dix rangées du château et le calcul d'un chemin vers chacune des sept entrées de village.
- Six tests navigateur réussis sur les terrains IV/V/VI : ordinateur et téléphone, zoom/grille, comparaison jour/nuit, exports de couches et conservation de la sauvegarde témoin. Le rendu du chapitre IV a ensuite été revérifié après le dernier ajustement des textures.
- Six tests de l'accueil compilé réussis : ordinateur/téléphone, chargements lents, erreurs de module et actualisation sans perte de sauvegarde.
- Compilation TypeScript/Vite et contrôle du prototype réussis.

Ces vérifications portent sur les décors et leurs outils de prévisualisation ; aucune bataille du chapitre IV ni aucun équilibrage n'est annoncé comme testé.
