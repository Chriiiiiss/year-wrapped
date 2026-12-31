# Ordre de livraison

L’organisateur valide chaque démo avant la suivante. Ne pas attendre le CSV pour lancer les quatre premières étapes.

## M1 · Une vraie manche

Installer le projet, brancher le contrat et créer une room avec code et QR. Afficher le lobby, le chapitre s01, la statistique s02 et le QCM s03. Utiliser une fixture en mémoire composée des trois premières slides et de la dernière pour terminer sur un classement. Conserver le JSON complet intact. Implémenter la reprise et le contrôle de progression dès cette étape.

**Démo** — Connecter deux joueurs. Le premier choisit Japon, le second Italie. Rafraîchir le premier téléphone avant de révéler. Vérifier la conservation du vote, le compteur 2/2 puis les gains 100 et 0. Rejouer la même commande de révélation avec l’ancienne version. Aucun score ne change. Rafraîchir la TV et vérifier le podium. Donner à l’organisateur les commandes et les URL pour reproduire.

## M2 · Répétition réseau dès que possible

Préparer le build, le lancement monoprocessus et la route de santé. Lorsque le domaine et l’accès au VPS sont disponibles et le déploiement demandé, tester la démo via HTTPS. Si le VPS est indisponible, contrôler le build en local et signaler le test public restant.

**Démo** — Scanner le QR depuis un mobile en 4G ou 5G, voter, mettre en veille, rouvrir puis retrouver son score. Recharger directement /play/CODE. Vérifier que la page et la socket reviennent.

## M3 · Scénario complet

Brancher les 37 slides du scénario réel (six chapitres, douze questions, classement intermédiaire en s18 et podium final en s37), les variantes de choix, l’estimation numérique, le classement intermédiaire et le podium. Ajouter l’indicateur de progression et le temps écoulé côté TV. Maintenir une origine de temps stable après retour de veille de la TV, par exemple via une date de début stockée côté hôte par room.

**Démo** — Parcourir les six chapitres. Tester zéro vote, deux estimations à égalité, un retardataire et quinze pseudos. Vérifier que l’animateur ne compte pas comme joueur.

## M4 · Mise en scène et répétition

Appliquer DESIGN.md, tester la lisibilité à distance, le clavier numérique et les petits écrans. Préparer un test rapide de 15 clients Socket.IO avec le mock. Vérifier qu’aucune réponse correcte ne figure dans les événements avant la révélation.

**Démo** — Rejouer avec 15 clients, dont deux téléphones si disponibles. Vérifier une manche complète, le podium et le rythme. Noter la durée et les soucis restants.

## M5 · Soirée

Suivre la procédure CSV du README. Relire le contenu et tester le fichier réel avec le validateur. Répéter puis repartir d’une room neuve, générer le QR final et vérifier l’absence de la mention DÉMO.

**Prêt** — URL testée hors Wi-Fi, ordinateur alimenté, veille désactivée pendant la présentation, TV lisible et connexion hôte restaurable. Aucun redéploiement pendant la partie.
