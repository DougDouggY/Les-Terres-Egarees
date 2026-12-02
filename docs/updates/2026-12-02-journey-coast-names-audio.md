# Côte, horaires, lieux occupés et propositions audio RPG

## Carte, uniquement dans l’aperçu

La zone découverte initiale suit le débarquement : eau, plage et chemin vers les pions dans la forêt. Les pions ne sont pas déplacés et la carte entière n’est pas dévoilée. La remise à zéro rétablit aussi la côte visible.

Horaires : départ nocturne (22 h dans l’horloge de présentation), arrivée au château de jour au chapitre 3 (midi), ravitaillement jusqu’à la nuit, arrivée du chapitre 6 au crépuscule. La progression visuelle ne génère pas de vagues de Sans-Repos dans les véritables batailles ; leur arrivée si les combats s’éternisent reste à programmer et équilibrer dans ces chapitres.

Bouton discret « Noms des lieux », également en vue plein écran. Les pions et l’étendard restent visibles quand les noms sont masqués. Le château devient « Château de l’Alliance » après l’installation du chapitre 3, puis redevient « Château abandonné » au départ après le chapitre 6. Noms propres provisoires : Fort de Rochegarde et Port de Brumeval. Après le chapitre 7, le fort devient « Forteresse de l’Alliance », avec un étendard de garnison qui reste après le départ des pions. Sa couleur utilise le système existant des alliés et évite les couleurs des joueurs. La remise à zéro efface l’occupation de test.

Fichiers : src/data/world-journey.ts ; src/ui/world-journey-preview.ts et .css ; tests/world-journey.test.ts et .spec.ts. Aucune modification des cartes tactiques ou des scripts narratifs.

## Audio

Nouvelle musique de voyage : To Adventure. Accueil et piste complète de combat conservés. Trois propositions musicales RPG et trois alternatives d’impacts/départ de flèche ajoutées dans Essai des sons. Ancienne ambiance de voyage conservée pour comparaison. Nouveau clic de menu discret. Voir docs/audio/README.md et pixabay-sources.json pour les licences, sources et limites de vérification artistique.

Fichiers : src/audio.ts, src/audio-mix.ts, src/main.ts, src/ui/audio-preview.ts, public/audio, manifeste et tests audio. La lecture reste locale et le volume des pas approuvés ne change pas.

## Vérification

76 tests visuels et 302 tests systèmes réussis. Quatre parcours navigateur de carte réussis : côtes révélées, horaires, noms et occupations, couleur de garnison, persistance, masquage, plein écran, zoom, brume, sauvegarde inchangée et deux issues du chapitre 6. Captures inspectées pour le débarquement nocturne et le drapeau sans les noms. Build et contrôle prototype réussis. Quatre tests navigateur audio réussis, dont décodage des 25 enregistrements et contrôle des volumes/contextes. Récapitulatif des scènes et propositions non intégrées : docs/story/recap-chapters-0-6.md.
