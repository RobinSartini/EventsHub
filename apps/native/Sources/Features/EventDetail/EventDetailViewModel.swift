import Foundation
import Observation

@MainActor
@Observable
final class EventDetailViewModel {
    enum State: Equatable {
        case loading
        case loaded(Event)
        case notFound
        case failed(String)
    }

    private(set) var state: State = .loading

    private let eventId: String
    private let api: EventsAPI

    init(eventId: String, api: EventsAPI) {
        self.eventId = eventId
        self.api = api
    }

    func load() async {
        state = .loading
        do {
            state = .loaded(try await api.fetchEvent(id: eventId))
        } catch APIError.notFound {
            state = .notFound
        } catch is CancellationError {
            return
        } catch let error as URLError where error.code == .cancelled {
            return
        } catch {
            state = .failed(error.localizedDescription)
        }
    }
}

/// Mise en forme des champs de la fiche (`priceCents` du contrat est en centimes d'euro).
enum EventDetailFormat {
    static func place(location: String?, city: String?) -> String {
        let parts = [location, city].compactMap { $0 }.filter { !$0.isEmpty }
        return parts.isEmpty ? "Lieu à venir" : parts.joined(separator: " · ")
    }

    static func capacity(capacity: Int?, remainingSeats: Int?) -> String {
        guard let capacity else { return "Places illimitées" }
        let total = "\(capacity) \(capacity > 1 ? "places" : "place")"
        guard let remainingSeats else { return total }
        guard remainingSeats > 0 else { return "\(total) · Complet" }
        return "\(total) · \(remainingSeats) \(remainingSeats > 1 ? "restantes" : "restante")"
    }

    static func price(cents: Int, locale: Locale = .current) -> String {
        guard cents > 0 else { return "Gratuit" }
        return (Decimal(cents) / 100).formatted(.currency(code: "EUR").locale(locale))
    }
}
