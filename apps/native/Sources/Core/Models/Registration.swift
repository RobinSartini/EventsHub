import Foundation

/// Reflète le schéma `Registration` de contrat/openapi.yaml, réduit à ce que la fiche utilise.
/// `userId`, `createdAt` et l'`event` embarqué sont ignorés : une variation de leur forme ne doit pas
/// faire passer une inscription réussie (`201`) pour un échec.
struct Registration: Identifiable, Equatable, Decodable, Sendable {
    let id: String
    let eventId: String
}
