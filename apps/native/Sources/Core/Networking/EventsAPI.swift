import Foundation

/// Routes publiques de l'accueil : aucun paramètre d'authentification.
protocol EventsAPI: Sendable {
    /// GET /events
    func fetchEvents(_ query: EventsQuery) async throws -> [Event]
    /// GET /categories
    func fetchCategories() async throws -> [EventCategory]
    /// GET /cities
    func fetchCities() async throws -> [String]
    /// GET /events/{id}
    func fetchEvent(id: String) async throws -> Event
}
