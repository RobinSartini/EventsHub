import Foundation

/// GET /me — authentifié par le cookie de session (401 sans session valide).
protocol ProfileAPI: Sendable {
    func fetchProfile() async throws -> MeProfile
}
