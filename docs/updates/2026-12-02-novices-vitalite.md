# Écuyer, jeune Viking et cadre de vitalité

## Modifications

- Deux nouvelles planches masculines de 24 poses : écuyer à l’épée légère en acier et jeune Viking à la hache simple, chacun avec une main libre.
- Repos, pas rapides, attaque et retour en garde, esquive, dégâts et chute utilisent la même identité sur la carte et en combat. Les profils remplacent uniquement ces deux variantes.
- Découpage mesuré sur chaque silhouette complète et ancrage au bassin/sol, pour conserver les bottes et les armes malgré les marges irrégulières des planches générées.
- Nouveau cadre de PV illustré : fer sombre, entrelacs bronze et pierre rouge. Le remplissage et les valeurs restent calculés par le jeu, avec une teinte adaptée aux blessures.
- Les sources antérieures partagées avec d’autres personnages sont conservées. Aucune statistique, règle, classe ou narration n’est modifiée.

## Vérifications

- Tests Node : 399 réussis (79 ressources/visuels et 320 systèmes).
- Deux scénarios Chromium réussis : résolution effective des nouveaux atlas, lecture des pas et attaques des deux personnages, présence du cadre, puis synchronisation des PV et du remplissage après dégâts.
- Cinq scénarios de régression Chromium réussis : sélection solo, balance de vote, récupération de butin, essai des novices et transition sur la carte du monde.
- TypeScript, compilation du prototype et contrôle des accès aux outils de test réussis.
- Captures inspectées des nouveaux personnages et du cadre en situation dans l’essai de combat.

Le contrôle des rectangles ne prouve pas la perfection artistique de chaque interpolation. Les nouvelles animations restent une proposition à valider visuellement dans **Éditeur → B → Tests et aperçus → Écuyer et jeune Viking · animations**.
