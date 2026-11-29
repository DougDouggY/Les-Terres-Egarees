# Usure et récupération — réglage du 29 novembre 2026

Les règles s’appliquent aux campagnes officielles dès le prologue. Les essais
visuels restent sans usure, sauf l’essai du chapitre II qui teste ces règles.
Les armes sont neuves en nouvelle partie ; les sauvegardes conservent leur usure.
Les anciennes sauvegardes sans compteur commencent à zéro, sans retrait d’objets.

## Courbe retenue

Après `n` usages précédents, le risque au prochain usage est
`min(100, 0,02 × 1,14^n)` en pour cent ; plafond de sécurité à 70 usages.
Une attaque tentée use l’arme même si elle rate. Un bouclier s’use seulement si
le coup reçu touche ou est paré, jamais sur une esquive. Un soin magique réussi
use le bâton ; un soin refusé ou un bandage ne l’use pas. Les griffes ne cassent pas.

| Usages précédents | Risque au prochain usage |
| ----------------- | ------------------------ |
| 0                 | 0,020 %                  |
| 10                | 0,074 %                  |
| 20                | 0,275 %                  |
| 30                | 1,019 %                  |
| 40                | 3,778 %                  |
| 50                | 14,005 %                 |
| 60                | 51,918 %                 |

Simulation reproductible : `npm run report:equipment`, graine `0x12345678`.
Sur 200 000 équipements : moyenne 45,90 utilisations ; médiane 48 ;
10e et 90e percentiles 33 et 56. Le risque cumulé de casse pendant les dix
premiers usages est 0,386 %. Cela reste aléatoire, sans durée minimale garantie.

## Récupération

Probabilité par ennemi vaincu : `min(15, 5 + 0,4 × agilité)` en pour cent.
Un seul tirage par ennemi, conservé dans la sauvegarde. Le choix du butin reste
limité à quatre places d’inventaire. Les armes récupérées gardent leur usure.
Les exemplaires identiques sont autorisés en réserve, avec compteurs distincts ;
la casse d’un exemplaire ne détruit pas les autres. Ils comptent chacun une place.
Les équipements incompatibles avec la classe restent incompatibles.

Les jets d’usure et de butin ont un générateur sauvegardé distinct : ils ne
modifient pas la séquence des jets de toucher et de critique.

## Contrôle statistique de l’approvisionnement

Pour chacun des trois profils, 30 000 séries de 40 ennemis vaincus.
Hypothèses explicites : 2,5/3/3,5 attaques par ennemi selon le profil, 65 % de
porteurs de bouclier, 1 ou 2 coups reçus par ennemi vaincu, 80 % du matériel
récupéré compatible et 85 % conservé après choix/capacité.
Le calcul compte les remplacements nécessaires même si aucun butin n’est disponible.
Il ne simule pas les cartes, les réserves initiales, les caches, les transferts
entre unités ni les inventaires individuels à chaque instant.

| Profil | AGI | Casse moyenne | Matériel récupérable conservé | Solde |
| ------ | --- | ------------- | ----------------------------- | ----- |
| Lent   | 4   | 2,39          | 2,94                          | +0,55 |
| Moyen  | 8   | 2,79          | 3,68                          | +0,89 |
| Rapide | 12  | 3,19          | 4,39                          | +1,20 |

Ces résultats motivent un léger surplus théorique, sans réserve illimitée.
Ils ne prouvent pas l’équilibre de toute une campagne : la compatibilité réelle,
les objets trouvés dans les bâtiments et la concentration des attaques sur une
seule unité devront être évalués pendant une partie complète. Aucune statistique
de classe, puissance d’arme ou composition des ennemis n’a été changée ici.

## Vérifications

Tests moteur : courbe, moyenne analytique, récupération plafonnée, application
hors chapitre II, indépendance du hasard des combats, non-répétition des coups
et du butin, sauvegarde/rechargement, validation des compteurs, capacité,
réserves indépendantes, bouclier cassé sans parade, soin et bandages.
Test navigateur : butin depuis une sauvegarde du prologue, récupération d’un
exemplaire identique, fermeture du choix et affichage de la réserve avec les
icônes distinctes d’arme et de bouclier. Les icônes combinées sont remplacées
visuellement ; les profils internes combinés restent utilisés par les sprites.
