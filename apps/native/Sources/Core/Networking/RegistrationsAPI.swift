import Foundation

/// Inscriptions de l'utilisateur connecté (cookie de session).
protocol RegistrationsAPI: Sendable {
    /// POST /events/{id}/registrations
    func register(eventId: String) async throws -> Registration
    /// GET /me/registrations
    func fetchMyRegistrations() async throws -> [Registration]
}
