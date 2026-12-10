# Cloudflare — jeu et coopération dans le même projet

## Projet Cloudflare déjà relié à GitHub

Le projet existant est **les-terres-egarees**, à l’adresse publique :

https://les-terres-egarees.jeferson-patry-sin.workers.dev

La configuration à la racine `wrangler.jsonc` déploie désormais **le site et le relais ensemble**, avec les réglages déjà visibles dans Cloudflare :

- Build command : `npm run build`
- Deploy command : `npx wrangler deploy`
- Root directory : `/`
- Branche de production : `main`

Il n’est pas nécessaire de créer un second Worker ou un nouveau jeton pour cette méthode. La connexion GitHub et le jeton de build déjà configurés dans Cloudflare servent au déploiement.

### Vérifier le nouveau déploiement

1. Dans Cloudflare → **Workers & Pages → les-terres-egarees → Deployments**, attendre le build correspondant au dernier commit `main`. Un build antérieur réussi ne contient pas la nouvelle configuration. Si les builds automatiques sont désactivés, lancer un nouveau déploiement du dernier commit `main` ; recommencer uniquement un ancien build peut redéployer l’ancien code.
2. Dans **Domains**, vérifier que **Production** est activé pour l’adresse `workers.dev`. `workers_dev: true` demande également cette activation au prochain déploiement. L’adresse Preview n’est pas nécessaire pour jouer.
3. Ouvrir https://les-terres-egarees.jeferson-patry-sin.workers.dev/health . Le navigateur doit afficher du JSON avec `service: "Les Terres Égarées · coopération"`, `protocol: 1` et `transport: "websocket"`.
4. Ouvrir le jeu dans les deux navigateurs, actualiser les deux pages puis créer/rejoindre un salon. Le relais est préconfiguré : laisser le champ d’adresse facultatif vide et laisser **Test local** décoché.

Si `/health` ouvre le jeu au lieu d’afficher le JSON, le site statique a été déployé sans le nouveau relais. Si le build échoue, son journal Cloudflare donne la cause exacte ; ne pas créer manuellement de bindings au hasard.

Le site GitHub Pages reste disponible : https://dougdouggy.github.io/Les-Terres-Egarees/ . Il utilise la même adresse de relais Cloudflare que le site hébergé sur le Worker. Les deux origines sont autorisées.

## Ce que contient le déploiement

- `wrangler.jsonc` : Worker **les-terres-egarees**, ressources `dist`, binding `ASSETS`, binding Durable Objects `ROOMS` et migration SQLite de la classe `GameRoom`.
- `worker/index.ts` : `/health` et `/rooms/*` passent par le relais ; les autres ressources sont servies par `ASSETS`.
- Les chemins API sont traités avant les ressources statiques : une route de salon invalide renvoie 404, jamais le HTML de l’application.
- `public/coop-config.json` : adresse de production partagée par les deux sites. Une adresse renseignée explicitement dans le navigateur reste prioritaire.
- Le jeu reconnaît son propre domaine ainsi que GitHub Pages pour les WebSockets. Aucun secret Cloudflare n’est présent dans le client.

## Essais locaux

**Deux onglets sans serveur** : dans **Coopération → Connexion entre deux PC**, cocher **Test local : deux onglets du même navigateur** dans les deux vues. Ce mode utilise BroadcastChannel et ne relie pas deux PC distincts.

**Relais seul**, pour les tests du moteur :

```sh
npm run coop:server
npm run dev
```

Renseigner `http://127.0.0.1:9000` et décocher Test local.

**Site complet**, comme dans Cloudflare :

```sh
npm run build
npx wrangler dev --config wrangler.jsonc --local --port 9010
```

Le site et `/health` utilisent alors ce même serveur local. Le port local ne constitue pas un serveur Internet public.

`npm run test:coop` vérifie le salon et le relais. `npm run test:cloudflare` compile le site officiel et vérifie le Worker complet avec deux navigateurs indépendants, puis leurs tours et sauvegardes. Ces tests ne remplacent pas la vérification du déploiement sur le compte Cloudflare réel.

## Déploiement manuel alternatif depuis GitHub Actions

Cette méthode n’est **pas nécessaire** lorsque Cloudflare déploie déjà le dépôt avec son intégration GitHub.

1. Dans [API Tokens Cloudflare](https://dash.cloudflare.com/profile/api-tokens), utiliser un jeton **Edit Cloudflare Workers**, limité au compte concerné. Ne jamais coller le jeton dans le code ou dans une conversation.
2. Dans les [secrets Actions du dépôt](https://github.com/DougDouggY/Les-Terres-Egarees/settings/secrets/actions), définir `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID`.
3. Lancer [Déployer le serveur coopératif Cloudflare](https://github.com/DougDouggY/Les-Terres-Egarees/actions/workflows/coop-server.yml). Ce workflow compile et déploie désormais le même projet complet **les-terres-egarees**.

Autre possibilité sur une machine connectée au compte : `npx wrangler login`, puis `npm run coop:deploy`. La commande `coop:deploy:standalone` conserve l’ancienne possibilité de déployer le relais seul sous le nom **les-terres-egarees-coop** ; ce n’est pas l’adresse préconfigurée dans le jeu.

## Sécurité et limites

Deux places sont attribuées par le serveur. Pour reprendre une place, utilisez le même navigateur et le même profil. Le navigateur conserve un justificatif privé, dont le relais n’enregistre qu’une empreinte. Le code à quatre lettres permet de rejoindre une place libre, jamais de reprendre une place réservée. Si les deux joueurs sont absents, une réservation peut expirer après 24 heures sans renouvellement.

En cas de coupure, laissez la page ouverte ou rouvrez le jeu sur la même adresse. L’hôte reprend le dernier état officiel enregistré dans son navigateur. L’invité récupère cet état de l’hôte et peut le redemander via **Échap → Resynchroniser la partie**. Seules les actions validées et reçues sont garanties après une fermeture. Une animation ou une décision en cours peut être à rejouer.

Si la reprise échoue, l’hôte peut choisir **Coop → Héberger → Charger une partie coop** et ouvrir l’une des sauvegardes **Automatique** dans un nouveau salon. Les trois derniers états stables par session sont conservés dans le navigateur, séparément des sauvegardes manuelles. Les deux joueurs doivent utiliser la même version. Après une mise à jour, actualisez les deux jeux entre les parties. La campagne et les sauvegardes restent dans les navigateurs de l’hôte et de l’invité. Le relais ne transfère pas automatiquement le rôle de l’hôte.

En cas de bug, ouvrez **Échap → Exporter un rapport de diagnostic**. Le rapport contient l’état de la partie, le dernier état sauvegardé et les événements de la session. Il peut contenir les noms que vous avez donnés aux joueurs ou aux personnages. Il ne contient pas les justificatifs privés des places.
