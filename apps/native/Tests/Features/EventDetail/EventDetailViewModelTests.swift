import Foundation
import Testing
@testable import EventsHub

/// API scriptée : renvoie ses résultats dans l'ordre, un par appel, et retient les ids demandés
/// ainsi que l'état du view model observé pendant chaque appel (`stateProbe`).
private final class ScriptedEventDetailAPI: EventsAPI, @unchecked Sendable {
    private var results: [Result<Event, Error>]
    private(set) var requestedIds: [String] = []
    private(set) var statesDuringFetch: [EventDetailViewModel.State] = []
    var stateProbe: (@MainActor () -> EventDetailViewModel.State)?

    init(_ results: [Result<Event, Error>]) { self.results = results }

    func fetchEvents(_ query: EventsQuery) async throws -> [Event] {
        Issue.record("fetchEvents ne doit pas être appelé par la fiche")
        return []
    }

    func fetchCategories() async throws -> [EventCategory] {
        Issue.record("fetchCategories ne doit pas être appelé par la fiche")
        return []
    }

    func fetchCities() async throws -> [String] {
        Issue.record("fetchCities ne doit pas être appelé par la fiche")
        return []
    }

    func fetchEvent(id: String) async throws -> Event {
        requestedIds.append(id)
        if let stateProbe { statesDuringFetch.append(await stateProbe()) }
        guard !results.isEmpty else {
            Issue.record("fetchEvent appelé plus de fois que prévu")
            throw URLError(.unknown)
        }
        return try results.removeFirst().get()
    }
}

private func makeEvent(status: EventStatus?) -> Event {
    Event(
        id: "e1", name: "Nuit Fluo", organizerId: "org_1", startDate: Date(timeIntervalSince1970: 1_800_000_000),
        location: "Le Comptoir", capacity: 40, status: status, description: "Soirée néon",
        endDate: Date(timeIntervalSince1970: 1_800_010_800), city: "Valence", priceCents: 1250, remainingSeats: 12
    )
}

@MainActor
private func loadedEvent(_ viewModel: EventDetailViewModel) -> Event? {
    guard case .loaded(let event) = viewModel.state else { return nil }
    return event
}

@MainActor
@Test func detailStartsInLoadingState() {
    let viewModel = EventDetailViewModel(eventId: "e1", api: ScriptedEventDetailAPI([]))
    #expect(viewModel.state == .loading)
}

@MainActor
@Test func detailLoadsRequestedEvent() async {
    let event = makeEvent(status: .published)
    let api = ScriptedEventDetailAPI([.success(event)])
    let viewModel = EventDetailViewModel(eventId: "e1", api: api)

    await viewModel.load()

    #expect(api.requestedIds == ["e1"])
    #expect(viewModel.state == .loaded(event))
    #expect(loadedEvent(viewModel)?.isCancelled == false)
}

@MainActor
@Test func detailKeepsCancelledEventLoadedAndFlagsIt() async {
    let event = makeEvent(status: .cancelled)
    let viewModel = EventDetailViewModel(eventId: "e1", api: ScriptedEventDetailAPI([.success(event)]))

    await viewModel.load()

    #expect(loadedEvent(viewModel)?.id == "e1")
    #expect(loadedEvent(viewModel)?.status == .cancelled)
    #expect(loadedEvent(viewModel)?.isCancelled == true)
}

@Test(arguments: [EventStatus.published, nil])
func eventIsNotCancelledUnlessStatusIsCancelled(status: EventStatus?) {
    #expect(makeEvent(status: status).isCancelled == false)
}

@MainActor
@Test func detailMapsNotFoundToDedicatedState() async {
    let viewModel = EventDetailViewModel(eventId: "inconnu", api: ScriptedEventDetailAPI([.failure(APIError.notFound)]))

    await viewModel.load()

    #expect(viewModel.state == .notFound)
}

@MainActor
@Test func detailMapsOtherErrorsToFailedStateWithMessage() async {
    let viewModel = EventDetailViewModel(eventId: "e1", api: ScriptedEventDetailAPI([.failure(APIError.server)]))

    await viewModel.load()

    #expect(viewModel.state == .failed(APIError.server.localizedDescription))
}

@MainActor
@Test func detailRetryAfterFailureLoadsEvent() async {
    let event = makeEvent(status: .published)
    let api = ScriptedEventDetailAPI([.failure(APIError.network), .success(event)])
    let viewModel = EventDetailViewModel(eventId: "e1", api: api)
    api.stateProbe = { viewModel.state }
    await viewModel.load()
    #expect(viewModel.state == .failed(APIError.network.localizedDescription))

    await viewModel.load()

    #expect(viewModel.state == .loaded(event))
    #expect(api.requestedIds == ["e1", "e1"])
    // Le second appel part bien de `.loading`, pas de l'erreur encore affichée.
    #expect(api.statesDuringFetch == [.loading, .loading])
}

@MainActor
@Test func detailIgnoresTaskCancellation() async {
    let viewModel = EventDetailViewModel(eventId: "e1", api: ScriptedEventDetailAPI([.failure(CancellationError())]))

    await viewModel.load()

    #expect(viewModel.state == .loading)
}

@MainActor
@Test func detailIgnoresCancelledURLRequest() async {
    let viewModel = EventDetailViewModel(eventId: "e1", api: ScriptedEventDetailAPI([.failure(URLError(.cancelled))]))

    await viewModel.load()

    #expect(viewModel.state == .loading)
}

@MainActor
@Test func detailStillFailsOnOtherURLErrors() async {
    let offline = URLError(.notConnectedToInternet)
    let viewModel = EventDetailViewModel(eventId: "e1", api: ScriptedEventDetailAPI([.failure(offline)]))

    await viewModel.load()

    #expect(viewModel.state == .failed(offline.localizedDescription))
}

@Test(arguments: [
    ("Le Comptoir", "Valence", "Le Comptoir · Valence"),
    ("Le Comptoir", nil, "Le Comptoir"),
    (nil, "Valence", "Valence"),
    ("", "Valence", "Valence"),
    (nil, nil, "Lieu à venir"),
    ("", "", "Lieu à venir"),
] as [(String?, String?, String)])
func placeLabelJoinsLocationAndCity(location: String?, city: String?, expected: String) {
    #expect(EventDetailFormat.place(location: location, city: city) == expected)
}

@Test(arguments: [
    (nil, nil, "Places illimitées"),
    (40, nil, "40 places"),
    (1, nil, "1 place"),
    (40, 12, "40 places · 12 restantes"),
    (40, 1, "40 places · 1 restante"),
    (1, 1, "1 place · 1 restante"),
    (40, 0, "40 places · Complet"),
] as [(Int?, Int?, String)])
func capacityLabelHandlesPluralAndFullEvent(capacity: Int?, remainingSeats: Int?, expected: String) {
    #expect(EventDetailFormat.capacity(capacity: capacity, remainingSeats: remainingSeats) == expected)
}

@Test func priceLabelIsFreeForZeroCents() {
    #expect(EventDetailFormat.price(cents: 0) == "Gratuit")
}

@Test func priceLabelFormatsCentsAsEuros() {
    let label = EventDetailFormat.price(cents: 1250, locale: Locale(identifier: "fr_FR"))
    #expect(label == "12,50\u{a0}€")
}
