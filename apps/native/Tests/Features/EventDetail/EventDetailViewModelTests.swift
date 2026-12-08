import Foundation
import Testing
@testable import EventsHub

/// API scriptée : renvoie ses résultats dans l'ordre, un par appel, et retient les ids demandés
/// ainsi que l'état du view model observé pendant chaque appel (`stateProbe`).
@MainActor
private final class ScriptedEventDetailAPI: EventsAPI {
    private var results: [Result<Event, Error>]
    private(set) var requestedIds: [String] = []
    private(set) var statesDuringFetch: [EventDetailViewModel.State] = []
    var stateProbe: (() -> EventDetailViewModel.State)?
    private let categories: Result<[EventCategory], Error>
    private(set) var categoriesCallCount = 0
    /// Pour chaque `fetchEvent` : `GET /categories` était-il déjà parti avant que l'événement ne réponde ?
    private(set) var categoriesStartedBeforeEventReturned: [Bool] = []
    /// `true` : `fetchCategories` reste en attente jusqu'à `releaseCategories()`.
    var holdsCategories = false
    private var categoriesGate: CheckedContinuation<Void, Never>?

    init(_ results: [Result<Event, Error>], categories: Result<[EventCategory], Error> = .success([])) {
        self.results = results
        self.categories = categories
    }

    func releaseCategories() {
        holdsCategories = false
        categoriesGate?.resume()
        categoriesGate = nil
    }

    func fetchEvents(_ query: EventsQuery) async throws -> [Event] {
        Issue.record("fetchEvents ne doit pas être appelé par la fiche")
        return []
    }

    func fetchCategories() async throws -> [EventCategory] {
        categoriesCallCount += 1
        if holdsCategories { await withCheckedContinuation { categoriesGate = $0 } }
        return try categories.get()
    }

    func fetchCities() async throws -> [String] {
        Issue.record("fetchCities ne doit pas être appelé par la fiche")
        return []
    }

    func fetchEvent(id: String) async throws -> Event {
        requestedIds.append(id)
        if let stateProbe { statesDuringFetch.append(stateProbe()) }
        // Laisse à un appel concurrent le temps de démarrer, sans jamais bloquer s'il n'y en a pas.
        var spins = 0
        while categoriesCallCount < requestedIds.count, spins < 1000 {
            await Task.yield()
            spins += 1
        }
        categoriesStartedBeforeEventReturned.append(categoriesCallCount >= requestedIds.count)
        guard !results.isEmpty else {
            Issue.record("fetchEvent appelé plus de fois que prévu")
            throw URLError(.unknown)
        }
        return try results.removeFirst().get()
    }
}

