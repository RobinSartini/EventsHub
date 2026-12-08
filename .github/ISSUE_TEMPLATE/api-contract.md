---
name: Proposition de changement du contrat d'API
about: Nouvel endpoint ou modification d'un endpoint existant
labels: api-contract
---

## Contrat actuel

Endpoint (méthode et chemin), paramètres, corps et réponses tels que décrits dans `contrat/openapi.yaml`, erreurs. Écrire « Aucun » pour un nouvel endpoint.

## Contrat proposé

Méthode et chemin, public ou réservé aux utilisateurs connectés (ou aux admins), paramètres et corps, réponses et erreurs possibles.

## Changement cassant ?

- [ ] Oui (délai de 48 h avant merge, consommateurs prévenus)
- [ ] Non

## Impact

- [ ] Web (`apps/web`)
- [ ] Mobile (`apps/native`)
- [ ] Base de données (`packages/db`)
- [ ] Documentation

## Consommateurs à mentionner

Mentionnez avec @ la personne qui maintient le web et celle qui maintient le mobile.
