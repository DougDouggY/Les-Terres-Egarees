# Coopération à deux — salon avant la création

## Nouveau parcours

1. L’hôte ouvre **Coopération**, indique son nom de joueur et choisit **Créer une partie à deux**. Le salon et son code sont créés immédiatement, avant les factions et les personnages.
2. Le partenaire ouvre le même jeu, indique son propre nom et le code, puis choisit **Rejoindre une partie**.
3. Les deux écrans montrent la même table : groupe de Vikings à gauche et groupe de Chevaliers à droite. La couronne et la chevalière représentent respectivement les deux joueurs ; elles sont indépendantes des factions.
4. Chacun peut maintenir et déplacer son propre pion. Les boutons « Placer mon pion ici » offrent aussi une commande sans glisser. Un joueur ne peut pas déplacer le pion de l’autre. Le cadre réagit au survol pendant le déplacement ; à la pose, le pion rebondit légèrement et un halo se dissipe. Le retour visuel est partagé et respecte la préférence de réduction des animations.
5. Les pions peuvent se retrouver du même côté, mais **Suivant** est désactivé tant que les factions ne sont pas différentes. Chacun doit ensuite appuyer sur **Suivant**.
6. Une confirmation indique le nom de la personne prenant chaque faction. Les deux joueurs doivent valider. Un retour annule les accords précédents pour les deux joueurs.
7. Chacun crée son héros et choisit ses compagnons sur son propre écran, avec le créateur et l’introduction existants. Seul son groupe est affiché et modifiable. Le choix de couleur reste personnel, sans doublon avec celle du partenaire.
8. Le premier groupe terminé attend l’autre. L’hôte construit la campagne avec les deux véritables héros, classes, sexes, visages, équipements initiaux et compagnons validés. Le prologue commence pour les deux joueurs lorsque les deux groupes sont prêts.

Les noms de joueurs sont distincts des noms des héros. Ils sont conservés dans le champ facultatif `playerNames` de la partie, sans rendre les anciennes sauvegardes incompatibles. Les portraits des compagnons ne sont pas révélés prématurément.

## Connexion

La liaison WebRTC/PeerJS a été retirée. Le transport entre PC utilise un relais WebSocket compatible Cloudflare Workers et Durable Objects, fourni dans le dépôt. Voir [Déployer le relais Cloudflare](cloudflare-coop.md).

Aucun compte Cloudflare n’était disponible pendant ce travail : le relais est compilé et testé localement, mais sa mise en ligne sur Cloudflare reste à effectuer. Le site GitHub Pages et le serveur de salons sont deux déploiements distincts. Publier le site ne publie pas automatiquement le Worker.

Sans serveur configuré, le test local utilise BroadcastChannel entre deux onglets du même navigateur et de la même origine. Avec une adresse de relais configurée, les onglets et les PC utilisent le WebSocket du serveur. L’interface indique explicitement si la connexion est locale ou passe par Cloudflare.

## Partie et sauvegardes

Chaque joueur possède sa caméra et contrôle seulement les activations de son équipe. L’hôte ordonne les révisions de la partie et exécute seul l’IA ; les propositions obsolètes sont rejetées. Les dégâts et l’expérience ne sont pas relancés ou appliqués deux fois chez le spectateur. Les répliques communes attendent les deux lecteurs et les choix du chapitre 1 conservent leurs votes et confirmations.

Les déplacements annulables restent locaux jusqu’à la validation de l’action. Les animations de combat partagées sont des présentations séparées des mises à jour de la campagne ; leurs chargements peuvent légèrement décaler l’affichage.

Les sauvegardes restent locales à chaque navigateur. Pour reprendre : indiquer son nom, choisir **Héberger une sauvegarde**, puis partager le nouveau code. Cette reprise conserve les factions et les personnages existants et ne recommence pas le salon de choix des factions. Une fermeture brutale est détectée dans un délai d’environ 30 secondes ; la migration d’hôte et la reconnexion automatique ne sont pas prises en charge.

Les trophées exigeant une identité durable de partenaire restent préparés : se rejoindre soi-même dans deux onglets ne les attribue pas.

## Ressources et mise en œuvre

- `src/network/lobby.ts` : modèle de salon, deux accords, validation des héros et compagnons, couleurs et commandes liées au siège réel de l’expéditeur.
- `src/ui/cooperative-lobby.ts` : table, images de groupes, pions couronne/chevalière, glisser-déposer et commandes alternatives.
- `src/assets/ui/cooperative-factions.png` : illustration originale de sélection, sans modification des terrains RRR/RRTT ni des sprites de jeu.
- `src/network/room.ts`, `cooperative-session.ts`, `relay-settings.ts` : connexion, choix du relais, paquets de salon puis campagne existante.
- `worker/index.ts` : relais WebSocket à deux places ; `worker/wrangler.jsonc` : configuration déployable.
- `src/ui/creator.ts`, `src/main.ts` : réutilisation de la création et des introductions, avec une seule équipe dans chaque vue coopérative.


## Vérifications

349 tests Node réussis pour le moteur et les validations du salon/relais. Huit parcours coopératifs de navigateur réussis, dont deux sessions indépendantes via le Worker local réel, les créations séparées, les couleurs personnelles, les dialogues, l’initiative et un combat partagé. Le dépôt contient aussi treize contrôles d’interface/solo réussis et six contrôles de la version compilée réussis. L’animation de pose et les déplacements simultanés ont été vérifiés dans le parcours du salon après leur ajout.

La compilation TypeScript du client et du Worker, ainsi que l’empaquetage local du Worker avec Wrangler, ont réussi. Ces vérifications locales ne constituent pas un déploiement sur un compte Cloudflare : cette dernière étape reste à effectuer avec les identifiants du compte.
