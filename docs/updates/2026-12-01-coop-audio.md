# Coopération, bande sonore et premier chapitre — 1 décembre 2026

## Changements

- Quatre musiques Pixabay : accueil, exploration, dialogue/attente et combat. Bruitages enregistrés pour armes, boucliers, projectiles, magie et pas. Suppression du générateur de bips ; sons servis localement et volumes indépendants dans Options. Volumes des enregistrements harmonisés avant mixage, fichiers audio versionnés par publication pour éviter un ancien cache. Provenance, licence et empreintes : `docs/audio/`.
- Nouvelle affiche de tempête rouge sur l’accueil et les écrans d’attente.
- Après le checkpoint commun des quatre illustrations, les joueurs lisent maintenant simultanément leurs dialogues personnels. Le combat ne démarre qu’après les deux fins de lecture.
- Les dialogues communs se lisent localement, sans barrière à chaque réplique. La fin de chaque scène reste commune. Les effets de scénario sont appliqués par l’hôte une seule fois ; un acquittement ne reconstruit pas l’écran de lecture de l’autre joueur.
- Votes : deux réponses, pions loup et ours nommés, choix du partenaire visible, accord et double confirmation conservés.
- Portraits d’initiative : canevas 256×256, filtrage adapté ; dimensions de la barre conservées.
- Snapshots redondants : un état identique ne réinitialise plus le déplacement provisoire d’un invité. Les déplacements engagés par une découverte, une rencontre ou une action restent irréversibles.
- Combat partagé : largeur et hauteur bornées au même cadre que le combat local.
- Ruines : trajets scénarisés autorisés à traverser temporairement les unités et le bâtiment, avec arrivée sur une case libre. Les cinq gardes peuvent sortir même lorsque l’entrée est occupée ; leur première activation permet une attaque normale.
- Maëlys apparaît depuis les ruines, suit un trajet vers une case libre et porte une couleur neutre pendant le prologue. La faction chevalière lui est attribuée au chapitre suivant.
- Confrontation « Vagabonds » : Maëlys et le capitaine sont face à face, les héros quittent les portraits de cet échange. Le duel scénarisé affiche des chiffres de présentation sans changer son résultat.
- « Aucun village à cet endroit » remplace la formulation concernant le bâtiment. Les répliques d’arrivée n’appellent pas les héros « chef ».
- Chapitre 1 : soldats niveaux 2–3, deux vétérans niveau 4 et capitaine niveau 5. Géraud reste niveau 1, profil recrutable. Une nouvelle partie reçoit une graine aléatoire créée par l’hôte et sauvegardée. Maëlys rejoint au niveau 3, avec variation individuelle et deux niveaux simulés, déterministes pour la partie et conservés dans les sauvegardes.
- Le rendu régional de montagnes utilisé au ravitaillement sert aussi au premier terrain forestier ; même ressource de référence que le prologue.
- Accueil → Tests et aperçus → Essai des sorts : feu, foudre, feu de zone, soins, invocation, ours et amélioration. État de test isolé, règles réelles, effets existants et vitesse réglable, sans chorégraphie de duel.

## Principaux fichiers

`src/audio.ts`, `public/audio/`, `src/main.ts`, `src/network/story-reading.ts`, `src/network/cooperative-session.ts`, `src/game/prologue*.ts`, `src/game/forest-chapter.ts`, `src/game/save.ts`, `src/game/team-colors.ts`, `src/ui/chapter-dialogue.ts`, `src/ui/dialogue-presentation.ts`, `src/ui/initiative-strip.ts`, `src/ui/combat-v2.ts`, `src/ui/spell-preview.ts`, `src/style.css`, `src/terrain.ts`, nouvelle affiche dans `src/assets/ui/`.

## Vérifications

- `npm test` : 366 tests réussis (76 graphiques et 290 systèmes), comprenant les sources audio, les gardes avec porte bloquée et 10 000 simulations de croissance par classe.
- `npm run test:coop` : les neuf parcours initiaux réussis (relais, deux navigateurs, création, lectures simultanées/indépendantes, combat et suspension d’un onglet). Après protection supplémentaire des snapshots, alternance et combat revérifiés ; nouveau parcours d’annulation de deux déplacements invité réussi. Le premier essai de ce nouveau test déclenchait une rencontre dans sa fixture : fixture corrigée pour isoler un mouvement ordinaire.
- `npm run test:cloudflare` : trois parcours réussis contre le Worker complet compilé localement (site/ressources/API, partie et sauvegarde à deux, création complète avec factions inversées).
- Contrôle navigateur supplémentaire : les sept capacités de l’essai des sorts, leurs résultats réels, les réglages audio et le décodage des seize fichiers Ogg réussis.
- Contrôle navigateur du vote et des portraits : deux choix et noms visibles, validation bloquée en désaccord, Maëlys et capitaine face à face et seuls à l’écran.
- `npm run build`, `npm run coop:check`, `git diff --check` : réussis. L’avertissement de taille du bundle Vite préexistant reste présent. Le contrôle strict `check:public` refuse encore les outils de test déjà exposés dans cette édition ; le site de validation est publié avec le mode prototype et son contrôle `check:prototype`, comme dans le workflow existant.
- Aucun test de cette version sur deux PC distants ni écoute comparative humaine des sons n’est revendiqué. Les parcours réseau utilisent le véritable Worker local avec des navigateurs séparés.

## Limites

La bande sonore constitue une première sélection à écouter en partie. Le décodage et le branchement sont vérifiés techniquement ; l’équilibre musical et la préférence sonore restent à apprécier à l’écoute. Les probabilités de croissance existantes ne sont pas modifiées. L’équilibrage des ennemis suit les niveaux demandés et demande encore une partie complète pour juger la difficulté.

La progression de lecture à l’intérieur d’une scène est locale et temporaire ; la sauvegarde partagée reste au checkpoint de scénario tant que les deux lecteurs n’ont pas terminé. Recharger pendant une lecture peut donc faire relire cette scène.
