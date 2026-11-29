# Équipements, jauges et trophées

## Équipements

- Les armes et les boucliers sont des objets physiques distincts, identifiés individuellement. Un Pillard transporte une hache, une épée et un bouclier rond ; un Homme d’armes transporte une épée et un écu.
- Les objets équipés sont signalés par un fond coloré translucide et la mention « Équipé », sans en-tête Main 1/Main 2. Une arme utilisable ne peut pas être rangée. Jeter la dernière arme utilisable demande confirmation ; une arme de réserve compatible est équipée automatiquement si disponible. Une unité réellement sans arme reste sans arme.
- Deux mains équipables. Les armes à deux mains, arcs, arbalètes et bâtons occupent les deux mains, mais une seule place d’inventaire. Une classe à double arme possède deux objets distincts ; les autres classes ne peuvent pas équiper une seconde arme.
- Un seul bâton de druide (soins) ou de sorcier/sorcière (attaques et soins selon les capacités de la classe). Attaque et soin utilisent le même compteur. Les bâtons sont récupérables, notamment dans les réserves du camp du chapitre II.
- Usure indépendante pour chaque objet, y compris les armes identiques. Un bouclier brisé ne permet plus de parer. Le dernier bouclier brisé ne peut être jeté avant d’en posséder un autre.
- Les profils combinés internes et les animations des sprites sont conservés pour éviter de remplacer les personnages. Le sprite change avec le type d’arme actif. Aucun sprite de classe n’a été régénéré.
- Les anciennes sauvegardes sont converties en mémoire lors de leur ouverture. Les noms, portraits, positions, PV, niveaux et objets sont conservés. Un ancien inventaire dépassant quatre places n’est pas amputé ; il faut libérer de la place avant de récupérer d’autres objets. La conversion est enregistrée lors de la prochaine sauvegarde de partie.
- Les jauges FOR/DEF/AGI/INIT utilisent une nouvelle illustration de cadre, plus étroite, un remplissage proportionnel et toute la hauteur disponible. PRÉC/MVT/VUE/PAR restent numériques.

## États d’usure

Indication textuelle à côté du nom dans l’inventaire, l’équipement actif, les fiches et le butin :

| Estimation interne   | État affiché |
| -------------------- | ------------ |
| 85 % à 100 %         | Neuf / Neuve |
| 50 % à moins de 85 % | Bon état     |
| moins de 50 %        | Usé / Usée   |

Un objet réellement brisé porte la mention Brisé/Brisée. L’estimation vient du nombre d’utilisations rapporté au plafond existant. Elle ne garantit pas un nombre d’utilisations restantes et ne modifie pas la courbe de casse aléatoire. Un objet de butin sans information d’usure connue n’affiche pas d’état inventé.

Avec ces trois états, « Marchand de ferraille » compte dix équipements ennemis récupérés dans l’état Usé. Bandages, torches et objets laissés sur place ne comptent pas comme équipements récupérés.

## Trophées

84 définitions : 64 activées et 20 préparées pour la suite. Une liste commune, quatre raretés, filtres Tous/Obtenus/À obtenir, pourcentage global, compteurs, dates et notifications illustrées non bloquantes. Les trophées cachés masquent nom, condition et illustration jusqu’à l’obtention.

Le [catalogue exhaustif](trophies-catalogue.md) et sa [version JSON](trophies-catalogue.json) indiquent chaque identifiant, condition, rareté, illustration et disponibilité. Ils sont régénérés par `npm run report:trophies`.

L’arbre fournit 21 transitions de classes de base et les deux voies personnelles de Géraud, soit 23 trophées d’évolution. Les variantes masculines/féminines ne sont pas dédoublées. La description de « La bête intérieure » nomme Hamrammr.

Les trophées « Le dernier rempart » et « Jusqu’au dernier homme » sont absents. « Notre foyer » est préparé pour la véritable conclusion du chapitre III. Les trophées de prison incendiée et de mise hors combat de Rodéric sont cachés. Rodéric n’est jamais considéré comme un mort permanent.

### Fiabilité

Le journal d’événements est dans la partie ; le profil de collection est dans une clé de stockage distincte (`lte-trophies-v1`). Les actions sont comptées lors de leur application réelle, pas lors des prévisions. Les marqueurs par aventure empêchent de recompter une même progression en rechargeant un état antérieur. Les anciennes parties sans identifiant de journal utilisent une empreinte stable des héros, sans dépendre des PV ou du hasard courant.

Les compteurs individuels portent le propriétaire réel de l’unité. Une vue coopérative ne reçoit que ses propres événements individuels et les événements communs. Le mode local contrôlant deux factions n’obtient aucun trophée exigeant un partenaire humain. Les essais techniques sont exclus.

Les séries d’esquives/parades sont conservées par unité, entre les duels. Les éliminations par unité sont suivies par bataille. Les carrières de novices enregistrent les étapes réellement franchies ; une classe supérieure niveau 20 seule ne suffit pas au trophée personnel de Géraud.

La réinitialisation demande une confirmation, efface les trophées, dates et compteurs visibles et conserve toutes les sauvegardes de partie. Les marqueurs anti-doublon restent afin que la partie courante ne réattribue pas immédiatement les anciens trophées.

### Limites explicites

- Le profil est local à ce navigateur. Aucune synchronisation entre appareils ou comptes n’est simulée.
- L’adaptateur coopératif actuel ne fournit pas de partenaire humain stable ni de véritables sessions réseau. Les six trophées coopératifs correspondants sont donc préparés, non attribués. La séparation des compteurs par propriétaire est testée, sans prétendre à une session en ligne à deux.
- Les trophées dépendant de la conclusion, de la sœur de Maëlys, du jeune Viking nommé, de tous les recrutements facultatifs, des villages officiels ou des futures missions ne disposent d’aucun faux déclencheur. Le catalogue détaille les motifs.
- Le légendaire ne demande que les trophées activés dans cette version. L’ajout futur de trophées ne retire jamais une récompense déjà obtenue.
- Les 84 logos sont générés dans six planches transparentes. Les séries Sans-Repos, Royaume et Écorcheurs montrent des accumulations de crânes, casques et haches. Chaque trophée caché présente la silhouette noire de son propre logo et un point d’interrogation. Le manifeste `src/assets/trophies/illustrations.json` décrit chaque case ; les fichiers individuels 256 × 256 restent prioritaires pour un remplacement futur.

## Vérifications et fichiers

Les tests couvrent les classes et les deux sexes, les mains, les objets identiques, les soins, la casse, les sauvegardes, les promotions, les seuils et accords d’usure, les séries de combat, les carrières de novices, les conditions spéciales, l’attribution aux propriétaires, la persistance, les filtres et le reset. Les tests de navigateur vérifient les interfaces et les deux créations de personnages. Ils ne remplacent pas une aventure complète d’équilibrage.

Principaux ajouts : `src/game/gear.ts`, `gear-condition.ts`, `trophy-events.ts`, `src/data/trophies.ts`, `recruit-paths.ts`, `src/profile/trophies.ts`, `src/ui/gear-inventory.ts`, `trophies.ts`, `trophy-art.ts`, le cadre des jauges et les six planches de trophées. Intégration dans les équipements, combats, soins, recrutements, promotions, sauvegardes, création et menus existants. Aucun terrain ni dialogue du scénario n’a été modifié.
