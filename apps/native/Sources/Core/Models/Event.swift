import Foundation

/// Reflète le schéma `Event` de contrat/openapi.yaml (champs utiles à l'accueil et à la fiche).
/// Seuls `id`, `name`, `organizerId` et `startDate` sont requis par le contrat.
struct Event: Identifiable, Equatable, Decodable, Sendable {
    let id: String
    let name: String
    let organizerId: String
    let startDate: Date
    let location: String?
    let capacity: Int?
    let status: EventStatus?
    var description: String? = nil
    var categoryId: String? = nil
    var endDate: Date? = nil
    var city: String? = nil
    var priceCents: Int? = nil
    /// Présent seulement dans `GET /events/{id}` ; `null` si la capacité est illimitée.
    var remainingSeats: Int? = nil
    var isAccessible: Bool? = nil
    var isKidFriendly: Bool? = nil
    /// `null` (ou absent) quand l'événement n'a pas de coordonnées.
    var latitude: Double? = nil
    var longitude: Double? = nil

    var isCancelled: Bool { status == .cancelled }

    /// Position de l'événement, seulement si elle est complète et plausible : le serveur peut n'envoyer
    /// qu'une des deux valeurs, et (0, 0) est une position par défaut, pas un lieu.
    var coordinate: EventCoordinate? {
        guard let latitude, let longitude else { return nil }
        guard (-90...90).contains(latitude), (-180...180).contains(longitude) else { return nil }
        guard latitude != 0 || longitude != 0 else { return nil }
        return EventCoordinate(latitude: latitude, longitude: longitude)
    }
}

/// Position affichable sur une carte.
struct EventCoordinate: Equatable, Sendable {
    let latitude: Double
    let longitude: Double
}

/// Enum `status` du schéma `Event` (contrat/openapi.yaml).
enum EventStatus: String, Equatable, Decodable, Sendable {
    case published
    case cancelled
}
