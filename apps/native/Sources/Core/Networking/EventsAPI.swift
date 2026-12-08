import Foundation

/// GET /events et GET /events/{id} — publics : aucun paramètre d'authentification.
protocol EventsAPI: Sendable {
    func fetchEvents() async throws -> [Event]
    func fetchEvent(id: String) async throws -> Event
}
