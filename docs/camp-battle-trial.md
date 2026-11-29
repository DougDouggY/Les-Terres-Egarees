# Chapitre II — Essai du petit campement

La version militaire à six bâtiments devient l’unique carte proposée par « Carte du chapitre 2 ». L’ancienne comparaison à quatre bâtiments n’est plus exposée. Les modules historiques restent conservés comme références de compatibilité et de tests ; leurs ressources partagées ne sont pas supprimées.

## Accès et progression

- Accueil : **Bataille du chapitre 2 · essai**, équipe jetable issue des transitions officielles (branche Vagabonds). Aucune sauvegarde existante n’est écrasée.
- Après les dialogues de la grotte, le bilan propose **Commencer la bataille du chapitre 2** avec les véritables survivants et leurs portraits, statistiques et inventaires.
- La victoire conduit à un bilan de test. Les prisonniers ne deviennent pas de nouvelles recrues inventées : leur contenu et leurs recrutements restent à définir.

## Bâtiments et rounds

Les événements sont exécutés avant toute activation, dès l’ouverture du round, indépendamment de l’initiative. Le numéro du dernier round traité et les sorties déjà effectuées sont sauvegardés. Une porte occupée diffère une sortie au début d’un prochain round, sans téléportation ; incendier le bâtiment annule aussi cette sortie différée.

| Bâtiment       | Effet                                                                                                                                                |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grande caserne | Un renfort aux rounds 2, 4, 6 et 8, tant qu’elle est intacte.                                                                                        |
| Petite caserne | Un renfort aux rounds 1 à 4 ; celui du round 2 porte la torche.                                                                                      |
| Officiers      | L’aîné sort au round 1, dialogue avec son frère hors écran et s’écarte. Le cadet sort au round 7, sauf si le bâtiment a brûlé.                       |
| Entrepôt       | Six objets proposés : épée, hache, lance, arc, bandages et torche. Choix limité aux places disponibles ; le reste est perdu quand le bâtiment brûle. |
| Intendance     | 300 pièces d’or partagées, puis incendie. Montant provisoire pour l’essai.                                                                           |
| Prison         | Dialogue expliquant la porte bloquée avant sécurisation ; ouverture avec les clés après nettoyage, sauf incendie.                                    |

Les profils des soldats et des deux officiers sont provisoires, sans nouveaux noms scénaristiques permanents. La bataille n’est pas déclarée gagnée tant qu’il reste des sorties futures ou différées non annulées.

## Torche et inventaires

L’action **Piller** nécessite d’être exactement sur la case sous la porte. Le nom du bâtiment n’est pas affiché par un menu de pillage avant l’interaction. La prison propose **Examiner la porte**. Une visite confirmée consomme l’activation.

La capacité est de cinq objets par unité : chaque arme, bandage et torche compte pour une place. Les anciennes possessions ne sont jamais supprimées pour faire rentrer un inventaire trop rempli. Les doublons d’un même identifiant d’arme et les torches multiples ne sont pas acceptés ; les bandages peuvent être multiples.

Le sac et la fiche d’unité montrent la torche avec sa propre icône transparente. Équiper la torche ajoute deux cases de vision, sans remplacer l’arme. Le porteur ennemi privilégie le chemin praticable vers la prison, en environ trois activations si le passage est libre. Il peut être intercepté ; s’il atteint la porte, la prison brûle et les prisonniers sont définitivement perdus dans cette partie.

## Essai de casse et récupération — chapitre II seulement

- Probabilité de casse après chaque frappe : `min(100, 0,15 × 1,14^n) %`, où `n` est le nombre de frappes antérieures avec cette arme. Elle vaut environ 0,15 % au départ, 2,1 % après 20 frappes et 7,6 % après 30. Casse garantie au plus tard à la 51e frappe.
- Les coups ratés usent aussi l’arme ; la parade et la mort sans attaque n’ajoutent pas d’usage. L’usure est associée à l’arme et conservée lors d’une récupération et d’un rechargement.
- Une arme cassée interrompt ses frappes suivantes déjà prévues dans l’échange. Une autre arme compatible est équipée si disponible ; sinon l’unité est sans arme et ne peut pas attaquer.
- Une seule opportunité de butin à la mort d’un ennemi : `min(20, 5 + floor(agilité × 0,4)) %`. Elle donne le choix parmi son inventaire réel, dans les limites du sac. Les objets abandonnés ne peuvent pas être récupérés une seconde fois.
- Cet équilibre est un premier réglage à évaluer en jouant, pas un équilibre définitif validé sur une campagne entière.

