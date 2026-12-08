import Foundation

/// Reflète le schéma `Category` de contrat/openapi.yaml (`GET /categories`).
struct EventCategory: Identifiable, Equatable, Decodable, Sendable {
    let id: String
    let name: String
    let slug: String
}
