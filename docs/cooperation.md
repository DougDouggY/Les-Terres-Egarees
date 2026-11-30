# Coopération à deux — salon avant la création

## Nouveau parcours

1. L’hôte ouvre **Coopération**, indique son nom de joueur et choisit **Créer une partie à deux**. Le salon et son code sont créés immédiatement, avant les factions et les personnages.
2. Le partenaire ouvre le même jeu, indique son propre nom et le code, puis choisit **Rejoindre une partie**.
3. Les deux écrans montrent la même sélection plein écran : Vikings à gauche, Chevaliers à droite. Les illustrations gardent leurs proportions et préservent les têtes des personnages. Le titre reste centré au-dessus ; les informations du salon et les validations sont superposées en bas.
4. Chacun peut maintenir et déplacer son propre pion. Un clic sur l’illustration ou les touches Entrée/Espace offrent aussi une commande sans glisser. Un joueur ne peut pas déplacer le pion de l’autre. Le camp réagit au survol ; la prise soulève le pion et son ombre. Le déplacement normalisé est partagé entre les deux écrans. Un dépôt hors zone ramène le pion à sa place. On peut déposer son pion sur l’estrade pour annuler son choix. Les effets respectent la préférence de réduction des animations.
5. Les deux pions peuvent se retrouver du même côté. Dans ce cas, un message demande de choisir chacun une équipe différente. **Suivant** est désactivé tant que chacun n’a pas choisi un camp différent. Chacun doit ensuite appuyer sur **Suivant**.
6. Une confirmation indique le nom de la personne prenant chaque faction. Les deux joueurs doivent valider. Un retour annule les accords précédents pour les deux joueurs.
7. Chacun crée son héros et choisit ses compagnons sur son propre écran, avec le créateur et l’introduction existants. Seul son groupe est affiché et modifiable. Le choix de couleur reste personnel, sans doublon avec celle du partenaire.
8. Le premier groupe terminé attend l’autre. L’hôte construit la campagne avec les deux véritables héros, classes, sexes, visages, équipements initiaux et compagnons validés. Les cinématiques démarrent lorsque les deux groupes sont prêts ; le prologue attend la fin des deux lectures.

Les noms de joueurs sont distincts des noms des héros. Ils sont conservés dans le champ facultatif `playerNames` de la partie, sans rendre les anciennes sauvegardes incompatibles. Les portraits des compagnons ne sont pas révélés prématurément.

## Connexion

La liaison WebRTC/PeerJS a été retirée. Le transport entre PC utilise un relais WebSocket compatible Cloudflare Workers et Durable Objects, fourni dans le dépôt. Voir [Déployer le relais Cloudflare](cloudflare-coop.md).

Le projet Cloudflare existant **les-terres-egarees**, relié à GitHub, est désormais configuré pour déployer le jeu et le relais ensemble depuis la racine du dépôt. Le déploiement GitHub Pages reste indépendant. L’adresse du Worker a été préconfigurée depuis les captures fournies ; sa disponibilité publique doit être vérifiée après le nouveau build Cloudflare.

Le mode **Test local** utilise BroadcastChannel entre deux onglets du même navigateur et de la même origine. Il doit être coché explicitement pour ignorer le relais préconfiguré. Avec une adresse de relais configurée, les onglets et les PC utilisent le WebSocket du serveur. L’interface indique explicitement si la connexion est locale ou passe par Cloudflare.

## Partie et sauvegardes

Chaque joueur possède sa caméra et contrôle seulement les activations de son équipe. L’hôte ordonne les révisions de la partie et exécute seul l’IA ; les propositions obsolètes sont rejetées. Les dégâts et l’expérience ne sont pas relancés ou appliqués deux fois chez le spectateur. Les répliques communes attendent les deux lecteurs et les choix du chapitre 1 conservent leurs votes et confirmations.

Les déplacements annulables restent locaux jusqu’à la validation de l’action. Les animations de combat partagées sont des présentations séparées des mises à jour de la campagne ; leurs chargements peuvent légèrement décaler l’affichage.

Les sauvegardes restent locales à chaque navigateur. Pour reprendre : indiquer son nom, choisir **Héberger une sauvegarde**, puis partager le nouveau code. Cette reprise conserve les factions et les personnages existants et ne recommence pas le salon de choix des factions. Une fermeture réelle de socket est signalée par le relais ; une absence de réponse est confirmée par des sondes plutôt que déduite d’un simple ralentissement de l’onglet. La migration d’hôte et la reconnexion automatique après coupure réelle ne sont pas prises en charge.

Les trophées exigeant une identité durable de partenaire restent préparés : se rejoindre soi-même dans deux onglets ne les attribue pas.

## Ressources et mise en œuvre