private func makeEvent(status: EventStatus?, categoryId: String? = nil) -> Event {
    Event(
        id: "e1", name: "Nuit Fluo", organizerId: "org_1", startDate: Date(timeIntervalSince1970: 1_800_000_000),
        location: "Le Comptoir", capacity: 40, status: status, description: "Soirée néon", categoryId: categoryId,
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

// MARK: - Catégorie (`GET /categories`)

private let musique = EventCategory(id: "c1", name: "Musique", slug: "musique")
private let sport = EventCategory(id: "c2", name: "Sport", slug: "sport")

@MainActor
@Test func detailResolvesCategoryNameFromCategoryId() async {
    let event = makeEvent(status: .published, categoryId: "c1")
    let api = ScriptedEventDetailAPI([.success(event)], categories: .success([sport, musique]))
    let viewModel = EventDetailViewModel(eventId: "e1", api: api)

    await viewModel.load()

    #expect(viewModel.state == .loaded(event))
    #expect(viewModel.categoryName == "Musique")
    #expect(api.categoriesCallCount == 1)
}

@MainActor
@Test func detailFetchesEventAndCategoriesConcurrently() async {
    let event = makeEvent(status: .published, categoryId: "c1")
    let api = ScriptedEventDetailAPI([.success(event)], categories: .success([musique]))

    await EventDetailViewModel(eventId: "e1", api: api).load()

    #expect(api.categoriesStartedBeforeEventReturned == [true])
}

/// La fiche s'affiche dès que l'événement répond, sans attendre des catégories lentes.
@MainActor
@Test func detailShowsEventWhileCategoriesAreStillLoading() async {
    let event = makeEvent(status: .published, categoryId: "c1")
    let api = ScriptedEventDetailAPI([.success(event)], categories: .success([musique]))
    api.holdsCategories = true
    let viewModel = EventDetailViewModel(eventId: "e1", api: api)

    let loading = Task { await viewModel.load() }
    var spins = 0
    while viewModel.state == .loading, spins < 10_000 {
        await Task.yield()
        spins += 1
    }

    #expect(viewModel.state == .loaded(event))
    #expect(viewModel.categoryName == nil)

    api.releaseCategories()
    await loading.value

    #expect(viewModel.categoryName == "Musique")
}

@MainActor
@Test func detailStaysLoadedWithoutCategoryWhenCategoriesFail() async {
    let event = makeEvent(status: .published, categoryId: "c1")
    let api = ScriptedEventDetailAPI([.success(event)], categories: .failure(APIError.server))
    let viewModel = EventDetailViewModel(eventId: "e1", api: api)

    await viewModel.load()

    #expect(viewModel.state == .loaded(event))
    #expect(viewModel.categoryName == nil)
}

@MainActor
@Test func detailOmitsCategoryWhenNoCategoryMatches() async {
    let event = makeEvent(status: .published, categoryId: "inconnue")
    let api = ScriptedEventDetailAPI([.success(event)], categories: .success([sport, musique]))
    let viewModel = EventDetailViewModel(eventId: "e1", api: api)

    await viewModel.load()

    #expect(viewModel.state == .loaded(event))
    #expect(viewModel.categoryName == nil)
}

@MainActor
@Test func detailWithoutCategoryIdOrEventIgnoresCategories() async {
    let event = makeEvent(status: .published)
    let withoutCategory = EventDetailViewModel(
        eventId: "e1", api: ScriptedEventDetailAPI([.success(event)], categories: .success([musique]))
    )
    let missing = EventDetailViewModel(
        eventId: "e1", api: ScriptedEventDetailAPI([.failure(APIError.notFound)], categories: .success([musique]))
    )

    await withoutCategory.load()
    await missing.load()

    #expect(withoutCategory.state == .loaded(event))
    #expect(withoutCategory.categoryName == nil)
    #expect(missing.state == .notFound)
    #expect(missing.categoryName == nil)
}

@MainActor
@Test func detailReloadDropsPreviousCategoryName() async {
    let api = ScriptedEventDetailAPI(
        [.success(makeEvent(status: .published, categoryId: "c1")), .failure(APIError.server)],
        categories: .success([musique])
    )
    let viewModel = EventDetailViewModel(eventId: "e1", api: api)
    await viewModel.load()
    #expect(viewModel.categoryName == "Musique")

    await viewModel.load()

    #expect(viewModel.state == .failed(APIError.server.localizedDescription))
    #expect(viewModel.categoryName == nil)
}

// MARK: - Ligne de date calculée au chargement

/// 15 janvier 2027 à 17 h, heure de Tokyo ; « maintenant » = 3 janvier 2027.
@MainActor
@Test func detailComputesDateLineOnceTheEventIsLoaded() async throws {
    var tokyo = Calendar(identifier: .gregorian)
    tokyo.timeZone = try #require(TimeZone(identifier: "Asia/Tokyo"))
    let api = ScriptedEventDetailAPI([.success(makeEvent(status: .published)), .failure(APIError.server)])
    let viewModel = EventDetailViewModel(
        eventId: "e1", api: api, calendar: tokyo, locale: Locale(identifier: "fr_FR"),
        now: { Date(timeIntervalSince1970: 1_799_000_000) }
    )
    #expect(viewModel.dateLine == nil)

    await viewModel.load()
    #expect(viewModel.dateLine == "Ven. 15 janv. · 17:00 – 20:00")

    await viewModel.load()
    #expect(viewModel.dateLine == nil)
}

@Test func priceLabelIsFreeForZeroCents() {
    #expect(EventDetailFormat.price(cents: 0) == "Gratuit")
}

@Test func priceLabelFormatsCentsAsEuros() {
    let label = EventDetailFormat.price(cents: 1250, locale: Locale(identifier: "fr_FR"))
    #expect(label == "12,50\u{a0}€")
}
