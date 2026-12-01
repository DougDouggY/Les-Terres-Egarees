# Carte de voyage et mixage audio

## Périmètre

Accueil → Tests et aperçus → Test carte du monde. Aperçu isolé : aucune modification des sauvegardes, du générateur aléatoire ou des transitions de la campagne.

Carte originale sur parchemin, brume illustrée progressivement effacée, deux pions existants loup et ours. Les étapes reprennent les 14 entrées du plan narratif : prologue, chapitres 1 à 12, étape facultative 10.5. Les ports, le passage maritime et le pont ont des trajets dédiés. Deux parcours permettent les séparations aux chapitres 4 et 6, avec réunion ensuite ; leur attribution est provisoire pour le test.

Commandes : étapes, précédent/suivant, parcours complet, pause, vitesse, recommencer, zoom, déplacement et affichage de la brume. La découverte persiste au retour ; désactiver la brume ne découvre pas définitivement le terrain.

Illustrations générées : world-journey-map.webp et world-journey-fog.webp. Le site de référence fourni reste inaccessible ici (CONNECT403) : le travail se fonde sur la capture jointe.

## Audio

La piste complète Fantasy Medieval Epic Music accompagne les batailles à volume réduit, sans redémarrage entre carte tactique et duel. L’extrait calme de 70 secondes reste à l’accueil. Les gains sont centralisés dans src/audio-mix.ts ; pas inchangés, impacts et ambiances atténués. Les essais utilisent le même mixage.

La table musicale de FE8 a été consultée pour ses catégories distinctes (carte, événements, affrontements, pas, flèches et impacts), sans écoute ni import de ses enregistrements : https://github.com/FireEmblemUniverse/fireemblem8u/blob/master/sound/song_table.s. Les sons intégrés restent ceux de Pixabay, documentés dans docs/audio.

## Vérification

Tests purs : 76 tests visuels et 296 tests systèmes réussis. Parcours navigateur : deux tests réussis, comprenant sauvegarde inchangée, pause, zoom, brume, trajet complet, séparations et réunions. Quatre tests navigateur audio réussis : lecteur exclusif, invocation en aperçu et sur carte, niveaux de mixage. Vérification TypeScript réussie.
