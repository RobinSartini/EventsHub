import Foundation

/// GET /events — public : aucun paramètre d'authentification.
protocol EventsAPI: Sendable {
    func fetchEvents(_ query: EventsQuery) async throws -> [Event]
}
