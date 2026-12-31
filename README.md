# Wrapped Party 2026

M1 est une démo locale : lobby, chapitre « Voyages », statistique, un QCM et podium. La partie reste en mémoire ; un arrêt du serveur l’efface.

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
5. Appuyer sur Espace pour révéler : **+100** et **+0** sur les téléphones. Appuyer encore pour afficher le podium puis rafraîchir la TV : le classement et les scores restent en place. `npm run check` rejoue aussi l’ancienne commande de révélation et vérifie qu’elle ne modifie aucun score.

## Fichiers utiles

| Fichier | Rôle |
| --- | --- |
| PRODUCT.md | Parcours, rythme et barème |
| GAME_ENGINE.md | Transitions, votes et reconnexions |
| DESIGN.md | Composition TV et mobile |
| ROADMAP.md | Démonstrations à valider dans l’ordre |
| shared/contract.ts | Types du JSON et échanges Socket.IO |
| server/data/wrapped.mock.json | Scénario de démo à charger côté serveur |
| server/data/respondents.mock.json | 15 profils de référence pour relire les chiffres, inutiles à l’exécution |
| scripts/check-deck.mjs | Validation locale du scénario |

## Quand le CSV arrive

1. Travailler localement, hors du dossier public. Dédupliquer les personnes. Garder les questions du formulaire et les questions du jeu distinctes.
2. Préparer server/data/wrapped.live.json avec uniquement les clés mock et slides. Ne retenir que les chiffres et citations qui seront projetés. Vérifier les prénoms et les anecdotes avec l’organisatrice. Préférer les statistiques anonymes pour les sujets sensibles.
3. Calculer le dénominateur de chaque statistique à partir des réponses renseignées. Conserver les zéros explicites. Une tranche « 9 ou plus » permet un comptage par seuil. Une mention « beaucoup » ne donne aucune durée. Pour chaque QCM, vérifier l’unicité de la bonne réponse, y compris les égalités.
4. Mettre à jour chaque énoncé, choix, indice, citation, explication et borne numérique. Les alias des répondants viennent du formulaire. Vérifier les illustrations sur TV, puis passer mock à false après relecture.
5. Exécuter `node scripts/check-deck.mjs server/data/wrapped.live.json --live`. Faire une répétition complète et démarrer une partie vierge pour les invités. Conserver la démo pour le développement local.
