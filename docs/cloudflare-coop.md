# Relais Cloudflare — déploiement

Le serveur est fourni dans `worker/index.ts` et `worker/wrangler.jsonc`. Il n’est pas encore déployé sur un compte Cloudflare : aucun compte ni identifiant Cloudflare n’était disponible dans l’environnement de développement.

## Accès directs

- [Créer ou ouvrir son compte Cloudflare](https://dash.cloudflare.com/)
- [Créer un jeton API Cloudflare](https://dash.cloudflare.com/profile/api-tokens)
- [Secrets Actions du dépôt GitHub](https://github.com/DougDouggY/Les-Terres-Egarees/settings/secrets/actions)
- [Déployer le serveur coopératif](https://github.com/DougDouggY/Les-Terres-Egarees/actions/workflows/coop-server.yml)

## Mise en ligne depuis GitHub

1. Créer un compte Cloudflare ou se connecter à son compte. Activer Workers, choisir son sous-domaine `workers.dev` dans le tableau de bord et utiliser un compte avec accès Durable Objects.
2. Créer un jeton API à partir du modèle Cloudflare **Edit Cloudflare Workers**, limité au compte concerné. Ne jamais coller ce jeton dans le code ou dans une conversation.
3. Dans les paramètres du dépôt GitHub, rubrique **Secrets and variables → Actions**, créer les deux secrets `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` (l’identifiant du compte est visible dans le tableau de bord Cloudflare).
4. Dans **Actions**, ouvrir **Déployer le serveur coopératif Cloudflare**, puis **Run workflow**. Le déploiement crée le Worker `les-terres-egarees-coop` et sa classe Durable Object `GameRoom`.
5. Copier l’adresse publique HTTPS affichée dans le journal de déploiement, par exemple `https://les-terres-egarees-coop.<votre-sous-domaine>.workers.dev`.
6. Dans le jeu, ouvrir **Coopération → Connexion entre deux PC** sur chacun des deux PC et renseigner cette même adresse. Entrer ensuite son nom et créer ou rejoindre le salon. L’adresse n’est pas secrète.

Une fois l’adresse connue, elle peut aussi être placée dans `public/coop-config.json`, propriété `relayUrl`, afin de préconfigurer tous les joueurs à la prochaine publication du site. La variable de compilation `VITE_COOP_RELAY_URL` constitue une troisième méthode. L’adresse saisie dans le navigateur est prioritaire.

## Autre méthode, sur une machine connectée à Cloudflare

```sh
npm ci
npx wrangler login
npm run coop:check
npm run coop:deploy
```

La configuration utilise les Durable Objects SQLite et les WebSockets avec hibernation. Vérifier les limites et tarifs applicables à son compte Cloudflare avant une utilisation importante. Aucun abonnement ni ressource payante n’a été souscrit pendant cette modification.

## Vérification locale

```sh
npm run coop:server
# Dans un autre terminal :
npm run dev
```

Renseigner `http://127.0.0.1:9000` dans la connexion du jeu de test. `GET /health` vérifie le serveur ; `GET /rooms/CODE` est réservé aux connexions WebSocket du jeu. Le port 9000 local ne constitue pas un serveur public accessible depuis deux PC sur Internet.

`npm run test:coop` lance le Worker local réel avec Wrangler et les parcours de navigateur. Les cas « relais Cloudflare » utilisent deux sessions de navigateur indépendantes, sans BroadcastChannel, et vérifient donc le transport WebSocket plutôt qu’un raccourci entre onglets.

## Sécurité et limites

- Deux places sont attribuées par le serveur : hôte et invité. Une troisième connexion ne remplace aucun joueur.
- Chaque socket est lié à son identifiant de membre et au code de salon. Les enveloppes ne peuvent pas prétendre provenir du partenaire.
- L’origine du site est vérifiée ; adapter `ALLOWED_ORIGINS` si le domaine du jeu change.
- Les messages sont bornés et limités en fréquence. Le code est aléatoire et reste destiné à un salon privé entre partenaires de confiance.
- Le Worker relaie les messages ; l’hôte du jeu continue d’ordonner les états et les tours. Il ne s’agit pas d’un serveur exécutant lui-même toutes les règles ni d’une protection anti-triche complète.
- La partie est conservée dans les sauvegardes des navigateurs, pas dans un stockage de campagne Cloudflare. Une déconnexion nécessite de recréer un salon et d’héberger une sauvegarde pour reprendre.
- Sans adresse de relais configurée, seuls deux onglets du même navigateur peuvent se rejoindre. Aucune connexion Internet distante inexistante n’est simulée.
