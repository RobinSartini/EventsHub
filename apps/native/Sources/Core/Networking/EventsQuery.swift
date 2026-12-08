import Foundation

/// Paramètres de requête de `GET /events` (contrat/openapi.yaml).
struct EventsQuery: Equatable, Sendable {
    /// Longueur maximale de `q` acceptée par le contrat, comptée par le serveur en unités UTF-16.
    static let maxKeywordLength = 100

    /// Mot-clé tel qu'il est envoyé : sans espaces autour, coupé à la limite du contrat sans
    /// scinder un caractère. Vide = pas de recherche.
    static func normalizedKeyword(_ raw: String?) -> String {
        var keyword = ""
        var length = 0
        for character in (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines) {
            length += character.utf16.count
            guard length <= maxKeywordLength else { break }
            keyword.append(character)
        }
        return keyword.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// Mot-clé de recherche (`q`). Vide ou absent : paramètre omis.
    var q: String?

    init(q: String? = nil) {
        self.q = q
    }

    var queryItems: [URLQueryItem] {
        let keyword = Self.normalizedKeyword(q)
        guard !keyword.isEmpty else { return [] }
        return [URLQueryItem(name: "q", value: keyword)]
    }
}
