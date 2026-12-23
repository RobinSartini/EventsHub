# CI

Un seul workflow GitHub Actions : [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). Les runs sont visibles dans l'onglet [Actions](https://github.com/RobinSartini/EventsHub/actions/workflows/ci.yml).

## Quand elle tourne

Sur chaque pull request et chaque push vers `dev`, `staging` et `main`.

## Jobs

Les jobs s'enchaînent ainsi sur les PR comme sur les push : `lint`, puis `test-back` et `test-front` en parallèle, puis `contract` après `test-back`, puis `build` après `test-front` et `contract`. Un job en échec bloque les suivants.

| Job          | Étapes                                                                                                                                                           | Bloque si                                                                                                                                                                                                                                                                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lint`       | `vp pm audit --level high`, `trivy fs --scanners secret,misconfig`, `redocly lint contrat/openapi.yaml`, `vp check`, `vp run -r check-types`                     | une faille haute ou critique n'est pas listée dans `.trivyignore`, un secret ou une erreur de configuration est commité, le contrat est invalide, un fichier n'est pas formaté ou le lint échoue (front et back), erreur TypeScript                                                                                                            |
| `test-back`  | `vp run --filter server test`                                                                                                                                    | un test du back échoue                                                                                                                                                                                                                                                                                                                         |
| `test-front` | `vp run --filter web test`                                                                                                                                       | un test du front échoue                                                                                                                                                                                                                                                                                                                        |
| `contract`   | [`scripts/contract-test.sh`](../scripts/contract-test.sh) : base PostgreSQL (service), `prisma db push` et seed, démarrage de l'API, Schemathesis sur le contrat | une réponse ne respecte pas le contrat (champ obligatoire absent ou renommé, mauvais type) ou l'API renvoie une 5xx. Le script crée un utilisateur admin pour tester aussi les routes protégées ; `/geocode`, `POST /me/payment-methods/setup` et `POST /events/{id}/orders` sont exclus (ils appellent Nominatim et Stripe, des API externes) |
| `build`      | `vp run -r build`                                                                                                                                                | un paquet ne compile pas                                                                                                                                                                                                                                                                                                                       |

Les variables d'environnement de la CI sont factices : seul `contract` utilise une base, créée pour le job.

## Job « Docker image »

Il tourne seulement sur un push vers `dev`, `staging` ou `main`, après `build`, pour `server`, `web` et `fumadocs` :

1. construit l'image (`linux/amd64`, cache GitHub Actions) ;
2. la scanne avec Trivy : une faille haute ou critique corrigée en amont bloque la publication ;
3. la pousse sur GHCR : `ghcr.io/robinsartini/eventshub-server` et `ghcr.io/robinsartini/eventshub-web`, avec deux tags :
   - `<branche>-<sha court>` (ex. `dev-99a734e`) : fixe, sert à déployer ou revenir à une version ;
   - `<branche>` : la dernière version de la branche.

Déployer ou revenir à une version, sur une machine connectée à GHCR (`docker login ghcr.io`) :

```bash
EVENTSHUB_TAG=dev-99a734e docker compose pull server web
EVENTSHUB_TAG=dev-99a734e docker compose up -d --no-build server web
```

## Réglages du dépôt

| Nom                                                                      | Type        | Rôle                                                                                                   |
| ------------------------------------------------------------------------ | ----------- | ------------------------------------------------------------------------------------------------------ |
| `VITE_SERVER_URL_MAIN`, `VITE_SERVER_URL_STAGING`, `VITE_SERVER_URL_DEV` | variable    | URL de l'API compilée dans l'image web de la branche `main`, `staging` ou `dev` (variable de dépôt)    |
| `VITE_SERVER_URL`                                                        | variable    | URL de l'API utilisée quand la variable de la branche est absente (`http://localhost:3001` par défaut) |
| `GITHUB_TOKEN`                                                           | automatique | publication des images sur GHCR                                                                        |

## Failles acceptées

[`.trivyignore`](../.trivyignore) liste les failles jugées non exploitables chez nous. Il est lu par Trivy et par l'audit. Chaque entrée a une justification en commentaire et une date d'expiration (`exp:AAAA-MM-JJ`) : passé cette date, la CI bloque à nouveau. La bonne réponse reste de mettre à jour la dépendance ; on n'ajoute une exception que si la faille ne nous concerne pas.

## Reproduire la CI en local

```bash
bun run check
bun run check-types
bun run build
bun run test
./scripts/contract-test.sh  # avec DATABASE_URL et CORS_ORIGIN, et uv installé
```

Trivy en local, avec Docker :

```bash
docker run --rm -v "$PWD:/repo" -w /repo aquasec/trivy:0.69.3 fs --scanners secret,misconfig --severity HIGH,CRITICAL --skip-dirs node_modules .
```

## Si la CI échoue

- Ouvrez le run depuis l'onglet « Checks » de la PR et lisez l'étape en rouge.
- Un job qui échoue en quelques secondes sans aucune étape exécutée vient en général de GitHub (facturation, quota de minutes), pas du code : regardez les annotations du job.
- Après un merge sur `dev`, une PR testée avec l'ancien `dev` peut devenir rouge : « Update branch » relance la CI sur la version à jour.
