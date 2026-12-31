# Moteur de partie

Le contrat de référence est shared/contract.ts. Charger le scénario au démarrage sur le serveur. Conserver en mémoire l’index courant, la phase, les joueurs, les votes par question, les scores et la version de progression.

## Navigation

| État | Espace ou bouton équivalent | État obtenu |
| --- | --- | --- |
| lobby | Démarrer | Première slide |
| display | Avancer | Slide suivante |
| open | Clôturer, calculer une fois, publier | revealed sur le même identifiant |
| revealed | Avancer | Slide suivante |
| display sur le podium final | Ignorer | Podium inchangé |

L’entrée sur une question donne open, toute autre slide donne display. Les index internes commencent à 0, la position affichée à 1. Incrémenter version une fois par transition réussie. Les votes et connexions ne changent pas cette version. Accepter host:advance seulement depuis la session hôte et pour la version courante. Sur la TV, ignorer keydown.repeat, les champs de saisie et les doublons clavier sur un bouton. Bloquer les commandes pendant l’attente de confirmation.

## Rejoindre et reprendre

- host:create vérifie la clé serveur et refuse d’écraser une partie active. Générer séparément le code public à quatre chiffres et le jeton privé de reprise. Créer une session hôte sans entrée dans les joueurs.
- player:join valide le code sous forme de chaîne, le pseudo nettoyé de 1 à 20 caractères et son unicité sans distinction de casse. Refuser les nouvelles entrées après le podium. Avant cela, envoyer immédiatement l’état courant, y compris si une question est ouverte.
- À la connexion ou reprise, lier la socket au rôle et à un identifiant persistant. Garder le jeton opaque par room et par rôle dans le navigateur. Au retour de veille ou après rafraîchissement, resume restaure état et vote. Une session reprise remplace la connexion précédente.
- playerCount compte les inscrits, même brièvement hors ligne. voteCount compte les votes acceptés pour cette question. L’animateur peut révéler à tout moment. Ne jamais attendre toutes les réponses.

## Voter et révéler

- Un vote par identifiant de joueur et par slide. Refuser toute réponse hors phase open, sur une autre slide, d’un autre type, hors bornes ou non entière. Un vote déjà reçu reste inchangé. En cas d’accusé perdu, resynchroniser me.
- Projeter state depuis une liste explicite de champs autorisés. Aucune diffusion de la solution, du détail des votes ou des slides à venir avant révélation. Envoyer me en privé au joueur concerné. Dans me, points vaut null avant révélation, puis 0 ou 100. Réinitialiser answer et points au changement de slide.
- Choix, personne, anecdote ou booléen utilisent l’indice dans options. À la révélation, créer counts dans le même ordre. Un choix correct rapporte 100.
- Pour les estimations, calculer la distance absolue entre chaque vote valide et target. Donner 100 à tous ceux qui atteignent la distance minimale. Sans aucun vote, closestDistance vaut null et personne ne marque. Exemple avec une cible de 5 et les votes 4, 6, 9. Gains respectifs 100, 100, 0.
- Classement décroissant. Rang égal à 1 + le nombre de scores strictement supérieurs. Avec 300, 200, 200, 100 les rangs sont 1, 2, 2, 4. Inclure les rangs inférieurs ou égaux à limit, puis trier les ex æquo par pseudo.
- À la fin, conserver le podium jusqu’au redémarrage volontaire du processus. Une actualisation navigateur conserve les scores. Un redémarrage serveur les efface.
