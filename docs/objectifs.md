# objectifs

## Frontend

### Définir le design système ( charte graphique, composant, etc...)

- Preuve: 18h
- Qui : Eddin
- Pourquoi: Pour avoir une ligne directrice visuelle dès le début

### Création de la page d'accueil qui fonctionne sur un mock basée sur le contract

- Preuve: 18h
- Qui: Corentin (Mobile) / Safia (Web)
- Pourquoi: Un utilisateur doit pouvoir voir les différents évènements autour de lui

### Création du dashboard d'organisateur qui fonctionne sur un mock basée sur le contract

- Preuve : Demain 18h
- Qui : Eddin / Safia
- Pourquoi : Un organisateur doit pouvoir voir les informations de son organisation et de ses événements.

### Création du formulaire d'inscription et de connexion

- Preuve : 13h
- Qui : Corentin (Mobile) / Safia (Web)
- Pourquoi : Un utilisateur doit pouvoir s'authentifier sur la plateforme

### Création de la page profile de l'utilisateur

- Preuve: 18h
- Qui: Corentin (Mobile) / Safia (Web)
- Pourquoi: Un utilisateur doit pouvoir voir son profil

### Création du dashboard d'organisateur qui fonctionne sur l'api

- Preuve : 18h
- Qui : Eddin
- Pourquoi : Un organisateur doit pouvoir voir les informations de son organisation et de ses événements.

### Création de la page détail d'un événement

- Preuve : 13h, la page `/events/:id` affiche la fiche d'un événement à partir de `GET /events/{id}`, y compris un événement annulé (`status: "cancelled"`) et un message quand l'événement est introuvable (404).
- Qui : Corentin (Mobile) / Safia (Web)
- Pourquoi : Un utilisateur doit pouvoir consulter le détail d'un événement avant de décider d'y participer.

### Création de la page profil sur le contrat

- Preuve : 13h, la page profil affiche les informations et les statistiques de l'utilisateur connecté à partir de `GET /me`, sur le mock du contrat tant que la route n'existe pas côté back.
- Qui : Corentin (Mobile) / Eddin (Web)
- Pourquoi : Un utilisateur doit pouvoir voir son profil et son activité sur la plateforme.

## Backend :

### Création de la database

- Preuve : La base de données contient les tables primaires avant 12h
- Qui :
- Pourquoi : Pour pouvoir stocker les données

### Création des types

- Preuve : On obtient des objets conforme à la db 13h
- Qui : Someone
- Pourquoi : Pour pouvoir développer proprement et en respectant le contrat

### Création des routes events

- Preuve : On obtient un résultat (juste) quand on fait une requête
- Qui : Someone
- Pourquoi : Pour obtenir des valeurs pour le front

### Création des routes users

- Preuve : On obtient un résultat (juste) quand on fait une requête
- Qui : Someone
- Pourquoi : Pour obtenir des valeurs pour le front

### Faire des tests:

- Preuves : Les données attendu sont correctes avec celle retourner tout au long de la journée
- Qui : Someone
- Pourquoi : Pour savoir si c'est fonctionnel ou les données sont vrais

### Ajout de la CI

- Preuve : 10h30
- Qui : Adrien & Robin
- Pourquoi : Pour vérifier automatiquement, à chaque PR, que le back respecte le contrat et que le front et le back restent testés et compilables, avant que le code arrive sur `main`.

### Ajout de la CD

- Preuve : 11h
- Qui : Adrien & Robin
- Pourquoi : Pour avoir une image prête à déployer pour chaque version de `main`, et pouvoir revenir à une version précédente sans reconstruire.