## Graphismes

La végétation transparente et les sols sous-jacents sont conservés. Les murets ordinaires ont un dessus de 16 pixels et une façade de 48 pixels sur leur case de 64 pixels. Les cases 53, 58, 33, 38, 219, 199, 299, 283, 303 et 323 conservent leur ancien dessus dominant. La brume est recréée aux dimensions de la carte active.

## Fichiers principaux

- `src/game/camp-battle.ts` : état sauvegardé, rounds, sorties, pillage, prison, torche, récupération et validation.
- `src/game/campaign.ts`, `active-map.ts`, `prologue.ts`, `save.ts`, `types.ts`, `vision.ts` et `src/data/chapter2.ts` : raccordement au moteur existant.
- `src/game/combat.ts`, `classes.ts`, `equipment.ts` : casse limitée à l’essai et changement d’arme.
- `src/main.ts` : accès, commandes, sac, choix du butin, rendu et adaptation de la brume.
- `src/ui/camp-battle-renderer.ts`, `chapter-dialogue.ts`, `kingdom-camp.ts` et `src/rendering/camp-low-walls.ts` : carte, mise en scène et murets.
- `src/ui/character-sheet.ts`, `item-icons.ts`, `src/assets/ui/inventory-torch.png` : torche dans les interfaces.
- `tests/camp-battle.test.ts`, `camp-battle.spec.ts`, `camp-military.spec.ts`, `launcher-release.spec.ts` et configurations/scripts associés : vérifications.

## Limites de vérification

Les tests couvrent les événements du moteur, sauvegardes, dialogues à deux lecteurs et parcours navigateur ordinateur/mobile. Ils ne remplacent pas une partie entière jouée par deux personnes. Le projet possède un adaptateur de coopération mais pas de transport réseau authentifié actif : aucune synchronisation entre deux appareils réels n’est prétendue vérifiée.

Vérifications exécutées pour cette livraison : 261 tests Node réussis (dont 13 dédiés au camp), 19 tests Playwright réussis (10 camp/récit, 3 aperçu/compatibilité et 6 accueil sur version compilée), compilation TypeScript/Vite et contrôle du prototype. Les captures ont été inspectées ; elles ont permis de corriger le masque de brume resté aux dimensions du prologue.

## Révision de l’arrivée au camp

Le départ de la grotte reste inchangé : les Écorcheurs ont demandé l’aide de Maëlys pour libérer leurs hommes et les héros ont accepté. La carte du chapitre II n’a plus de brume, y compris lors du chargement d’un essai existant.

La nouvelle partie suit des étapes sauvegardées :

1. Le groupe entre visuellement par le bord sud et se place ; trois courtes répliques préparent l’assaut.
2. Le dernier clic des joueurs termine cet échange, puis la caméra monte vers le logement des officiers, sans fenêtre de dialogue.
3. L’aîné sort de la porte, s’arrête devant et dit « Bouge-toi, on se fait attaquer ! ».
4. Le cadet répond hors écran : « Commence sans moi ! J’enfile mon armure et j’arrive. » Son portrait reste caché.
5. Après le clic qui termine cette réponse, l’aîné s’écarte et la caméra revient vers le groupe au sud, avant la première activation.

Les nouveaux portraits B01 et B02 sont réservés respectivement à `c2-officer-a` et `c2-officer-b`. Ils sont transparents, sans prélèvement dans les douze choix de héros, et le second n’est révélé qu’à sa sortie. Le masque des soldats N01/N03 préserve maintenant l’intérieur sombre de leur visière fermée.

Les trois Écorcheurs existants (`c2-flayer-0`, `c2-flayer-1`, `c2-flayer-2`) jouent automatiquement contre le Royaume. Leur couleur est verte, avec une couleur de remplacement distincte si un joueur utilise déjà le vert. Ils demeurent alliés pour les déplacements, la vision, le ciblage et les soins, mais ne sont ni commandables ni éligibles au remplacement d’un chef joueur. Leurs récompenses ne bloquent pas la partie par des menus destinés aux joueurs. Les sauvegardes antérieures conservent positions et progression, sans rejouer l’arrivée.

Les murets à façade haute reprennent désormais le matériau du dessus des autres murets. Les dix exceptions et les collisions sont conservées.

### À définir après cet essai

