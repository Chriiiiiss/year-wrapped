# Wrapped Party 2026

Le serveur joue le scénario complet : chapitres, statistiques, questions en cinq formats (choix, vrai ou faux, prénom, anecdote, estimation), classement intermédiaire et podium final. Sans `DECK_PATH`, il charge le mock de 24 slides. La partie reste en mémoire ; un arrêt du serveur l’efface.

## Lancer la démo

Dans la racine du projet, avec Node 22 ou 24 :

```sh
npm ci
npm run check
```

Sur l’ordinateur seul :

```sh
HOST_KEY='demo-local-2026' npm run dev
```

Ouvrir <http://localhost:5173/host> et saisir `demo-local-2026`. Cette clé d’exemple est réservée à l’essai sur l’ordinateur.

### Ordinateur et téléphone sur le même Wi-Fi

Sur macOS, depuis la même racine, remplace la clé d’exemple ci-dessous par une clé que tu gardes pour toi :

```sh
LAN_IP=$(ipconfig getifaddr "$(route -n get default | awk '$1 == "interface:" {print $2; exit}')")
PUBLIC_ORIGIN="http://$LAN_IP:5173" HOST_KEY='choisir-une-cle' npm run dev
```

Ouvrir l’URL `Network` affichée par Vite, suivie de `/host`, sur l’ordinateur. Le QR emploie la même adresse. Ne pas utiliser `localhost` sur le téléphone. Si l’adresse détectée est vide ou si un VPN change la route, utiliser l’IPv4 Wi-Fi du Mac comme `LAN_IP`. Garder les deux appareils sur un réseau privé qui autorise la communication entre appareils, sans ouvrir de port sur le routeur. `Ctrl+C` arrête la démo.

### Rejouer M1

1. Sur `/host`, saisir la clé et créer la partie. Projeter cette fenêtre si besoin.
2. Scanner le QR avec deux téléphones (ou utiliser un téléphone et une fenêtre privée sur l’ordinateur). On peut aussi ouvrir `/` et saisir le code manuellement. Choisir deux pseudos distincts.
3. Sur la TV, appuyer trois fois sur Espace (ou cliquer sur le bouton de progression) pour atteindre le QCM. Le premier invité choisit **Japon** et valide, le second choisit **Italie** et valide.
4. Rafraîchir le premier téléphone dans le même onglet avant la révélation : Japon est toujours sélectionné et « Réponse enregistrée » s’affiche. La TV indique **2/2**.
5. Appuyer sur Espace pour révéler : **+100** et **+0** sur les téléphones. Continuer avec Espace à travers les 24 slides du mock jusqu’au podium final, puis rafraîchir la TV : le classement et les scores restent en place. `npm run check` rejoue aussi l’ancienne commande de révélation et vérifie qu’elle ne modifie aucun score.

### Répéter le scénario réel

Le deck privé reste hors du dépôt, du build client et du dossier public. Valider le fichier puis le charger au démarrage :

```sh
node scripts/check-deck.mjs server/data/wrapped.live.json --live
DECK_PATH=server/data/wrapped.live.json HOST_KEY='choisir-une-cle' npm run dev
```

La TV affiche la position (par exemple 18/37) et les minutes écoulées depuis la première slide ; l’heure de départ est gardée dans l’onglet hôte et survit au rechargement. Le classement intermédiaire laisse entrer les retardataires ; le podium final ferme les inscriptions. La mention DÉMO n’apparaît que pour un deck dont `mock` vaut `true`.

## Fichiers utiles

| Fichier | Rôle |
| --- | --- |
| PRODUCT.md | Parcours, rythme et barème |
| GAME_ENGINE.md | Transitions, votes et reconnexions |
| DESIGN.md | Composition TV et mobile |
| ROADMAP.md | Démonstrations à valider dans l’ordre |
| shared/contract.ts | Types du JSON et échanges Socket.IO |
| server/data/wrapped.mock.json | Scénario de démo de 24 slides chargé par défaut côté serveur |
| server/data/respondents.mock.json | 15 profils de référence pour relire les chiffres, inutiles à l’exécution |
| scripts/check-deck.mjs | Validation locale du scénario |

