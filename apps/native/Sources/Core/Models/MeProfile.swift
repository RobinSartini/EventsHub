import Foundation

/// Profil de l'utilisateur connecté : schéma `MeProfile` de contrat/openapi.yaml
/// (champs de `User` + `city`, `publicProfile`, `stats`).
struct MeProfile: Identifiable, Equatable, Decodable, Sendable {
    let id: String
    let name: String
    let email: String
    let emailVerified: Bool
    let image: String?
    let role: UserRole
    let status: UserStatus
    let createdAt: Date
    let updatedAt: Date
    let city: String?
    let publicProfile: Bool
    let stats: ProfileStats
}

/// Enum `role` du schéma `User`.
enum UserRole: String, Equatable, Decodable, Sendable {
    case user
    case admin
}

/// Enum `status` du schéma `User`.
enum UserStatus: String, Equatable, Decodable, Sendable {
    case active
    case suspended
}

/// Schéma `ProfileStats` de contrat/openapi.yaml.
struct ProfileStats: Equatable, Decodable, Sendable {
    let outingsCount: Int
    let favoritesCount: Int
    let upcomingReservationsCount: Int
    let organizedEventsCount: Int
}