- Noms et portraits propres au chef des Écorcheurs et à deux compagnons : les identifiants existants sont conservés en attendant.
- La trahison existe bien dans le plan narratif, au chapitre 6 ; l’identité du traître et ses motivations y sont encore indiquées « à définir ». Aucun indice ni choix de traître n’est ajouté au chapitre 2.
- Le nombre et le niveau des ennemis n’ont pas été augmentés pendant cette révision de mise en scène. L’ajustement devra tenir compte du niveau réel des équipes à leur arrivée.

Vérifications de cette révision : 264 tests Node réussis, 21 parcours/contrôles navigateur réussis, avec reprise des trois tests du camp après le réglage du cadrage mobile. La compilation TypeScript/Vite et l’accueil de la version compilée ont également été contrôlés. Les fichiers particulièrement concernés sont `src/game/camp-battle.ts`, `src/ui/chapter-dialogue.ts`, `src/game/ai.ts`, `src/game/team-colors.ts`, les contrôles de commande/succession, les interfaces de rendu et les portraits `public/assets/portraits/B01.png` et `B02.png`.

La torche conserve son bonus de vision pour les cartes brumeuses ; il n’apporte pas d’avantage de vision au chapitre II désormais entièrement visible. La menace d’incendie de la prison reste active.

## Corrections après essai de bataille

- **Rodéric** est le chef Écorcheur allié (`c2-flayer-0`). En cas de coup mortel, il est désormais mis hors combat pour la suite de la bataille, plutôt que maintenu à 1 PV. Les autres alliés conservent leur mortalité normale.
- **Haldor** (`c2-prisoner-haldor`) et **Soren** (`c2-prisoner-soren`) sont deux prisonniers du scénario. Ils ne remplacent pas les escortes anonymes sur la carte et ne sont pas ajoutés au catalogue des recrues. Rodéric les mentionne à l’arrivée, puis un court échange accompagne leur libération. Aucune identité de traître n’est attribuée.
- Le porteur de torche cherche d’abord un véritable contournement libre vers la prison. Si aucun passage n’est libre ou si un personnage occupe la porte, il progresse vers l’obstacle et peut l’attaquer, sans traverser une unité ni abandonner son objectif. Un détour initial vers le sud peut rester légitime si la route est obstruée.
- Le contact lancier–pillard tient compte de la portée de chacun des deux combattants, pour les variantes masculines/féminines et hache/épée. Les autres duels, notamment lancier–homme d’armes, conservent leur distance validée.
- Le menu d’action est retiré dès le lancement d’une animation tactique, notamment les soins ; il ne reste pas au-dessus de l’animation ni des résultats d’XP.
- Le décor et les sprites du camp sont préparés avant d’exposer la première scène. Un écran de préparation remplace le bref affichage d’un personnage sur un fond gris ; un échec de chargement est signalé et permet de réessayer.
- Les dimensions de la barre d’initiative ont été comparées dans une partie normale et dans l’essai du camp : elles sont identiques. Aucun changement d’échelle de cette interface n’a donc été appliqué.

Vérifications de cette livraison : **267 tests Node** et **13 tests navigateur** réussis (camp ordinateur/mobile, autonomie des alliés, chargement différé, distance du duel mixte, comparaison de l’initiative, soin/XP et accueil de la version compilée). Compilation TypeScript/Vite et contrôle du prototype réussis. Cela ne remplace pas le prochain essai d’une partie complète par le joueur.

Fichiers concernés : `src/data/ecorcheurs.ts`, `src/game/chapter2.ts`, `src/game/camp-battle.ts`, `src/game/combat.ts`, `src/game/save.ts`, `src/sprites/geometry.ts`, `src/ui/combat-v2.ts`, `src/ui/camp-battle-renderer.ts`, `src/main.ts`, les tests `camp-battle`, `camp-polish`, `contact-trial`, `magic-v16` et leur configuration de test.

## Rodéric blessé — correction du comportement demandé

Le maintien artificiel à 1 PV est retiré. Un coup mortel met Rodéric à 0 PV et marque explicitement qu’il est vivant mais hors combat. Il ne riposte plus dans cet échange, ne joue plus, disparaît de la barre d’initiative et ne peut être déplacé, ciblé par une attaque ou soigné. Sa pose finale de chute est conservée sur sa case comme décor, sans lui donner les actions d’une unité active.

Après le combat, un dialogue unique explique qu’il est vivant mais incapable de se relever. Le portrait peut parler dans cette scène de blessure sans réactiver le personnage. L’état et la réplique en cours sont sauvegardés ; un rechargement ne le remet pas debout et ne répète pas une scène déjà lue.