## Quand le CSV arrive

1. Travailler localement, hors du dossier public. Dédupliquer les personnes. Garder les questions du formulaire et les questions du jeu distinctes.
2. Préparer server/data/wrapped.live.json avec uniquement les clés mock et slides. Ne retenir que les chiffres et citations qui seront projetés. Vérifier les prénoms et les anecdotes avec l’organisatrice. Préférer les statistiques anonymes pour les sujets sensibles.
3. Calculer le dénominateur de chaque statistique à partir des réponses renseignées. Conserver les zéros explicites. Une tranche « 9 ou plus » permet un comptage par seuil. Une mention « beaucoup » ne donne aucune durée. Pour chaque QCM, vérifier l’unicité de la bonne réponse, y compris les égalités.
4. Mettre à jour chaque énoncé, choix, indice, citation, explication et borne numérique. Les alias des répondants viennent du formulaire. Vérifier les illustrations sur TV, puis passer mock à false après relecture.
5. Exécuter `node scripts/check-deck.mjs server/data/wrapped.live.json --live`. Faire une répétition complète et démarrer une partie vierge pour les invités. Conserver la démo pour le développement local.

## M2 : préparation de production

La partie reste en mémoire : un redémarrage ou redéploiement efface la room, les votes et les scores. Ne pas redéployer pendant une partie. La reprise après une coupure ou un rechargement utilise le jeton du même onglet ; elle ne survit pas à la fermeture de cet onglet.

Avec Node 22 ou 24, `npm ci`, `npm run check` et `npm run build` préparent et vérifient le projet. Pour un essai local du build :

```sh
PUBLIC_ORIGIN=http://localhost:3100 HOST_KEY=demo-local-2026 npm start
```

Ouvrir `http://localhost:3100/host` ; `/api/health` répond avec `{"ok":true}`. `PUBLIC_ORIGIN` est l'origine publique complète, sans chemin ; elle détermine le QR et l'origine acceptée par Socket.IO. `PORT` vaut 3100 par défaut. `HOST_KEY` est obligatoire et doit rester secrète. `DECK_PATH` peut désigner un fichier JSON externe lisible au démarrage ; sans cette variable, le mock fourni est utilisé. Le fichier est validé au démarrage (identifiants uniques, bornes et réponses cohérentes, classement en dernière slide) et toutes ses slides sont jouées, mock ou réel.

### Déploiement préparé, non exécuté

Le fichier `compose.yaml` prévoit un projet isolé avec Node et Caddy, HTTPS automatique et WebSocket ; aucun port applicatif n'est publié. Copier `.env.example` vers `.env`, renseigner l'origine HTTPS, le même domaine dans `SITE_ADDRESS` et une clé forte, puis protéger ce fichier. Pour un mock externe, placer le JSON dans `data/`, définir `DECK_PATH=/data/<fichier>.json` et redémarrer l'application. Ne jamais commiter les données privées ou la clé.

Après autorisation et vérification de l'hôte, du DNS, du pare-feu et de la disponibilité des ports 80/443, lancer `./scripts/redeploy.sh` depuis le répertoire du projet sur le serveur. Cette commande reconstruit et attend la disponibilité des services ; vérifier ensuite `/api/health` en HTTPS et effectuer la démo M2 sur un téléphone en 4G/5G. Ne pas la lancer avant présentation et validation des changements de l'infrastructure. Caddy doit pouvoir obtenir son certificat sur 80/443. Si un autre service reprend ces ports, il faut d'abord convenir d'un proxy partagé ; ne pas l'arrêter ni le modifier automatiquement.

**Limitation des tentatives :** cinq clés organisateur erronées par minute et par adresse, puis trente codes de partie erronés par minute ; l'adresse est lue dans `X-Forwarded-For` ajouté par Caddy en production.

**Non testé :** la configuration Docker/Caddy (moteur Docker indisponible lors de la préparation), le certificat HTTPS, la lecture du QR et la mise en veille/reprise sur un téléphone en réseau mobile. Ces tests suivent la validation de l'infrastructure (DNS, pare-feu, accès au serveur).
