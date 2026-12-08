<div align="center">

# 🎟️ EventsHub

**La plateforme qui révolutionne la gestion d'événements.**

Recherchez, créez et suivez des événements près de chez vous, sur le web comme sur mobile.

[![CI](https://github.com/RobinSartini/EventsHub/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/RobinSartini/EventsHub/actions/workflows/ci.yml?query=branch%3Adev)
![React](https://img.shields.io/badge/React-Router_v8-61DAFB?logo=react&logoColor=black)
![Hono](https://img.shields.io/badge/Hono-Node.js-E36002?logo=hono&logoColor=white)
![Tailwind](https://img.shields.io/badge/TailwindCSS-38B2AC?logo=tailwindcss&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-3E67B1?logo=zod&logoColor=white)
![OpenStreetMap](https://img.shields.io/badge/OpenStreetMap-7EBC6F?logo=openstreetmap&logoColor=white)

</div>

---

## 📖 Introduction

**EventsHub** centralise la découverte, la création et la gestion d'événements, sur le web et sur iOS.
On y trouve les événements autour de soi, on s'y inscrit, et les organisateurs gèrent quotas et billets à QR code.

## ✨ Fonctionnalités principales

| Fonctionnalité                | Description                                                   |
| ----------------------------- | ------------------------------------------------------------- |
| 🔍 **Recherche d'événements** | Catalogue filtrable (titre, catégorie, date, lieu).           |
| ➕ **Création d'événements**  | Espace organisateur pour publier et gérer ses événements.     |
| 📍 **Événements à proximité** | Suggestions géolocalisées avec vue sur carte (OpenStreetMap). |
| ⭐ **Favoris**                | Sauvegarde des événements qui nous intéressent.               |

### Fonctionnalités de coordination (prévues)

- Gestion des inscriptions et des quotas de places
- Prévention des doubles réservations
- Génération de billets avec QR code
- Envoi d'emails de confirmation

---

## 🧱 Stack technique

| Couche                 | Technologies                                                          |
| ---------------------- | --------------------------------------------------------------------- |
| **Web (front)**        | React, React Router v8, Zod, Zustand, shadcn/ui, DevIcon, TailwindCSS |
| **Back**               | Node.js, Hono, Zod, Better Auth (authentification)                    |
| **Mobile**             | SwiftUI (`apps/native`)                                               |
| **Base de données**    | PostgreSQL (`packages/db`)                                            |
| **Services externes**  | OpenStreetMap                                                         |
| **Outillage**          | Bun, Vite+, Docker Compose, GitHub Actions, Gitleaks, Fumadocs, Ruler |
| **Pistes à confirmer** | Usage exact de Redis (verrous de places, cache), service d'emails     |

---

## 🗺️ Carte des dépendances

### Vue d'ensemble de l'architecture

```mermaid
flowchart LR
    subgraph Clients
        WEB["🌐 Web<br/>React + React Router v8"]
        MOB["📱 Mobile<br/>SwiftUI"]
    end

    subgraph Backend
        API["⚙️ API<br/>Node.js + Hono"]
        DB[("PostgreSQL")]
    end

    subgraph Externe["Services externes"]
        OSM["🗺️ OpenStreetMap"]
    end

    subgraph Prevu["Pistes à confirmer"]
        MAIL["✉️ Service d'emails"]
    end

    WEB -- "HTTP / JSON" --> API
    MOB -- "HTTP / JSON" --> API
    WEB -- "tuiles de carte" --> OSM
    MOB -- "tuiles de carte" --> OSM
    API --> DB
    API -.-> MAIL
```

> Les flèches pleines sont les dépendances actuelles ; les flèches en pointillés sont des pistes encore à valider.

### Dépendances du front web

```mermaid
flowchart TD
    APP["Application web"] --> REACT["React"]
    APP --> RR["React Router v8<br/>routage"]
    APP --> ZUSTAND["Zustand<br/>état global"]
    APP --> ZODF["Zod<br/>validation des formulaires"]
    APP --> UI["Couche UI"]
    UI --> SHAD["shadcn/ui<br/>composants"]
    UI --> TW["TailwindCSS<br/>styles"]
    UI --> DEVICON["DevIcon<br/>icônes"]
    SHAD --> TW
    APP --> OSMF["OpenStreetMap<br/>carte des événements"]
```

### Dépendances du back

```mermaid
flowchart TD
    API["API Hono (Node.js)"] --> HONO["Hono<br/>routage HTTP"]
    API --> ZODB["Zod<br/>validation des entrées"]
    API --> AUTH["Better Auth<br/>email + mot de passe, sessions<br/>/api/auth/*"]
    HONO --> ROUTES["Routes"]
    ROUTES --> EV["/events, /categories<br/>recherche, création"]
    ROUTES --> FAV["/me/favorites<br/>favoris"]
    ROUTES --> NEAR["/events/nearby, /events/map<br/>proximité"]
    ROUTES --> REG["/events/:id/registrations, /tickets<br/>inscriptions, billets"]
    ROUTES --> ADM["/admin/*<br/>administration"]
    ROUTES --> GEO["/geocode"]
    GEO -.-> OSMB["OpenStreetMap<br/>géocodage"]
```

### Schéma partagé (Zod)

Zod est utilisé des deux côtés : idéalement, les schémas sont définis une seule fois et partagés entre le front et le back pour garantir que les contrats d'API restent synchronisés.

```mermaid
flowchart LR
    SCHEMAS["📦 Schémas Zod partagés<br/>(à créer)"] --> FRONT["Front web"]
    SCHEMAS --> BACK["API Hono"]
```

### Carte User story → Écran → Endpoint

> Les écrans valent pour le web (React Router) et le mobile (SwiftUI). Les endpoints sont une **proposition de conception** : seule l'authentification (`/api/auth/*`, gérée par Better Auth avec email + mot de passe) existe déjà dans `apps/server`. Le serveur expose aussi un routeur tRPC sur `/trpc/*`, à arbitrer avec cette API REST.
>
> Les rôles `admin` et `organisateur` ne sont pas encore modélisés dans le schéma Prisma : les pages `/admin/*` supposent d'ajouter un champ `role` (ou le plugin `admin` de Better Auth).

```mermaid
flowchart LR
    subgraph FRONT["🖥️ Écrans (front)"]
        S1["/register · /login"]
        S2["/ (accueil)"]
        S3["/search + filtres"]
        S4["/events/:id"]
        S5["/nearby (liste · carte · rayon)"]
        S6["/favorites"]
        S7["/events/new · /events/:id/edit"]
        S8["/events/:id/attendees"]
        S9["/me/registrations"]
        S10["/tickets/:id"]
        S11["/admin/users"]
        S12["/admin/events"]
    end

    subgraph BACK["⚙️ Endpoints (back)"]
        E1["POST /api/auth/sign-up/email<br/>POST /api/auth/sign-in/email<br/>POST /api/auth/sign-out"]
        E2["GET /events"]
        E3["GET /categories"]
        E4["GET /events/:id"]
        E5["GET /events/nearby · /events/map"]
        E6["POST · DELETE · GET /me/favorites"]
        E7["POST /events · PATCH /events/:id<br/>POST /events/:id/cancel"]
        E8["GET /geocode"]
        E9["GET /events/:id/registrations (+ export CSV)"]
        E10["POST /events/:id/registrations<br/>DELETE /registrations/:id<br/>GET /me/registrations"]
        E11["GET · POST /tickets/:id (+ pdf, scan)"]
        E12["GET · PATCH /admin/users"]
        E13["GET · PATCH · DELETE /admin/events"]
    end

    subgraph DATA["🗄️ Données & services"]
        D1[("users")]
        D2[("events")]
        D3[("categories")]
        D4[("favorites")]
        D5[("registrations")]
        D6[("tickets")]
        OSM["OpenStreetMap"]
        MAIL["✉️ Email"]
    end

    S1 --> E1 --> D1
    S2 --> E2 --> D2
    S3 --> E2
    S3 --> E3 --> D3
    S4 --> E4 --> D2
    S4 --> E6
    S4 --> E10
    S5 --> E5 --> D2
    S6 --> E6 --> D4
    S7 --> E7 --> D2
    S7 --> E3
    S7 --> E8 -.-> OSM
    S8 --> E9 --> D5
    S9 --> E10 --> D5
    S10 --> E11 --> D6
    S11 --> E12 --> D1
    S12 --> E13 --> D2
    E10 -.-> MAIL
```

> Les flèches en pointillés sont des services externes ou à confirmer (`/geocode` → OpenStreetMap, email → service d'emails).

| ID    | User story                                            | Écran (front)                                           | Endpoint(s) (back)                                                                                                     |
| ----- | ----------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| US-01 | Créer un compte, se connecter, se déconnecter         | Pages « Register » et « Login »                         | `POST /api/auth/sign-up/email`, `POST /api/auth/sign-in/email`, `POST /api/auth/sign-out`, `GET /api/auth/get-session` |
| US-02 | Parcourir les événements à l'accueil                  | Page `/`                                                | `GET /events`                                                                                                          |
| US-03 | _(Admin)_ Gérer les utilisateurs                      | Page `/admin/users`                                     | `GET /admin/users`, `PATCH /admin/users/:id`                                                                           |
| US-04 | _(Admin)_ Modérer les événements                      | Page `/admin/events`                                    | `GET /admin/events`, `PATCH /admin/events/:id`, `DELETE /admin/events/:id`                                             |
| US-05 | Rechercher un événement par mot-clé                   | Barre de recherche (header), page `/search`             | `GET /events?q=`                                                                                                       |
| US-06 | Filtrer par catégorie, dates et ville                 | Page `/search` (panneau filtres)                        | `GET /events?category=&from=&to=&city=`, `GET /categories`                                                             |
| US-07 | Consulter la fiche d'un événement                     | Page `/events/:id`                                      | `GET /events/:id`                                                                                                      |
| US-08 | Voir les événements proches de moi (liste)            | Page `/nearby` (vue liste)                              | `GET /events/nearby?lat=&lng=&radius=`                                                                                 |
| US-09 | Voir les événements sur une carte                     | Page `/nearby` (vue carte)                              | `GET /events/map?bbox=`                                                                                                |
| US-10 | Ajuster le rayon de recherche                         | Page `/nearby` (curseur rayon)                          | `GET /events/nearby?radius=` (même endpoint)                                                                           |
| US-11 | Ajouter un événement aux favoris                      | Bouton favori (carte + fiche)                           | `POST /me/favorites/:eventId`                                                                                          |
| US-12 | Retirer un événement des favoris                      | Bouton favori, page `/favorites`                        | `DELETE /me/favorites/:eventId`                                                                                        |
| US-13 | Consulter mes favoris                                 | Page `/favorites`                                       | `GET /me/favorites`                                                                                                    |
| US-14 | Créer un événement                                    | Page `/events/new`                                      | `POST /events`, `GET /categories`                                                                                      |
| US-15 | Choisir le lieu de l'événement                        | Page `/events/new` (sélecteur de lieu)                  | `GET /geocode?q=`                                                                                                      |
| US-16 | Modifier ou annuler mon événement                     | Page `/events/:id/edit`                                 | `PATCH /events/:id`, `POST /events/:id/cancel`                                                                         |
| US-17 | Voir et exporter la liste des inscrits                | Page `/events/:id/attendees`                            | `GET /events/:id/registrations`, `GET /events/:id/registrations/export` (CSV)                                          |
| US-18 | S'inscrire, se désinscrire, voir mes inscriptions     | Bouton « S'inscrire » (fiche), page `/me/registrations` | `POST /events/:id/registrations`, `DELETE /registrations/:id`, `GET /me/registrations`                                 |
| US-19 | Obtenir et faire scanner mon billet QR code           | Page `/tickets/:id`                                     | `GET /tickets/:id`, `GET /tickets/:id/pdf`, `POST /tickets/:id/scan`                                                   |
| US-20 | _(Système)_ Envoyer un email de confirmation          | Aucun (email)                                           | Déclenché par `POST /events/:id/registrations`                                                                         |
| US-21 | _(Système)_ Empêcher doublons et dépassement de quota | Aucun (règle back)                                      | `POST /events/:id/registrations` (contrainte unique + verrou de capacité)                                              |

---

## 👥 User stories

### 🔍 Recherche d'événements

- En tant que **visiteur**, je veux rechercher un événement par mot-clé afin de trouver rapidement ce qui m'intéresse.
- En tant que **visiteur**, je veux filtrer les événements par catégorie, date et lieu afin d'affiner mes résultats.
- En tant que **visiteur**, je veux consulter la fiche détaillée d'un événement afin de décider si j'y participe.

### 📍 Événements à proximité

- En tant qu'**utilisateur**, je veux voir les événements proches de moi afin de découvrir ce qui se passe autour de moi.
- En tant qu'**utilisateur**, je veux afficher les événements sur une carte afin de visualiser leur emplacement.
- En tant qu'**utilisateur**, je veux ajuster le rayon de recherche afin de contrôler la distance maximale.

### ⭐ Favoris

- En tant qu'**utilisateur connecté**, je veux ajouter un événement à mes favoris afin de le retrouver plus tard.
- En tant qu'**utilisateur connecté**, je veux retirer un événement de mes favoris afin de garder une liste pertinente.
- En tant qu'**utilisateur connecté**, je veux consulter la liste de mes favoris afin d'y accéder en un clic.

### ➕ Création et gestion d'événements

- En tant qu'**organisateur**, je veux créer un événement (titre, description, date, lieu, capacité) afin de le rendre visible.
- En tant qu'**organisateur**, je veux placer le lieu de l'événement sur une carte afin que les participants le localisent facilement.
- En tant qu'**organisateur**, je veux modifier ou annuler mon événement afin de garder les informations à jour.
- En tant qu'**organisateur**, je veux voir la liste des inscrits afin de suivre la fréquentation.

### 🎫 Inscriptions et billets (prévu)

- En tant que **participant**, je veux m'inscrire à un événement afin de réserver ma place.
- En tant que **participant**, je veux recevoir un billet avec QR code afin de l'utiliser à l'entrée.
- En tant que **participant**, je veux recevoir un email de confirmation afin d'avoir une trace de mon inscription.
- En tant que **système**, je veux empêcher les doubles réservations et le dépassement de quota afin de garantir l'intégrité des places.

### 🛠️ Administration

- En tant qu'**administrateur**, je veux gérer les utilisateurs afin de contrôler les accès à la plateforme.
- En tant qu'**administrateur**, je veux modérer les événements (modifier, supprimer) afin de garder un catalogue de qualité.

### 👤 Compte

- En tant que **visiteur**, je veux créer un compte et me connecter afin d'accéder aux fonctions personnalisées.

---

## 🚀 Démarrage

### En une ligne

Avec les prérequis ci-dessous installés et Docker Desktop démarré :

```bash
git clone https://github.com/RobinSartini/EventsHub.git && cd EventsHub && bun install && bun dev
```

Le front est ensuite sur http://localhost:5173, l'API sur http://localhost:3000 et la documentation sur http://localhost:4000. Le détail des étapes suit.

### Prérequis

- [Bun](https://bun.sh) 1.3 ou plus récent
- [Node.js](https://nodejs.org) 24, utilisé par le build du front (`bun run build`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) pour la base PostgreSQL locale
- Git
- Pour l'app mobile uniquement : macOS, Xcode et [XcodeGen](https://github.com/yonaskolb/XcodeGen)

Sous Windows, désactivez la conversion des fins de ligne pour ce dépôt **avant** de travailler dessus, sinon le hook de pre-commit refuse des fichiers que vous n'avez pas modifiés :

```bash
git config core.autocrlf false
```

### 1. Installer

```bash
git clone https://github.com/RobinSartini/EventsHub.git
cd EventsHub
bun install
```

### 2. Lancer

Docker Desktop doit être démarré, puis :

```bash
bun dev
```

Cette commande fait tout, à chaque lancement :

1. crée `.env` (identifiants PostgreSQL pour Docker) et `apps/server/.env` (configuration de l'API) à partir de leur `.env.example` s'ils n'existent pas, ou leur ajoute les variables manquantes sans toucher aux valeurs existantes. Les valeurs par défaut fonctionnent en local ;
2. démarre PostgreSQL dans Docker (port 5432) et attend qu'il soit prêt ;
3. applique le schéma Prisma à la base ;
4. ajoute les données de démonstration (4 catégories, 30 événements) si la base ne contient aucun événement ;
5. lance le front web, l'API et la documentation.

| Service       | URL                   |
| ------------- | --------------------- |
| Front web     | http://localhost:5173 |
| API           | http://localhost:3000 |
| Documentation | http://localhost:4000 |

### 3. Devenir administrateur

Les pages et routes `/admin/*` sont réservées aux administrateurs. Pour passer votre compte admin :

1. Créez un compte depuis le front web.
2. Lancez `bun db:studio`, ouvrez la table `user`, passez le champ `role` de votre compte à `admin` et enregistrez.
3. Déconnectez-vous puis reconnectez-vous.

### Tests et qualité

```bash
bun run test
bun run check
bun run check-types
```

Dans l'ordre : tous les tests, le lint et le formatage (comme le hook de pre-commit), puis le typage TypeScript. Utilisez bien `bun run test` et non `bun test`, qui lance un autre runner que Vitest.

Les tests du back simulent la base de données : Docker n'est pas nécessaire pour les lancer.

### Tout lancer dans Docker

Pour tester l'application comme en production (images construites, sans rechargement à chaud) :

| Commande               | Effet                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| `bun run docker:up`    | Construit les images, prépare la base (schéma + données de démo si vide) et lance tout   |
| `bun run docker:down`  | Arrête et supprime les conteneurs, en gardant les données                                |
| `bun run docker:reset` | Supprime conteneurs, images **et données**, puis reconstruit tout (demande confirmation) |

Le web est alors sur http://localhost:3000 et l'API sur http://localhost:3001. `bun dev` arrête automatiquement ces conteneurs, qui occupent le port 3000.

### Base de données

`bun dev` et `bun run docker:up` préparent la base tout seuls à chaque lancement :

1. démarrage de PostgreSQL dans Docker (identifiants lus dans `.env`) ;
2. application du schéma Prisma (`packages/db/prisma/schema/*.prisma`) avec `prisma db push` ;
3. ajout des données de démonstration si la base ne contient aucun événement.

Après un changement de schéma (le vôtre ou celui d'un `git pull`), relancez simplement `bun dev`.

Le projet n'a pas encore de migrations : `db push` aligne directement la base sur le schéma, sans historique. C'est adapté au développement local, pas à une base de production. Un changement destructif (colonne supprimée, type modifié) est refusé par `db push` pour éviter de perdre des données : lisez le message, puis relancez `bun db:push --accept-data-loss` si la perte est voulue, ou `bun run docker:reset` pour repartir d'une base vide.

L'utilisateur PostgreSQL local (`POSTGRES_USER`) est le super-utilisateur créé par l'image Docker : il a tous les droits nécessaires au schéma, au seed et aux migrations.

| Commande          | Effet                                                        |
| ----------------- | ------------------------------------------------------------ |
| `bun db:start`    | Démarre PostgreSQL en arrière-plan et attend qu'il soit prêt |
| `bun db:stop`     | Arrête PostgreSQL en gardant les données                     |
| `bun db:down`     | Supprime le conteneur (les données restent dans le volume)   |
| `bun db:push`     | Applique le schéma Prisma à la base                          |
| `bun db:seed`     | Remplace les événements de démonstration par des neufs       |
| `bun db:studio`   | Ouvre Prisma Studio pour consulter et modifier les données   |
| `bun db:generate` | Régénère le client Prisma (fait aussi par `bun install`)     |
| `bun db:migrate`  | Crée et applique une migration (pas encore utilisé)          |

### App mobile (macOS)

```bash
cd apps/native
xcodegen generate
open EventsHub.xcodeproj
```

En Debug, l'app appelle un serveur mock généré à partir du contrat d'API, sur le port 4010. Lancez-le depuis la racine du dépôt avant l'app :

```bash
npx @stoplight/prism-cli mock contrat/openapi.yaml -p 4010
```

Pour un appareil physique, voir [`apps/native/README.md`](apps/native/README.md).

## 🏷️ Versionnage

- **Branches** : on part de `dev` pour chaque changement et on y revient par une PR. `dev` est ensuite promue vers `staging`, puis vers `main`.
- **Commits et titres de PR** : [Conventional Commits](https://www.conventionalcommits.org/fr/) (`feat`, `fix`, `docs`, `refactor`, `test`, `ci`…), en anglais.
- **Contrat d'API** : versionné en SemVer dans `info.version` de `contrat/openapi.yaml` (mineure pour un ajout, majeure pour un changement cassant). Historique dans [`docs/contrat.md`](docs/contrat.md).
- **Images Docker** : chaque push validé sur `dev`, `staging` ou `main` publie des images taguées `<branche>-<sha court>`, qui servent à déployer ou revenir à une version. Voir [`docs/ci.md`](docs/ci.md).
  - API : [`ghcr.io/robinsartini/eventshub-server`](https://github.com/RobinSartini/EventsHub/pkgs/container/eventshub-server) (`docker pull ghcr.io/robinsartini/eventshub-server:main`)
  - Front : [`ghcr.io/robinsartini/eventshub-web`](https://github.com/RobinSartini/EventsHub/pkgs/container/eventshub-web) (`docker pull ghcr.io/robinsartini/eventshub-web:main`)

## 📚 Documentation

| Document                                 | Contenu                                                                             |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| [`docs/contrat.md`](docs/contrat.md)     | Le contrat d'API : où le lire, ses conventions, comment le modifier, son historique |
| [`docs/decisions.md`](docs/decisions.md) | Les choix techniques, leur raison et la PR qui les a introduits                     |
| [`docs/ci.md`](docs/ci.md)               | Ce que vérifie la CI, les images Docker, le déploiement et le rollback              |
| [`docs/test.md`](docs/test.md)           | Lancer et écrire les tests, back, web et iOS                                        |
| [`CONTRIBUTING.md`](CONTRIBUTING.md)     | Branches, commits, pull requests et review                                          |

## 🗂️ Structure du projet

```text
eventhub/
├── apps/
│   ├── web/        # React + React Router
│   ├── server/     # Node.js + Hono
│   └── native/     # SwiftUI (iOS)
├── packages/
│   └── db/         # PostgreSQL
└── README.md
```

> Le projet a été généré avec [Better Fullstack](https://github.com/Marve10s/Better-Fullstack). Les schémas Zod partagés (`packages/schemas`) restent une piste à créer.

## 🛣️ Feuille de route

- [ ] Recherche et catalogue d'événements
- [ ] Création d'événements
- [ ] Vue carte et événements à proximité
- [ ] Favoris
- [ ] Inscriptions, quotas et billets QR code
- [ ] Emails de confirmation
- [ ] Application mobile

## 🤝 Contribuer

Les contributions sont les bienvenues. Ouvrez une _issue_ pour discuter d'un changement, puis soumettez une _pull request_. Consultez le [guide de contribution](CONTRIBUTING.md) pour les conventions de branches, de commits et d'API.

## 🙏 Crédits

- Cartographie : © les contributeurs [OpenStreetMap](https://www.openstreetmap.org/copyright)

## 📄 Licence

À définir.
