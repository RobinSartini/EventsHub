import Foundation
import Testing
@testable import EventsHub

/// Inscriptions jamais sollicitées : tout appel est une erreur du test.
struct UnusedRegistrationsAPI: RegistrationsAPI {
    func register(eventId: String) async throws -> Registration {
        Issue.record("register ne doit pas être appelé")
        throw URLError(.unknown)
    }

    func fetchMyRegistrations() async throws -> [Registration] {
        Issue.record("fetchMyRegistrations ne doit pas être appelé")
        throw URLError(.unknown)
    }
}

extension EventDetailViewModel {
    /// Fiche d'une personne non connectée : les tests du chargement n'ont pas à parler d'inscription.
    convenience init(
        eventId: String, api: EventsAPI, calendar: Calendar = .autoupdatingCurrent,
        locale: Locale = .autoupdatingCurrent, now: @escaping @Sendable () -> Date = { .now }
    ) {
        self.init(
            eventId: eventId, api: api, registrations: UnusedRegistrationsAPI(), isSignedIn: { false },
            onSessionExpired: { Issue.record("Session signalée expirée à tort") },
            calendar: calendar, locale: locale, now: now
        )
    }
}