Il reste indisponible jusqu’à la fin du chapitre. Au bilan, il récupère pour pouvoir revenir lors d’une prochaine bataille : son identité, ses niveaux et ses objets sont conservés. Si sa case a entre-temps été occupée, sa remise en état au bilan utilise une case libre afin de ne pas produire une sauvegarde avec deux unités superposées. Aucun autre allié tombé n’est ressuscité.

Vérification finale de la mise hors combat : **269 tests Node réussis**, **10 contrôles navigateur réussis** sur cette révision (4 contrôles du camp/blessure et 6 de la version compilée). La pose couchée et le dialogue ont été inspectés visuellement ; l’activation reprend une seule fois après la scène, sans avancer le round pendant la réplique. Les tests couvrent aussi une case devenue occupée pendant sa convalescence, le rechargement et la conservation des objets/niveaux.

## Ajustements du 29 novembre 2026

- Soin et autres animations tactiques : le déplacement devient définitif dès que l'effet est appliqué. Le clic droit, les clics sur la carte et les commandes de jeu sont bloqués pendant les récompenses d'XP. Fermer ou annuler une fenêtre ne peut plus rembourser un soin déjà effectué.
- Pillage : après le dialogue, un bâtiment sans objets est traité directement et consomme l'activation. Le choix des objets présente seulement la liste et « Valider », sans nom, compteur ni avertissement permanent. Les cinq emplacements, les interdictions de doublons et les validations du moteur restent appliqués.
- Lancier contre pillard : suppression du rapprochement permanent ajouté lors de la précédente livraison. Le combattant à portée courte avance pendant son propre coup, y compris une riposte de parade, puis reprend sa position d'engagement. Les autres duels ne sont pas modifiés.
- Arrivée : les deux vrais chefs des joueurs parlent. Leurs noms et portraits personnalisés restent ceux de la sauvegarde. Les deux chefs se placent du même côté des dialogues, face à Maëlys et Rodéric ; une conversation entre deux alliés seuls utilise deux côtés opposés et stables.
- Blessure de Rodéric : un héros crie « Rodéric ! », puis il demande de continuer la mission sans lui. La fin de bataille confirme sa survie et son besoin d'aide, même si la prison a brûlé. Il reste hors combat jusqu'au bilan.
- Nettoyage : 247 anciennes définitions de clips de carte et 61 remplacements de combat masqués par les ressources validées ont été retirés. Six images devenues sans référence ont été supprimées : `combat-extra-eight.png`, `combat-pair-reference-v2.png`, `combat-v2-shields-c.png`, `team-sample-combat.png`, `team-sample.png`, `pillard-quickstep-dodge-v6.png` (10 893 001 octets au total). Les anciennes images partagées avec les animations de classes évoluées restent nécessaires et sont conservées.

Quatre anciens descripteurs entièrement remplacés ont aussi été supprimés.

Le catalogue effectif a été comparé à la révision publiée `66e1c33` : les **93 profils de carte et 93 profils de combat sont strictement identiques**, clips et métadonnées compris. Le nettoyage ne remplace donc aucun skin validé. Les contrôles de ressources protégées retirent uniquement les deux anciennes images d'échantillon expressément supprimées ; les cartes et ressources régionales restent protégées.

Vérifications de cette livraison : **269 tests de la suite Node active réussis**, puis contrôle ciblé de la fin de bataille avec Rodéric blessé ; **17 contrôles navigateur réussis** : camp ordinateur/mobile, dialogues et chargement, distance mixte et petit pas à la riposte, initiative, blessure/rechargement, pillage sans objets, déplacement puis soin avec clic droit pendant l'XP, deux contrôles de palettes utilisant les ressources conservées, et six contrôles de l'accueil compilé. Compilation TypeScript/Vite et contrôle du prototype réussis. Les anciens tests de la phase 1 ne constituent pas la suite active : ils contiennent des attentes historiques de classes, règles et interfaces qui ne correspondent plus au jeu actuel.

Fichiers fonctionnels modifiés : `src/main.ts`, `src/game/camp-battle.ts`, `src/ui/combat-v2.ts`, `src/ui/dialogue-presentation.ts`, `src/sprites/geometry.ts`, `src/sprites/combat-skin-core.ts`. Le nettoyage concerne les descripteurs et images de `src/assets/tactical`, ainsi que les deux entrées d'images supprimées dans `docs/update-baselines/protected-resources.json`. Les tests du camp, du contact, des soins/XP, de la bibliothèque et des couleurs sont adaptés aux ressources réellement conservées.
