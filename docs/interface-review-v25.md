# Revue d’interface et corrections de campagne — 29 novembre 2026

## Corrections

- Accueil : les essais sont regroupés dans un volet repliable « Tests et aperçus ». Les outils sont conservés, aucun essai utile n’est supprimé arbitrairement.
- Choix des factions : suppression de la limite de largeur de 1600 px qui laissait une grande bande inutilisée sur les écrans larges. Les deux colonnes remplissent désormais l’espace disponible.
- Introduction chevalier : zone visible élargie, notamment vers le haut, avec le même rendu de brume. Introduction viking : accueil et arrêt du héros rapprochés du drakkar ; les personnages restent sur la terre ferme.
- Initiative sur ordinateur : cases et bandeau plus hauts, œil agrandi placé dessous. Un clic recentre la caméra et ouvre la fiche correspondante. L’onglet courant est conservé, y compris lors d’une sélection sur la carte.
- Fiche : déplacement par les bords, position conservée entre sélections ; ouverture initiale sous l’initiative. Sélection du texte désactivée hors champs éditables.
- Statistiques : jauges continues arrondies et ombrées, proportions de remplissage inchangées. Précision, mouvement, vue et parade sont affichés en nombres sans jauge.
- Inventaire : quatre emplacements pour les acquisitions. Chaque bandage occupe son propre emplacement visible. Les inventaires d’anciennes sauvegardes ne sont pas tronqués. Le sac et le pillage utilisent la même capacité.
- Infobulle : « MVT » remplace « Déplacement ».
- Prévision de combat sur ordinateur : hauteur accrue, valeurs et libellés centraux agrandis et renforcés.
- Fouille : correction d’une condition qui interdisait cette action dès que le prologue avait commencé. Le convoi et l’épave donnent chacun un bandage une seule fois ; la sauvegarde conserve les événements. L’action consomme l’activation et refuse un inventaire plein sans consommer la fouille.
- Maçonnerie du château : les façades utilisent une portion de texture sans bande de sol. Les façades de deux cases restent continues avec un seul couronnement en haut. Le rendu commun dessert les cartes III et IV.
- Villages : variante RGBA avec porte fermée. Dans l’aperçu du ravitaillement, cliquer la case centrale du bas propose « Visiter (aperçu) » pour un village non royaliste ou « Piller (aperçu) » pour un village royaliste. La visite referme la porte, le pillage affiche la variante brûlée. Ces essais ne donnent pas encore de récompenses et ne modifient aucune sauvegarde ; les événements de bataille du chapitre IV restent à développer.

## Principaux fichiers

`src/main.ts`, `src/style.css`, `src/ui/character-sheet.ts`, `src/ui/draggable-panel.ts`, `src/ui/introduction-scene.ts`, `src/game/prologue-search.ts`, `src/game/camp-battle.ts`, `src/rendering/castle-stone.ts`, `src/rendering/chapter-four-terrain.ts`, `src/ui/future-terrain.ts`, `public/assets/chapter-4/supply-village-closed.png`.

Les fichiers protégés du prologue et ses images originales sont inchangés.

## Vérifications

Tests moteur : 277 réussis. Contrôles navigateur : accueil et factions à 1920 px, initiative/recentrage/onglet/déplacement de fiche, fouille dans un prologue démarré et activation consommée, dimensions et lisibilité de la prévision ; deux parcours complets d’introduction ; villages visités/pillés et rendu des cartes sur ordinateur/téléphone. Régression du soin par bandage depuis la fiche vérifiée. Les contrôles de publication et de fiche sans défilement sont également exécutés avant la livraison.

La validation ne remplace pas une partie complète en coopération. Les visites du ravitaillement sont des aperçus graphiques, pas encore des événements jouables du chapitre IV.

Bilan avant publication : **277 tests moteur et 16 contrôles navigateur réussis**. Compilation du prototype sous le préfixe GitHub Pages et contrôle des ressources réussis. Les six contrôles de publication incluent les retours répétés aux essais, les clics simultanés, le chargement lent, l’échec de module et l’actualisation sans perte de sauvegarde.
