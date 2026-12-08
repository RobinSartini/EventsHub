<div align="center">

# 🎟️ EventsHub

### Trouver, créer et vivre des événements près de chez soi.

Recherche, carte, favoris, inscriptions avec quotas, billets à QR code et emails de confirmation,<br/>
sur le web comme sur iOS, autour d'une API dont **chaque réponse est vérifiée contre son contrat**.

[![CI](https://github.com/RobinSartini/EventsHub/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/RobinSartini/EventsHub/actions/workflows/ci.yml?query=branch%3Adev)
[![Release](https://img.shields.io/github/v/release/RobinSartini/EventsHub?label=release&color=6E56CF)](https://github.com/RobinSartini/EventsHub/releases)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.0.3-6BA539?logo=openapiinitiative&logoColor=white)](contrat/openapi.yaml)
[![Images](https://img.shields.io/badge/ghcr.io-images-2496ED?logo=docker&logoColor=white)](https://github.com/RobinSartini?tab=packages&repo_name=EventsHub)

![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-E36002?logo=hono&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router_v8-CA4245?logo=reactrouter&logoColor=white)
![SwiftUI](https://img.shields.io/badge/SwiftUI-F05138?logo=swift&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?logo=prisma&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-38B2AC?logo=tailwindcss&logoColor=white)
![Mapbox](https://img.shields.io/badge/Mapbox-000000?logo=mapbox&logoColor=white)
![OpenStreetMap](https://img.shields.io/badge/OpenStreetMap-7EBC6F?logo=openstreetmap&logoColor=white)

[**Démarrer**](#-démarrer-en-2-minutes) · [**Fonctionnalités**](#-fonctionnalités) · [**Architecture**](#️-architecture) · [**CI/CD**](#-une-pipeline-qui-protège-le-contrat) · [**User stories**](#-user-stories) · [**Documentation**](#-documentation)

</div>

---

## ✨ Fonctionnalités

<table>
<tr>
<td width="50%" valign="top">

### 🔍 Découvrir

- Recherche par mot-clé (titre, description, lieu, ville, catégorie)
- Filtres par catégorie, dates, ville et prix maximum
- Événements autour de soi, triés par distance, avec rayon réglable
- Vue carte (Mapbox)
- Favoris pour retrouver un événement en un clic

</td>
<td width="50%" valign="top">

### 🎫 Participer

- Inscription et désinscription en un clic
- **Zéro surréservation** : verrou sur l'événement et contrainte unique en base
- Billet avec **QR code signé** (HMAC), en ligne et en PDF
- Email de confirmation à l'inscription
- Refus des événements annulés ou déjà commencés

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🛠️ Organiser

- Création d'événement avec géocodage de l'adresse
- Modification et annulation de ses événements
- Liste des inscrits et export CSV
- Scan des billets à l'entrée (une seule fois par billet)

</td>
<td width="50%" valign="top">

### 🛡️ Administrer

- Gestion des utilisateurs et de leurs rôles
- Modération des événements (modifier, supprimer)
- Authentification email + mot de passe (Better Auth), sessions et JWT
- Rôles `user` et `admin` ; tout utilisateur devient organisateur de ses événements

</td>
</tr>
</table>

---

## 🚀 Démarrer en 2 minutes

Avec [Bun](https://bun.sh) 1.3+, [Node.js](https://nodejs.org) 24 et [Docker Desktop](https://www.docker.com/products/docker-desktop/) démarré :

```bash
git clone https://github.com/RobinSartini/EventsHub.git && cd EventsHub && bun install && bun dev
```

| Service          | URL                   |
| ---------------- | --------------------- |
| 🌐 Front web     | http://localhost:5173 |
| ⚙️ API           | http://localhost:3000 |
| 📚 Documentation | http://localhost:4000 |

`bun dev` crée les fichiers `.env`, démarre PostgreSQL, applique le schéma, charge les données de démonstration (4 catégories, 30 événements) et lance le front, l'API et la documentation.

<details>
<summary><b>📋 Prérequis et installation pas à pas</b></summary>

#### Prérequis

- [Bun](https://bun.sh) 1.3 ou plus récent
- [Node.js](https://nodejs.org) 24, utilisé par le build du front (`bun run build`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) pour la base PostgreSQL locale
- Git
- Pour la carte du front : un token public Mapbox (`pk.`), gratuit sur [mapbox.com](https://account.mapbox.com/access-tokens/), à mettre dans `VITE_MAPBOX_TOKEN` de `apps/web/.env`. Sans token, la carte affiche un message et le reste du site fonctionne
- Pour l'app mobile uniquement : macOS, Xcode et [XcodeGen](https://github.com/yonaskolb/XcodeGen)

Sous Windows, désactivez la conversion des fins de ligne pour ce dépôt **avant** de travailler dessus, sinon le hook de pre-commit refuse des fichiers que vous n'avez pas modifiés :

```bash
git config core.autocrlf false
```

#### 1. Installer

```bash
git clone https://github.com/RobinSartini/EventsHub.git
cd EventsHub
bun install
```

#### 2. Lancer

Docker Desktop doit être démarré, puis :

```bash
bun dev
```

Cette commande fait tout, à chaque lancement :

1. crée `.env` (identifiants PostgreSQL et token Mapbox pour Docker), `apps/server/.env` (configuration de l'API) et `apps/web/.env` (adresse de l'API, token Mapbox) à partir de leur `.env.example` s'ils n'existent pas, ou leur ajoute les variables manquantes sans toucher aux valeurs existantes. Les valeurs par défaut fonctionnent en local ;
2. démarre PostgreSQL dans Docker (port 5432) et attend qu'il soit prêt ;
3. applique le schéma Prisma à la base ;
4. ajoute les données de démonstration (4 catégories, 30 événements) si la base ne contient aucun événement ;
5. lance le front web, l'API et la documentation.

#### 3. Devenir administrateur

Les pages et routes `/admin/*` sont réservées aux administrateurs. Pour passer votre compte admin :

1. Créez un compte depuis le front web.
2. Lancez `bun db:studio`, ouvrez la table `user`, passez le champ `role` de votre compte à `admin` et enregistrez.
3. Déconnectez-vous puis reconnectez-vous.

</details>

<details>
<summary><b>🧪 Tests et qualité</b></summary>

```bash
bun run test
bun run check
bun run check-types
```

Dans l'ordre : tous les tests, le lint et le formatage (comme le hook de pre-commit), puis le typage TypeScript. Utilisez bien `bun run test` et non `bun test`, qui lance un autre runner que Vitest.

Les tests du back simulent la base de données : Docker n'est pas nécessaire pour les lancer. Le test de contrat, lui, a besoin d'une vraie base : voir [`docs/ci.md`](docs/ci.md) pour le lancer en local.

</details>

<details>
<summary><b>🐳 Tout lancer dans Docker</b></summary>

Pour tester l'application comme en production (images construites, sans rechargement à chaud) :

| Commande               | Effet                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| `bun run docker:up`    | Construit les images, prépare la base (schéma + données de démo si vide) et lance tout   |
| `bun run docker:down`  | Arrête et supprime les conteneurs, en gardant les données                                |
| `bun run docker:reset` | Supprime conteneurs, images **et données**, puis reconstruit tout (demande confirmation) |

Le web est alors sur http://localhost:3000 et l'API sur http://localhost:3001. `bun dev` arrête automatiquement ces conteneurs, qui occupent le port 3000.

</details>

<details>
<summary><b>🗄️ Base de données</b></summary>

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

</details>

<details>
<summary><b>📱 App mobile (macOS)</b></summary>

```bash
cd apps/native
xcodegen generate
open EventsHub.xcodeproj
```

En Debug, l'app appelle la vraie API de la stack Docker (`http://localhost:3001`) : lancez `bun run docker:up` avant l'app. Pour utiliser l'API de `bun dev` ou un appareil physique, surchargez l'URL et l'origine dans `Config/Local.xcconfig`, comme l'explique [`apps/native/README.md`](apps/native/README.md).

</details>

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Clients
        WEB["🌐 Web<br/>React Router v8"]
        MOB["📱 iOS<br/>SwiftUI"]
    end

    CONTRACT{{"📜 Contrat OpenAPI<br/>contrat/openapi.yaml"}}

    subgraph Backend
        API["⚙️ API<br/>Hono sur Bun"]
        DB[("🐘 PostgreSQL<br/>Prisma")]
    end

    subgraph Externe["Services externes"]
        OSM["🗺️ OpenStreetMap<br/>tuiles et géocodage"]
        MAPBOX["🗺️ Mapbox<br/>carte web"]
        SMTP["✉️ SMTP<br/>emails"]
    end

    WEB -- "HTTP / JSON" --> API
    MOB -- "HTTP / JSON" --> API
    CONTRACT -. "décrit" .-> API
    CONTRACT -. "mock en Debug" .-> MOB
    WEB --> MAPBOX
    MOB --> OSM
    API --> DB
    API --> OSM
    API --> SMTP
```

Le **contrat OpenAPI** est la source de vérité entre les équipes : le front et le mobile s'appuient dessus, et la CI vérifie que l'API le respecte à chaque pull request.

| Couche              | Technologies                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| **Web**             | React, React Router v8, TanStack Query et Form, shadcn/ui, TailwindCSS, Mapbox GL, Zod                |
| **API**             | Hono sur Bun, Zod, Better Auth, Prisma 7, Nodemailer, pdf-lib, qrcode                                 |
| **Mobile**          | SwiftUI (`apps/native`)                                                                               |
| **Base de données** | PostgreSQL 18 (`packages/db`)                                                                         |
| **Services**        | Mapbox (carte web), OpenStreetMap (tuiles mobile et géocodage Nominatim), serveur SMTP                |
| **Outillage**       | Bun, Vite+, Vitest, Storybook, Fumadocs, Docker Compose, GitHub Actions, Schemathesis, Redocly, Trivy |

<details>
<summary><b>🧩 Dépendances du front, du back et carte des routes</b></summary>

### Dépendances du front web

```mermaid
flowchart TD
    APP["Application web"] --> RR["React Router v8<br/>routage"]
    APP --> RQ["TanStack Query<br/>appels à l'API"]
    APP --> RF["TanStack Form + Zod<br/>formulaires"]
    APP --> UI["Couche UI"]
    UI --> SHAD["shadcn/ui<br/>composants"]
    UI --> TW["TailwindCSS<br/>styles"]
    SHAD --> TW
    APP --> MAP["Mapbox GL<br/>carte des événements"]
    APP --> AUTHC["Client Better Auth<br/>session"]
```

### Dépendances du back

```mermaid
flowchart TD
    API["API Hono (Bun)"] --> ZODB["Zod<br/>validation des entrées"]
    API --> AUTH["Better Auth<br/>email + mot de passe, sessions, JWT<br/>/api/auth/*"]
    API --> PRISMA["Prisma<br/>PostgreSQL"]
    API --> ROUTES["Routes"]
    ROUTES --> EV["/events, /categories, /cities<br/>recherche, filtres, proximité, carte"]
    ROUTES --> ORG["POST · PATCH /events, /events/:id/cancel<br/>organisateur"]
    ROUTES --> FAV["/me/favorites<br/>favoris"]
    ROUTES --> REG["/events/:id/registrations, /me/registrations<br/>inscriptions, inscrits, export CSV"]
    ROUTES --> TIX["/tickets/:id<br/>billet, PDF, scan"]
    ROUTES --> ADM["/users, /admin/events<br/>administration"]
    ROUTES --> GEO["/geocode"]
    GEO -.-> OSMB["OpenStreetMap<br/>Nominatim"]
    REG -.-> MAIL["Nodemailer<br/>email de confirmation"]
```

</details>

---

## 🔒 Une pipeline qui protège le contrat

Chaque pull request et chaque push sur `dev`, `staging` et `main` passent par cinq jobs. Les trois branches sont protégées : pull request, approbation et checks verts obligatoires, push direct et suppression interdits.

```mermaid
flowchart LR
    LINT["🧹 lint<br/>contrat Redocly · vp check<br/>types · audit · Trivy"]
    TB["🧪 test-back<br/>Vitest"]
    TF["🧪 test-front<br/>Vitest"]
    CT["📜 contract<br/>Postgres + API réelle<br/>Schemathesis"]
    BUILD["📦 build<br/>web · api · docs"]
    IMG["🐳 images<br/>ghcr.io"]

    LINT --> TB --> CT --> BUILD
    LINT --> TF --> BUILD
    BUILD -- "push sur dev · staging · main" --> IMG
```

| Job          | Ce qu'il vérifie                                                                                                                                                  |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lint`       | Le contrat OpenAPI (Redocly), le lint et le formatage du code, les types TypeScript, les vulnérabilités des dépendances et des fichiers (audit, Trivy)            |
| `test-back`  | Les tests de l'API, base de données simulée                                                                                                                       |
| `test-front` | Les tests du front web                                                                                                                                            |
| `contract`   | Démarre l'API sur une vraie base PostgreSQL, puis **Schemathesis** génère des milliers de requêtes à partir du contrat : aucune 500, réponses conformes au schéma |
| `build`      | Le build du front, de l'API et de la documentation                                                                                                                |
| `images`     | Publie les images Docker sur ghcr.io, sur push uniquement                                                                                                         |

### 🧾 La preuve : un champ renommé ne passe pas

Une pull request de démonstration ([#174](https://github.com/RobinSartini/EventsHub/pull/174)) renomme `name` en `title` dans la réponse de `GET /events`, sans toucher au contrat. Elle met même à jour les tests unitaires, comme le ferait un développeur pressé : `lint`, `test-back` et `test-front` passent.

Le job `contract` échoue, `build` ne tourne pas, et GitHub refuse la fusion : « Required checks failing ».

<p align="center">
  <img src="docs/images/preuve-ci-checks-1.png" alt="La pull request #174 : contract en échec, build ignoré, fusion bloquée par les checks obligatoires" width="760" />
</p>

<p align="center">
  <img src="docs/images/preuve-ci-checks-2.png" alt="Graphe des jobs : lint, test-front et test-back verts, contract rouge, build et images ignorés" width="760" />
</p>

Le journal du job donne la cause exacte : la réponse de `GET /events` ne respecte plus le schéma `Event` du contrat.

<p align="center">
  <img src="docs/images/preuve-ci-contract.png" alt="Journal du job contract : GET /events, ST108 Response violates schema, name is a required property" width="760" />
</p>

La pull request a été fermée sans être fusionnée.

### 🐳 Images publiées

Chaque push validé sur `dev`, `staging` ou `main` publie des images taguées `<branche>` et `<branche>-<sha court>`, qui servent à déployer ou à revenir à une version précise.

| Image | Registre                                                                                                             | Commande                                                 |
| ----- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| API   | [`ghcr.io/robinsartini/eventshub-server`](https://github.com/RobinSartini/EventsHub/pkgs/container/eventshub-server) | `docker pull ghcr.io/robinsartini/eventshub-server:main` |
| Front | [`ghcr.io/robinsartini/eventshub-web`](https://github.com/RobinSartini/EventsHub/pkgs/container/eventshub-web)       | `docker pull ghcr.io/robinsartini/eventshub-web:main`    |

Le détail (variables, déploiement, rollback) est dans [`docs/ci.md`](docs/ci.md).

---

## 👥 User stories

Chaque user story a son issue sur GitHub, avec ses critères d'acceptation côté front, mobile et back. L'état ci-dessous porte sur l'API.

| ID    | User story                                            | Endpoint(s)                                                                                                            | API |
| ----- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | :-: |
| US-01 | Créer un compte, se connecter, se déconnecter         | `POST /api/auth/sign-up/email`, `POST /api/auth/sign-in/email`, `POST /api/auth/sign-out`, `GET /api/auth/get-session` | ✅  |
| US-02 | Parcourir les événements à l'accueil                  | `GET /events`                                                                                                          | ✅  |
| US-03 | _(Admin)_ Gérer les utilisateurs                      | `GET /users`, `PATCH /users/:id`                                                                                       | ✅  |
| US-04 | _(Admin)_ Modérer les événements                      | `GET /admin/events`, `PATCH /admin/events/:id`, `DELETE /admin/events/:id`                                             | ✅  |
| US-05 | Rechercher un événement par mot-clé                   | `GET /events?q=`                                                                                                       | ✅  |
| US-06 | Filtrer par catégorie, dates et ville                 | `GET /events?category=&from=&to=&city=`, `GET /categories`, `GET /cities`                                              | ✅  |
| US-07 | Consulter la fiche d'un événement                     | `GET /events/:id`                                                                                                      | ✅  |
| US-08 | Voir les événements proches de moi                    | `GET /events?lat=&lng=&radius=&sort=distance`                                                                          | ✅  |
| US-09 | Voir les événements sur une carte                     | `GET /events/map?bbox=`                                                                                                | ✅  |
| US-10 | Ajuster le rayon de recherche                         | `GET /events?radius=`                                                                                                  | ✅  |
| US-11 | Ajouter un événement aux favoris                      | `POST /me/favorites/:eventId`                                                                                          | ✅  |
| US-12 | Retirer un événement des favoris                      | `DELETE /me/favorites/:eventId`                                                                                        | ✅  |
| US-13 | Consulter mes favoris                                 | `GET /me/favorites`                                                                                                    | ✅  |
| US-14 | Créer un événement                                    | `POST /events`, `GET /categories`                                                                                      | ✅  |
| US-15 | Choisir le lieu de l'événement                        | `GET /geocode?q=`                                                                                                      | ✅  |
| US-16 | Modifier ou annuler mon événement                     | `PATCH /events/:id`, `POST /events/:id/cancel`                                                                         | ✅  |
| US-17 | Voir et exporter la liste des inscrits                | `GET /events/:id/registrations`, `GET /events/:id/registrations/export` (CSV)                                          | ✅  |
| US-18 | S'inscrire, se désinscrire, voir mes inscriptions     | `POST /events/:id/registrations`, `DELETE /registrations/:id`, `GET /me/registrations`                                 | ✅  |
| US-19 | Obtenir et faire scanner mon billet QR code           | `GET /tickets/:id`, `GET /tickets/:id/pdf`, `POST /tickets/:id/scan`                                                   | ✅  |
| US-20 | _(Système)_ Envoyer un email de confirmation          | Déclenché par `POST /events/:id/registrations`                                                                         | ✅  |
| US-21 | _(Système)_ Empêcher doublons et dépassement de quota | `POST /events/:id/registrations` (contrainte unique + verrou de capacité)                                              | ✅  |
| US-22 | Consulter mon profil                                  | `GET /me`                                                                                                              | 🚧  |

<details>
<summary><b>🗺️ Carte user story → écran → endpoint</b></summary>

Les écrans valent pour le web (React Router) et le mobile (SwiftUI).

```mermaid
flowchart LR
    subgraph FRONT["🖥️ Écrans"]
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
        S13["/me (profil)"]
    end

    subgraph BACK["⚙️ Endpoints"]
        E1["/api/auth/*"]
        E2["GET /events"]
        E3["GET /categories · /cities"]
        E4["GET /events/:id"]
        E5["GET /events?lat&lng · /events/map"]
        E6["/me/favorites"]
        E7["POST /events · PATCH /events/:id<br/>POST /events/:id/cancel"]
        E8["GET /geocode"]
        E9["GET /events/:id/registrations (+ CSV)"]
        E10["POST /events/:id/registrations<br/>DELETE /registrations/:id<br/>GET /me/registrations"]
        E11["/tickets/:id (+ pdf, scan)"]
        E12["GET · PATCH /users"]
        E13["/admin/events"]
        E14["GET /me"]
    end

    subgraph DATA["🗄️ Données et services"]
        D1[("users")]
        D2[("events")]
        D3[("categories")]
        D4[("favorites")]
        D5[("tickets")]
        OSM["OpenStreetMap"]
        MAIL["✉️ SMTP"]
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
    S10 --> E11 --> D5
    S11 --> E12 --> D1
    S12 --> E13 --> D2
    S13 --> E14 --> D1
    E10 -.-> MAIL
```

</details>

<details>
<summary><b>📖 Les user stories en détail</b></summary>

#### 🔍 Recherche d'événements

- En tant que **visiteur**, je veux rechercher un événement par mot-clé afin de trouver rapidement ce qui m'intéresse.
- En tant que **visiteur**, je veux filtrer les événements par catégorie, date et lieu afin d'affiner mes résultats.
- En tant que **visiteur**, je veux consulter la fiche détaillée d'un événement afin de décider si j'y participe.

#### 📍 Événements à proximité

- En tant qu'**utilisateur**, je veux voir les événements proches de moi afin de découvrir ce qui se passe autour de moi.
- En tant qu'**utilisateur**, je veux afficher les événements sur une carte afin de visualiser leur emplacement.
- En tant qu'**utilisateur**, je veux ajuster le rayon de recherche afin de contrôler la distance maximale.

#### ⭐ Favoris

- En tant qu'**utilisateur connecté**, je veux ajouter un événement à mes favoris afin de le retrouver plus tard.
- En tant qu'**utilisateur connecté**, je veux retirer un événement de mes favoris afin de garder une liste pertinente.
- En tant qu'**utilisateur connecté**, je veux consulter la liste de mes favoris afin d'y accéder en un clic.

#### ➕ Création et gestion d'événements

- En tant qu'**organisateur**, je veux créer un événement (titre, description, date, lieu, capacité) afin de le rendre visible.
- En tant qu'**organisateur**, je veux placer le lieu de l'événement sur une carte afin que les participants le localisent facilement.
- En tant qu'**organisateur**, je veux modifier ou annuler mon événement afin de garder les informations à jour.
- En tant qu'**organisateur**, je veux voir la liste des inscrits afin de suivre la fréquentation.

#### 🎫 Inscriptions et billets

- En tant que **participant**, je veux m'inscrire à un événement afin de réserver ma place.
- En tant que **participant**, je veux recevoir un billet avec QR code afin de l'utiliser à l'entrée.
- En tant que **participant**, je veux recevoir un email de confirmation afin d'avoir une trace de mon inscription.
- En tant que **système**, je veux empêcher les doubles réservations et le dépassement de quota afin de garantir l'intégrité des places.

#### 🛠️ Administration

- En tant qu'**administrateur**, je veux gérer les utilisateurs afin de contrôler les accès à la plateforme.
- En tant qu'**administrateur**, je veux modérer les événements (modifier, supprimer) afin de garder un catalogue de qualité.

#### 👤 Compte

- En tant que **visiteur**, je veux créer un compte et me connecter afin d'accéder aux fonctions personnalisées.
- En tant qu'**utilisateur connecté**, je veux consulter mon profil afin de voir mes informations et mes statistiques.

</details>

---

## 🛣️ Feuille de route

- [x] Recherche, filtres et catalogue d'événements
- [x] Création, modification et annulation d'événements
- [x] Événements à proximité et vue carte
- [x] Favoris
- [x] Inscriptions, quotas et billets QR code
- [x] Emails de confirmation
- [x] CI avec test de contrat et images Docker publiées
- [ ] Profil utilisateur (`GET /me`) et préférences
- [ ] Toutes les fonctionnalités de l'API branchées sur le web et l'app iOS
- [ ] Migrations Prisma pour la production

---

## 📚 Documentation

La documentation complète est servie par Fumadocs sur http://localhost:4000 avec `bun dev`.

| Document                                       | Contenu                                                                             |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| [`contrat/openapi.yaml`](contrat/openapi.yaml) | Le contrat d'API, source de vérité entre front, mobile et back                      |
| [`docs/contrat.md`](docs/contrat.md)           | Le contrat d'API : où le lire, ses conventions, comment le modifier, son historique |
| [`docs/ci.md`](docs/ci.md)                     | Ce que vérifie la CI, les images Docker, le déploiement et le rollback              |
| [`docs/test.md`](docs/test.md)                 | Lancer et écrire les tests, back, web et iOS                                        |
| [`docs/charge.md`](docs/charge.md)             | Les tests de charge : scénario, lancement et résultats                              |
| [`docs/decisions.md`](docs/decisions.md)       | Les choix techniques, leur raison et la PR qui les a introduits                     |
| [`docs/objectifs.md`](docs/objectifs.md)       | Les objectifs de l'équipe, avec leur preuve et leur responsable                     |
| [`CONTRIBUTING.md`](CONTRIBUTING.md)           | Branches, commits, pull requests et review                                          |

---

## 🗂️ Structure du projet

```text
EventsHub/
├── apps/
│   ├── web/         # Front web : React Router v8, shadcn/ui, Storybook
│   ├── server/      # API : Hono sur Bun
│   ├── native/      # App iOS : SwiftUI
│   └── fumadocs/    # Documentation
├── packages/
│   ├── auth/        # Configuration Better Auth
│   ├── db/          # Schéma Prisma, client et données de démo
│   ├── env/         # Variables d'environnement validées par Zod
│   └── config/      # Configuration TypeScript partagée
├── contrat/
│   └── openapi.yaml # Contrat d'API
├── scripts/         # Scripts de dev et de CI (test de contrat)
└── docs/            # Documentation de l'équipe
```

> Le projet a été généré avec [Better Fullstack](https://github.com/Marve10s/Better-Fullstack).

---

## 🏷️ Versionnage

- **Branches** : on part de `dev` pour chaque changement et on y revient par une PR. `dev` est ensuite promue vers `staging`, puis vers `main`.
- **Commits et titres de PR** : [Conventional Commits](https://www.conventionalcommits.org/fr/) (`feat`, `fix`, `docs`, `refactor`, `test`, `ci`…), en anglais.
- **Contrat d'API** : versionné en SemVer dans `info.version` de `contrat/openapi.yaml` (mineure pour un ajout, majeure pour un changement cassant). Historique dans [`docs/contrat.md`](docs/contrat.md).
- **Versions** : chaque mise en production sur `main` reçoit un tag (`v0.1.0`…) et une [release](https://github.com/RobinSartini/EventsHub/releases).

## 🤝 Contribuer

Les contributions sont les bienvenues. Ouvrez une _issue_ pour discuter d'un changement, puis soumettez une _pull request_ vers `dev`. Consultez le [guide de contribution](CONTRIBUTING.md) pour les conventions de branches, de commits et d'API.

## 🙏 Crédits

- Cartographie : © [Mapbox](https://www.mapbox.com/about/maps/), © les contributeurs [OpenStreetMap](https://www.openstreetmap.org/copyright)

## 📄 Licence

À définir.