- `src/network/lobby.ts` : modèle de salon, deux accords, validation des héros et compagnons, couleurs et commandes liées au siège réel de l’expéditeur.
- `src/ui/cooperative-lobby.ts` : écran immersif, images de groupes, pions loup/ours et estrade en bois, glisser-déposer et commandes alternatives.
- `src/assets/ui/cooperative-factions.png` : illustration originale de sélection, sans modification des terrains RRR/RRTT ni des sprites de jeu.
- `src/network/room.ts`, `cooperative-session.ts`, `relay-settings.ts` : connexion, choix du relais, paquets de salon puis campagne existante.
- `worker/index.ts` : relais WebSocket à deux places et routage des ressources ; `wrangler.jsonc` : configuration de production du site et du relais ; `worker/wrangler.jsonc` : configuration du relais seul pour les essais.
- `src/ui/creator.ts`, `src/main.ts` : réutilisation de la création et des introductions, avec une seule équipe dans chaque vue coopérative.


## Vérifications

360 tests Node réussis pour le moteur et les validations du salon/relais. Les neuf parcours coopératifs ont été vérifiés : salon partagé, même camp bloquant la suite, retour sur l’estrade, créations séparées, couleurs, dialogues, initiative et combat partagé. Le test du salon a également vérifié deux pions déplacés simultanément pendant plus de dix secondes sans déconnexion. Les trois contrôles de la version compilée sous le Worker complet passent : ressources/API, deux navigateurs avec tours et sauvegardes identiques, puis salon de quatre lettres et chargement des pions animaux et de l’estrade. Ces essais utilisent le vrai relais Cloudflare local ; ils ne prouvent pas que le compte Cloudflare public a déjà déployé la dernière version.

La compilation TypeScript du client et du Worker, ainsi que l’empaquetage local du Worker avec Wrangler, ont réussi. Trois parcours vérifient le Worker complet avec les ressources du site compilé, la connexion de deux navigateurs indépendants, leurs activations et leurs sauvegardes. Ces vérifications locales ne constituent pas une vérification d’accès au domaine Cloudflare public, bloqué depuis l’environnement de développement.

## Écran de sélection définitif

Le loup et l’ours identifient les deux joueurs, indépendamment de leurs factions. Le sélecteur temporaire et les propositions de socles/étendards ont été retirés. Une estrade de bois porte le code et son bouton Copier, puis Suivant. Ses deux emplacements permettent de reprendre une position neutre. L’hôte peut essayer son pion en attendant son partenaire ; le double accord reste nécessaire pour démarrer la création.

Les illustrations occupent chaque moitié sans bord flou et sans déformation ; le recadrage est aligné en haut pour préserver les têtes. La pose anime la figurine avec une rotation, une chute brève et de la poussière. Les mouvements et le retour sont partagés entre les écrans. Les préférences de réduction des animations restent respectées.

Les nouveaux codes comportent quatre lettres majuscules. Le client et le Worker acceptent encore les anciens codes de dix caractères pour les salons déjà ouverts. Un code occupé ne permet jamais de remplacer son hôte ou son partenaire. Le Worker Cloudflare doit être redéployé avec la mise à jour des routes de quatre lettres.

## Départs illustrés et attente du partenaire

Les deux joueurs terminent d’abord leur groupe et valident sa préparation. Le salon conserve ces groupes sans lancer de cinématique tant que le second n’a pas validé. La transition commune `departure` ouvre ensuite les deux cinématiques à la réception du même état partagé ; chacun voit les images de sa faction. Le prologue ne démarre qu’après les deux commandes `departure-complete`. En solo, les deux groupes sont également créés avant les deux séquences successives.

Les images couvrent tout l’écran sans déformation. La narration forme un cadre superposé en bas au centre, sans titres par image. Les textes suivent une continuité ; les Chevaliers voient successivement les préparatifs, le convoi aperçu à travers les arbres, la tempête qui s’abat sur la route puis le chaos. Les visages et les compagnons choisis dans la création restent inchangés. Leurs cartes utilisent les mêmes champs de nom, classe, sexe et équipement dans les deux factions.

L’écran « Votre groupe est prêt » conserve le pseudonyme. Son seul bouton est « Quitter la partie », placé en bas de l’écran avec une confirmation et un choix « Rester ».

Lors du choix d’une faction, une seconde illustration montre une courte acclamation avant le retour au repos. Son horloge reste la même lorsqu’un paquet de disponibilité reconstruit l’interface ; la pose de l’autre faction reste indépendante. L’estrade reste au bord inférieur de l’écran et ne suit pas les figurines ; les petits appuis dupliqués ont été retirés. Les ombres de contact des figurines restent en place.

## Onglets en arrière-plan

Les sondes du relais sont traitées par le Worker lui-même : une connexion WebSocket encore présente n’est pas assimilée à un départ parce que le JavaScript de l’autre onglet est suspendu. Les anciens pings restent compatibles ; le mode local répond également aux pings et tolère les délais de minuterie. Après une suspension locale, le client envoie une nouvelle sonde au lieu de fermer immédiatement sa connexion. L’absence de toute réponse conserve une limite de trois minutes suivie d’une sonde de vingt secondes ; les fermetures réelles de socket sont toujours prises en compte.

Un départ explicite, une coupure de transport, une erreur de synchronisation et une différence de version utilisent désormais des messages distincts. Le test navigateur gèle réellement un des onglets pendant 35 secondes, le réactive et vérifie que les deux joueurs peuvent encore jouer leurs tours. La version publique du Worker doit recevoir la même mise à jour que le client pour la confirmation de présence côté serveur.
