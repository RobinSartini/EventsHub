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

    /// Catégorie (`category`) : slug ou id.
    var category: String?
    /// Borne basse incluse sur `startDate` (`from`).
    var from: Date?
    /// Borne haute incluse sur `startDate` (`to`).
    var to: Date?
    /// Ville (`city`), insensible à la casse côté serveur.
    var city: String?
    /// Fuseau dont le décalage est écrit dans `from` et `to`.
    var timeZone: TimeZone

    init(
        q: String? = nil, category: String? = nil, from: Date? = nil, to: Date? = nil, city: String? = nil,
        timeZone: TimeZone = .current
    ) {
        self.q = q
        self.category = category
        self.from = from
        self.to = to
        self.city = city
        self.timeZone = timeZone
    }

    /// Début de la journée locale de `day`.
    static func startOfDay(_ day: Date, calendar: Calendar) -> Date {
        calendar.startOfDay(for: day)
    }

    /// Dernière milliseconde de la journée locale de `day` (`23:59:59.999`) : `to` est une borne
    /// incluse. La fin vient du calendrier pour suivre les jours de 23 h ou 25 h, y compris quand
    /// l'heure change à minuit ; la demi-milliseconde retirée évite qu'un arrondi de `Double` donne
    /// `.998` une fois tronqué à l'écriture.
    static func endOfDay(_ day: Date, calendar: Calendar) -> Date {
        let end = calendar.dateInterval(of: .day, for: day)?.end
            ?? calendar.startOfDay(for: day).addingTimeInterval(86_400)
        return end.addingTimeInterval(-0.0005)
    }

    var queryItems: [URLQueryItem] {
        // Contrat : date-heure RFC 3339 avec décalage, prise telle quelle par le serveur ; sans
        // décalage, 400. Une date seule vaudrait la journée UTC, pas la journée locale.
        let dateTime = Date.ISO8601FormatStyle(
            timeZoneSeparator: .colon, includingFractionalSeconds: true, timeZone: timeZone
        )
        let values: [(name: String, value: String?)] = [
            ("q", Self.normalizedKeyword(q)),
            ("category", category?.trimmingCharacters(in: .whitespacesAndNewlines)),
            ("from", from?.formatted(dateTime)),
            ("to", to?.formatted(dateTime)),
            ("city", city?.trimmingCharacters(in: .whitespacesAndNewlines)),
        ]
        return values.compactMap { name, value in
            guard let value, !value.isEmpty else { return nil }
            return URLQueryItem(name: name, value: value)
        }
    }
}
