# Consignes de développement

Travailler par étape validée avec la personne qui organise la partie. À chaque étape, livrer une fonctionnalité démontrable, préciser ce qui a été réellement testé et attendre son accord pour passer à la suivante.

Lire PRODUCT.md, GAME_ENGINE.md, DESIGN.md et shared/contract.ts. Suivre ROADMAP.md. Respecter les fichiers présents et les conventions déjà en place. Documenter les commandes réellement disponibles dans README.md à mesure qu’elles existent.

- Un dépôt, un processus Node en production, une room active. TypeScript strict, React, Vite, Tailwind, Express, Socket.IO et Zustand. Motion pour les animations utiles. Utiliser le gestionnaire du dépôt ou npm par défaut.
- Développement avec proxy Vite pour /socket.io et /api. Production avec le build React servi par Express et les connexions temps réel sur la même origine. Prévoir un fallback SPA pour les liens directs /join/CODE, /host et /play/CODE.
- Centraliser les règles dans des fonctions serveur simples. Garder le contrat partagé indépendant de React. Valider à l’exécution les entrées réseau et le JSON chargé. Les types ne sont pas une validation des messages entrants.
- Côté React, un abonnement Socket.IO avec nettoyage, y compris en StrictMode. Zustand conserve le dernier état reçu et l’état local de l’interface. Aucun calcul de score dans le navigateur.
- Brancher les composants sur les données. Aucun prénom, résultat ou numéro de slide en dur dans le moteur. Utiliser le préfixe du scénario seulement comme fixture de démo en M1.
- Ne pas commiter les exports, réponses réelles, clés ou fichiers .env. Ne servir que le build client. Ne jamais journaliser de jeton ou de réponse personnelle.
- Priorité au parcours sur de vrais téléphones. Garder les vérifications automatiques courtes et centrées sur les scores, les doubles envois et la reprise.
- Hors périmètre de la démo — éditeur de slides, comptes, base de données, historique, multiple rooms, import Google en direct, télécommande séparée et participation de l’animateur au classement.
