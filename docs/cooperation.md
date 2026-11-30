# Coopération expérimentale à deux

## Démarrer

Dans l’accueil : **Coopération · 2 joueurs**.

- L’hôte choisit **Créer une nouvelle partie à deux**, prépare les deux équipes avec le créateur existant, puis obtient un code de dix caractères. Il peut aussi **Héberger une sauvegarde** ou partager sa partie en cours depuis le menu Échap, entre deux actions.
- Le second onglet ou PC ouvre le même site, choisit **Rejoindre**, puis saisit ce code. Il reçoit l’équipe 2 ; l’hôte garde l’équipe 1. Les factions et portraits de la partie sont conservés.
- Chaque joueur possède sa caméra et sa perspective. Il joue seulement les activations de son équipe. Les événements de chapitre sont partagés ; les dialogues personnels restent réservés à leur lecteur et les répliques communes attendent les deux lecteurs. Les votes du chapitre 1 nécessitent toujours un accord et deux confirmations.
- Les sauvegardes manuelles restent locales à chaque navigateur. Sauvegarder ne remplace pas automatiquement les emplacements existants. Pour reprendre, l’hôte héberge la sauvegarde choisie dans un nouveau salon.

## Transport et progression

`BroadcastChannel` relie deux onglets du même navigateur et de la même origine. Pour deux PC, PeerJS utilise son serveur public de signalisation, puis établit un canal WebRTC chiffré direct. Aucun serveur de partie permanent n’est déployé. Le code n’est pas une authentification de compte ; cette première version est destinée à des partenaires de confiance.

L’hôte ordonne les révisions de la partie. Seul le propriétaire de l’activation peut proposer son résultat ; les propositions obsolètes sont rejetées et resynchronisées. L’hôte seul exécute l’IA. Les déplacements annulables restent locaux jusqu’à la validation de l’action. Les PV, objets, usures, XP et changements de tour sont transmis ensemble. Les dés ne sont pas relancés par le spectateur.

Les animations de combat sont envoyées séparément comme présentations : le spectateur utilise les mêmes séquences, sans appliquer une seconde fois les dégâts ou l’expérience. Les vitesses et délais de chargement peuvent décaler légèrement les présentations. La mise à jour canonique de la partie est indépendante de ces images.

Une déconnexion bloque les nouvelles actions. Le départ volontaire prévient immédiatement le partenaire ; une fermeture brutale est détectée par un battement de connexion (jusqu’à environ 30 secondes). La reconnexion automatique et la migration de l’hôte ne sont pas prises en charge : quitter puis recréer un salon à partir de la sauvegarde.

## Limites réseau

Le serveur public de signalisation est un service tiers et dépend d’Internet. Les réseaux bloquant WebRTC/UDP ou imposant certains NAT peuvent empêcher la connexion entre PC. Aucun relais TURN dédié n’est configuré. Une connexion qui reste bloquée ne prouve pas un problème du moteur de jeu : tester d’abord deux onglets, puis un autre réseau.

L’environnement de vérification actuel impose la politique Chromium `WebRtcIPHandling: disable_non_proxied_udp`. Les tests WebRTC directs y sont explicitement ignorés, sans contourner cette politique. Leur configuration avec un serveur PeerJS local est fournie pour une machine autorisant WebRTC : `npx playwright test --config=playwright.coop.config.ts`.

La création simultanée des personnages, les comptes, les salons publics, la reprise automatique après actualisation et la validation anti-triche par un serveur dédié restent à développer. Les trophées exigeant une identité durable de partenaire ne sont pas activés par ce prototype, notamment pour ne pas compter les essais où l’on se rejoint soi-même.

## Vérifications de cette version

- 337 tests Node réussis : systèmes existants et six contrôles du protocole (caméras privées, révisions, rejets des écritures hors activation, dialogues obsolètes, choix de butin/succession et autorité de l’IA).
- Cinq parcours de navigateur coopératifs réussis : nouvelle création complète et connexion, alternance réelle des activations, dialogues personnels, acquittement d’une réplique commune, combat animé partagé avec égalité des PV/XP finaux.
- Treize vérifications de non-régression de création, équipement, inventaire, trophées et interface réussies.
- Six vérifications de la version compilée réussies, dont l’actualisation préservant les sauvegardes. La notification de mise à jour est placée à droite sur l’accueil ordinateur pour laisser les boutons accessibles.
- TypeScript et contrôle des ressources de la version compilée réussis.

Le test WebRTC entre deux sessions isolées est fourni mais ignoré dans cet environnement à cause de la politique réseau du navigateur. Une partie complète à deux PC sur deux réseaux réels n’a pas été vérifiée. Les parcours automatisés ciblés ne constituent pas une validation de toute l’aventure en coopération.
