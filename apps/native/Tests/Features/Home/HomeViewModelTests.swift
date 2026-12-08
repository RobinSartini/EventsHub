import Foundation
import Testing
@testable import EventsHub

/// Faux serveur : renvoie ce qu'on lui donne, sans réseau ni session.
private struct MockEventsAPI: EventsAPI {
    let events: [Event]
    func fetchEvents(_ query: EventsQuery) async throws -> [Event] { events }
    func fetchCategories() async throws -> [EventCategory] { [] }
    func fetchCities() async throws -> [String] { [] }
}

@MainActor
@Test func homeLoadsEventsWithoutBeingLoggedIn() async {
    // Arrange
    let expected = [
        Event(id: "1", name: "Nuit Fluo", organizerId: "org_1", startDate: Date(timeIntervalSince1970: 1_800_000_000),
              location: "Valence", capacity: 18, status: .published),
        Event(id: "2", name: "Afterwork jeux", organizerId: "org_1", startDate: Date(timeIntervalSince1970: 1_800_003_600),
              location: "Le Comptoir", capacity: nil, status: .published),
    ]
    let viewModel = HomeViewModel(api: MockEventsAPI(events: expected))

    // Act
    await viewModel.load()

    // Assert
    #expect(viewModel.events == expected)
    #expect(viewModel.error == nil)
    #expect(viewModel.isLoading == false)
}

/// API scriptée : renvoie ses résultats dans l'ordre, un par appel.
private final class ScriptedEventsAPI: EventsAPI, @unchecked Sendable {
    private var results: [Result<[Event], Error>]

    init(_ results: [Result<[Event], Error>]) { self.results = results }

    func fetchEvents(_ query: EventsQuery) async throws -> [Event] {
        guard !results.isEmpty else {
            Issue.record("fetchEvents appelé plus de fois que prévu")
            throw URLError(.unknown)
        }
        return try results.removeFirst().get()
    }

    func fetchCategories() async throws -> [EventCategory] { [] }
    func fetchCities() async throws -> [String] { [] }
}

private let nuitFluo = Event(
    id: "1", name: "Nuit Fluo", organizerId: "org_1", startDate: Date(timeIntervalSince1970: 1_800_000_000),
    location: "Valence", capacity: 18, status: .published
)

@MainActor
@Test func homeExposesErrorAndClearsEventsWhenAPIFails() async {
    // Arrange : un premier chargement réussi remplit la liste
    let offline = URLError(.notConnectedToInternet)
    let viewModel = HomeViewModel(api: ScriptedEventsAPI([.success([nuitFluo]), .failure(offline)]))
    await viewModel.load()
    #expect(viewModel.events == [nuitFluo])

    // Act : le second chargement échoue
    await viewModel.load()

    // Assert
    #expect(viewModel.error == offline.localizedDescription)
    #expect(viewModel.events.isEmpty)
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func homeClearsErrorWhenRetrySucceeds() async {
    // Arrange : un premier chargement échoue et laisse une erreur affichée
    let offline = URLError(.notConnectedToInternet)
    let viewModel = HomeViewModel(api: ScriptedEventsAPI([.failure(offline), .success([nuitFluo])]))
    await viewModel.load()
    #expect(viewModel.error == offline.localizedDescription)

    // Act : le second chargement réussit
    await viewModel.load()

    // Assert
    #expect(viewModel.error == nil)
    #expect(viewModel.events == [nuitFluo])
    #expect(viewModel.isLoading == false)
}

// MARK: - Recherche par mot-clé (US-05)

/// Verrou à ouverture unique : suspend `wait()` tant que `open()` n'a pas été appelé.
private actor Gate {
    private var isOpen = false
    private var waiters: [CheckedContinuation<Void, Never>] = []

    func wait() async {
        if isOpen { return }
        await withCheckedContinuation { waiters.append($0) }
    }

    func open() {
        isOpen = true
        waiters.forEach { $0.resume() }
        waiters = []
    }
}

/// API espionne : note chaque requête reçue et répond via `respond`.
private final class RecordingEventsAPI: EventsAPI, @unchecked Sendable {
    private let lock = NSLock()
    private var recorded: [EventsQuery] = []
    private let respond: @Sendable (EventsQuery) async throws -> [Event]
    private let categories: Result<[EventCategory], Error>
    private let cities: Result<[String], Error>

    init(
        categories: Result<[EventCategory], Error> = .success([]), cities: Result<[String], Error> = .success([]),
        respond: @escaping @Sendable (EventsQuery) async throws -> [Event]
    ) {
        self.categories = categories
        self.cities = cities
        self.respond = respond
    }

    var queries: [EventsQuery] { lock.withLock { recorded } }

    func fetchEvents(_ query: EventsQuery) async throws -> [Event] {
        lock.withLock { recorded.append(query) }
        return try await respond(query)
    }

    func fetchCategories() async throws -> [EventCategory] { try categories.get() }
    func fetchCities() async throws -> [String] { try cities.get() }
}

private let afterwork = Event(
    id: "2", name: "Afterwork jeux", organizerId: "org_1", startDate: Date(timeIntervalSince1970: 1_800_003_600),
    location: "Le Comptoir", capacity: nil, status: .published
)

@MainActor
@Test func homeSearchShowsServerResultsForTrimmedKeyword() async {
    // Arrange : le serveur ne renvoie « Afterwork jeux » que pour le mot-clé « jeux »
    let api = RecordingEventsAPI { $0.q == "jeux" ? [afterwork] : [nuitFluo, afterwork] }
    let viewModel = HomeViewModel(api: api, debounce: .zero)
    await viewModel.load()

    // Act
    await viewModel.search("  jeux ")

    // Assert
    #expect(api.queries == [EventsQuery(q: ""), EventsQuery(q: "jeux")])
    #expect(viewModel.events == [afterwork])
    #expect(viewModel.keyword == "jeux")
    #expect(viewModel.error == nil)
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func homeSearchWithEmptyKeywordReloadsUnfilteredList() async {
    // Arrange
    let api = RecordingEventsAPI { $0.q == "jeux" ? [afterwork] : [nuitFluo, afterwork] }
    let viewModel = HomeViewModel(api: api, debounce: .zero)
    await viewModel.search("jeux")

    // Act
    await viewModel.search("")

    // Assert
    #expect(api.queries.last?.queryItems.isEmpty == true)
    #expect(viewModel.events == [nuitFluo, afterwork])
    #expect(viewModel.emptyMessage == "Aucun événement")
}

@MainActor
@Test func homeSearchWithoutResultNamesTheKeyword() async {
    // Arrange
    let viewModel = HomeViewModel(api: RecordingEventsAPI { _ in [] }, debounce: .zero)

    // Act
    await viewModel.search("licorne")

    // Assert
    #expect(viewModel.events.isEmpty)
    #expect(viewModel.error == nil)
    #expect(viewModel.emptyMessage == "Aucun résultat pour « licorne »")
}

@MainActor
@Test func homeSearchFailureExposesErrorThenRetryKeepsKeyword() async {
    // Arrange : la recherche échoue une fois, puis le serveur répond
    let offline = URLError(.notConnectedToInternet)
    let scripted = ScriptedEventsAPI([.failure(offline), .success([afterwork])])
    let api = RecordingEventsAPI { try await scripted.fetchEvents($0) }
    let viewModel = HomeViewModel(api: api, debounce: .zero)

    // Act
    await viewModel.search("jeux")

    // Assert
    #expect(viewModel.error == offline.localizedDescription)
    #expect(viewModel.events.isEmpty)
    #expect(viewModel.isLoading == false)

    // Act : « Réessayer » relance la même recherche
    await viewModel.load()

    // Assert
    #expect(api.queries == [EventsQuery(q: "jeux"), EventsQuery(q: "jeux")])
    #expect(viewModel.error == nil)
    #expect(viewModel.events == [afterwork])
}

@MainActor
@Test(.timeLimit(.minutes(1))) func homeNewerSearchSupersedesSlowerOlderOne() async {
    // Arrange : la réponse de « lent » reste bloquée jusqu'à l'ouverture du verrou
    let started = Gate()
    let release = Gate()
    let api = RecordingEventsAPI { query in
        guard query.q == "lent" else { return [afterwork] }
        await started.open()
        await release.wait()
        return [nuitFluo]
    }
    let viewModel = HomeViewModel(api: api, debounce: .zero)
    let older = Task { await viewModel.search("lent") }
    await started.wait()

    // Act : une recherche plus récente aboutit avant l'ancienne
    await viewModel.search("rapide")
    await release.open()
    await older.value

    // Assert : la réponse tardive de l'ancienne recherche est ignorée
    #expect(viewModel.events == [afterwork])
    #expect(viewModel.keyword == "rapide")
    #expect(viewModel.error == nil)
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test(.timeLimit(.minutes(1))) func homeSupersededSearchFailureDoesNotReplaceNewerResults() async {
    // Arrange
    let started = Gate()
    let release = Gate()
    let api = RecordingEventsAPI { query in
        guard query.q == "lent" else { return [afterwork] }
        await started.open()
        await release.wait()
        throw URLError(.timedOut)
    }
    let viewModel = HomeViewModel(api: api, debounce: .zero)
    let older = Task { await viewModel.search("lent") }
    await started.wait()

    // Act
    await viewModel.search("rapide")
    await release.open()
    await older.value

    // Assert
    #expect(viewModel.events == [afterwork])
    #expect(viewModel.error == nil)
}

@MainActor
@Test func homeSearchCancelledDuringDebounceNeverHitsTheAPI() async {
    // Arrange : l'utilisateur tape encore, la tâche est annulée avant la fin du délai
    let api = RecordingEventsAPI { _ in [afterwork] }
    let viewModel = HomeViewModel(api: api, debounce: .seconds(60))
    let typing = Task { await viewModel.search("je") }

    // Act
    typing.cancel()
    await typing.value

    // Assert
    #expect(api.queries.isEmpty)
    #expect(viewModel.events.isEmpty)
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test(.timeLimit(.minutes(1))) func homeSearchCancelledInFlightKeepsListAndShowsNoError() async {
    // Arrange : liste déjà chargée, puis la requête de recherche en vol est annulée
    // (URLSession lève alors `URLError(.cancelled)`)
    let started = Gate()
    let release = Gate()
    let api = RecordingEventsAPI { query in
        guard query.q == "jeux" else { return [nuitFluo, afterwork] }
        await started.open()
        await release.wait()
        throw URLError(.cancelled)
    }
    let viewModel = HomeViewModel(api: api, debounce: .zero)
    await viewModel.load()
    let search = Task { await viewModel.search("jeux") }
    await started.wait()

    // Act
    search.cancel()
    await release.open()
    await search.value

    // Assert
    #expect(viewModel.events == [nuitFluo, afterwork])
    #expect(viewModel.error == nil)
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func homeCancellationErrorsAreSilentAndKeepTheList() async {
    // Arrange : un rafraîchissement interrompu remonte une erreur d'annulation
    let viewModel = HomeViewModel(api: ScriptedEventsAPI([
        .success([nuitFluo]), .failure(URLError(.cancelled)), .failure(CancellationError()),
    ]))
    await viewModel.load()

    // Act
    await viewModel.load()
    await viewModel.load()

    // Assert
    #expect(viewModel.events == [nuitFluo])
    #expect(viewModel.error == nil)
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func homeFirstSearchLoadsAtOnceWithoutDebounce() async {
    // Arrange : un délai de 60 s bloquerait le test s'il s'appliquait au premier chargement
    let api = RecordingEventsAPI { _ in [nuitFluo] }
    let viewModel = HomeViewModel(api: api, debounce: .seconds(60))

    // Act
    await viewModel.search("")

    // Assert
    #expect(api.queries == [EventsQuery(q: "")])
    #expect(viewModel.events == [nuitFluo])
}

@MainActor
@Test func homeRefreshKeepsTheKeyword() async {
    // Arrange
    let api = RecordingEventsAPI { _ in [afterwork] }
    let viewModel = HomeViewModel(api: api, debounce: .zero)
    await viewModel.search("jeux")

    // Act : tirer pour rafraîchir
    await viewModel.load()

    // Assert
    #expect(api.queries == [EventsQuery(q: "jeux"), EventsQuery(q: "jeux")])
    #expect(viewModel.keyword == "jeux")
    #expect(viewModel.events == [afterwork])
}

@MainActor
@Test func homeSearchIgnoresWhitespaceOnlyChanges() async {
    // Arrange
    let api = RecordingEventsAPI { _ in [afterwork] }
    let viewModel = HomeViewModel(api: api, debounce: .zero)
    await viewModel.search("jeux")

    // Act : seules des espaces changent
    await viewModel.search("jeux ")
    await viewModel.search("  jeux")

    // Assert : aucune requête en double
    #expect(api.queries == [EventsQuery(q: "jeux")])
    #expect(viewModel.events == [afterwork])
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func homeSearchBackToLoadedKeywordDoesNotRefetch() async {
    // Arrange : liste chargée, puis une frappe annulée pendant le délai
    let api = RecordingEventsAPI { _ in [nuitFluo] }
    let viewModel = HomeViewModel(api: api, debounce: .milliseconds(50))
    await viewModel.search("")
    let typing = Task { await viewModel.search("je") }
    await Task.yield()
    typing.cancel()
    await typing.value

    // Act : le champ est vidé avant la fin du délai
    await viewModel.search("")

    // Assert
    #expect(api.queries == [EventsQuery(q: "")])
    #expect(viewModel.keyword == "")
    #expect(viewModel.events == [nuitFluo])
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func homeEmptyMessageNamesTheKeywordActuallySent() async {
    // Arrange : mot-clé plus long que la limite du contrat
    let api = RecordingEventsAPI { _ in [] }
    let viewModel = HomeViewModel(api: api, debounce: .zero)

    // Act
    await viewModel.search(String(repeating: "a", count: 150))

    // Assert
    let sent = String(repeating: "a", count: 100)
    #expect(api.queries.last?.queryItems == [URLQueryItem(name: "q", value: sent)])
    #expect(viewModel.keyword == sent)
    #expect(viewModel.emptyMessage == "Aucun résultat pour « \(sent) »")
}

// MARK: - Filtres catégorie, dates et ville (US-06)

private let musique = EventCategory(id: "c1", name: "Musique", slug: "musique")
private let sport = EventCategory(id: "c2", name: "Sport", slug: "sport")

private let paris: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Europe/Paris")!
    return calendar
}()

private func parisDate(_ day: Int, hour: Int = 0) -> Date {
    paris.date(from: DateComponents(year: 2027, month: 1, day: day, hour: hour))!
}

private func value(_ name: String, in query: EventsQuery?) -> String? {
    query?.queryItems.first { $0.name == name }?.value
}

@MainActor
@Test func homeLoadsCategoriesAndCitiesFromTheAPI() async {
    // Arrange
    let api = RecordingEventsAPI(categories: .success([musique, sport]), cities: .success(["Lyon", "Valence"])) { _ in [] }
    let viewModel = HomeViewModel(api: api)

    // Act
    await viewModel.loadFilterOptions()

    // Assert
    #expect(viewModel.categories == [musique, sport])
    #expect(viewModel.cities == ["Lyon", "Valence"])
}

@MainActor
@Test func homeCategoriesFailureDoesNotBreakEventsNorCities() async {
    // Arrange : `GET /categories` échoue, le reste répond
    let api = RecordingEventsAPI(categories: .failure(APIError.server), cities: .success(["Lyon"])) { _ in [nuitFluo] }
    let viewModel = HomeViewModel(api: api)

    // Act
    await viewModel.loadFilterOptions()
    await viewModel.load()

    // Assert
    #expect(viewModel.categories.isEmpty)
    #expect(viewModel.cities == ["Lyon"])
    #expect(viewModel.events == [nuitFluo])
    #expect(viewModel.error == nil)
}

@MainActor
@Test func homeFilterOptionsFailureKeepsThePreviousChoices() async {
    // Arrange : un premier chargement réussi, puis un rafraîchissement hors ligne
    final class Flaky: EventsAPI, @unchecked Sendable {
        var isOffline = false
        func fetchEvents(_ query: EventsQuery) async throws -> [Event] { [] }
        func fetchCategories() async throws -> [EventCategory] {
            if isOffline { throw APIError.network }
            return [musique]
        }
        func fetchCities() async throws -> [String] {
            if isOffline { throw APIError.network }
            return ["Lyon"]
        }
    }
    let api = Flaky()
    let viewModel = HomeViewModel(api: api)
    await viewModel.loadFilterOptions()

    // Act
    api.isOffline = true
    await viewModel.loadFilterOptions()

    // Assert
    #expect(viewModel.categories == [musique])
    #expect(viewModel.cities == ["Lyon"])
}

@MainActor
@Test func homeToggleCategoryFiltersThenClears() async {
    // Arrange
    let api = RecordingEventsAPI { $0.category == "musique" ? [nuitFluo] : [nuitFluo, afterwork] }
    let viewModel = HomeViewModel(api: api, debounce: .zero)
    await viewModel.load()

    // Act : sélection
    await viewModel.toggleCategory(musique)

    // Assert
    #expect(api.queries.last?.queryItems == [URLQueryItem(name: "category", value: "musique")])
    #expect(viewModel.filters.category == musique)
    #expect(viewModel.events == [nuitFluo])

    // Act : une autre catégorie remplace la première
    await viewModel.toggleCategory(sport)

    // Assert
    #expect(value("category", in: api.queries.last) == "sport")
    #expect(viewModel.filters.category == sport)

    // Act : toucher de nouveau la catégorie active la retire
    await viewModel.toggleCategory(sport)

    // Assert
    #expect(api.queries.count == 4)
    #expect(api.queries.last?.queryItems.isEmpty == true)
    #expect(viewModel.filters.isEmpty)
    #expect(viewModel.events == [nuitFluo, afterwork])
}

@MainActor
@Test func homeFiltersCombineWithKeywordInOneRequest() async {
    // Arrange
    let api = RecordingEventsAPI { _ in [afterwork] }
    let viewModel = HomeViewModel(api: api, debounce: .zero, calendar: paris)
    await viewModel.search("jeux")

    // Act : journées choisies à une heure quelconque
    await viewModel.apply(EventFilters(category: musique, from: parisDate(10, hour: 15), to: parisDate(12, hour: 9), city: "Valence"))

    // Assert : une seule requête de plus, avec tous les paramètres
    #expect(api.queries.count == 2)
    #expect(api.queries.last?.queryItems == [
        URLQueryItem(name: "q", value: "jeux"),
        URLQueryItem(name: "category", value: "musique"),
        URLQueryItem(name: "from", value: "2027-01-10T00:00:00.000+01:00"),
        URLQueryItem(name: "to", value: "2027-01-12T23:59:59.999+01:00"),
        URLQueryItem(name: "city", value: "Valence"),
    ])
    #expect(viewModel.events == [afterwork])

    // Act : une nouvelle recherche garde les filtres
    await viewModel.search("soirée")

    // Assert
    #expect(value("q", in: api.queries.last) == "soirée")
    #expect(value("category", in: api.queries.last) == "musique")
    #expect(value("city", in: api.queries.last) == "Valence")
}

@MainActor
@Test func homeApplyingSameFiltersDoesNotRefetch() async {
    // Arrange
    let api = RecordingEventsAPI { _ in [afterwork] }
    let viewModel = HomeViewModel(api: api, debounce: .zero, calendar: paris)
    await viewModel.apply(EventFilters(from: parisDate(10, hour: 8), city: "Lyon"))

    // Act : même journée, autre heure
    await viewModel.apply(EventFilters(from: parisDate(10, hour: 20), city: "Lyon"))

    // Assert
    #expect(api.queries.count == 1)
}

/// Le contrat refuse `from` postérieur à `to` (400) : la borne haute est ramenée sur la borne basse.
@MainActor
@Test func homeInvertedDateRangeIsNeverSent() async {
    // Arrange
    let api = RecordingEventsAPI { _ in [] }
    let viewModel = HomeViewModel(api: api, debounce: .zero, calendar: paris)

    // Act
    await viewModel.apply(EventFilters(from: parisDate(12), to: parisDate(10)))

    // Assert
    #expect(value("from", in: api.queries.last) == "2027-01-12T00:00:00.000+01:00")
    #expect(value("to", in: api.queries.last) == "2027-01-12T23:59:59.999+01:00")
}

@MainActor
@Test func homeClearFiltersResetsAllButKeepsKeyword() async {
    // Arrange
    let api = RecordingEventsAPI { _ in [afterwork] }
    let viewModel = HomeViewModel(api: api, debounce: .zero, calendar: paris)
    await viewModel.search("jeux")
    await viewModel.apply(EventFilters(category: musique, from: parisDate(10), to: parisDate(12), city: "Valence"))

    // Act
    await viewModel.clearFilters()

    // Assert
    #expect(viewModel.filters.isEmpty)
    #expect(api.queries.count == 3)
    #expect(api.queries.last?.queryItems == [URLQueryItem(name: "q", value: "jeux")])

    // Act : rien à effacer, aucune requête de plus
    await viewModel.clearFilters()

    // Assert
    #expect(api.queries.count == 3)
}

@MainActor
@Test func homeEmptyMessageMentionsActiveFilters() async {
    // Arrange
    let viewModel = HomeViewModel(api: RecordingEventsAPI { _ in [] }, debounce: .zero)

    // Act
    await viewModel.toggleCategory(musique)

    // Assert
    #expect(viewModel.emptyMessage == "Aucun événement ne correspond à ces filtres")

    // Act
    await viewModel.search("licorne")

    // Assert
    #expect(viewModel.emptyMessage == "Aucun résultat pour « licorne » avec ces filtres")
}

@MainActor
@Test func homeFilterFailureExposesErrorThenRetryKeepsFilters() async {
    // Arrange
    let scripted = ScriptedEventsAPI([.failure(APIError.badRequest), .success([nuitFluo])])
    let api = RecordingEventsAPI { try await scripted.fetchEvents($0) }
    let viewModel = HomeViewModel(api: api, debounce: .zero)

    // Act
    await viewModel.apply(EventFilters(city: "Valence"))

    // Assert
    #expect(viewModel.error == APIError.badRequest.localizedDescription)
    #expect(viewModel.events.isEmpty)
    #expect(viewModel.isLoading == false)

    // Act : « Réessayer »
    await viewModel.load()

    // Assert
    #expect(api.queries.map { value("city", in: $0) } == ["Valence", "Valence"])
    #expect(viewModel.error == nil)
    #expect(viewModel.events == [nuitFluo])
}

@MainActor
@Test(.timeLimit(.minutes(1))) func homeNewerFilterSupersedesSlowerOlderResponse() async {
    // Arrange : la réponse pour « musique » reste bloquée jusqu'à l'ouverture du verrou
    let started = Gate()
    let release = Gate()
    let api = RecordingEventsAPI { query in
        guard query.category == "musique" else { return [afterwork] }
        await started.open()
        await release.wait()
        return [nuitFluo]
    }
    let viewModel = HomeViewModel(api: api, debounce: .zero)
    let older = Task { await viewModel.toggleCategory(musique) }
    await started.wait()

    // Act : un filtre plus récent aboutit avant l'ancien
    await viewModel.toggleCategory(sport)
    await release.open()
    await older.value

    // Assert : la réponse tardive est ignorée
    #expect(viewModel.events == [afterwork])
    #expect(viewModel.filters.category == sport)
    #expect(viewModel.isLoading == false)
}

/// Attente pilotée par le test : signale son entrée, puis reste suspendue jusqu'à `release`.
private func gatedSleep(entered: Gate, release: Gate) -> @Sendable (Duration) async throws -> Void {
    { _ in
        await entered.open()
        await release.wait()
        try Task.checkCancellation()
    }
}

@MainActor
@Test(.timeLimit(.minutes(1))) func homeFilterDuringDebounceSendsOneRequestWithKeywordAndFilter() async {
    // Arrange : une frappe attend la fin du délai
    let entered = Gate()
    let release = Gate()
    let api = RecordingEventsAPI { _ in [afterwork] }
    let viewModel = HomeViewModel(api: api, sleep: gatedSleep(entered: entered, release: release))
    await viewModel.search("")
    let typing = Task { await viewModel.search("jeux") }
    await entered.wait()

    // Act : un filtre est appliqué pendant l'attente
    await viewModel.toggleCategory(musique)
    await release.open()
    await typing.value

    // Assert : la frappe ne relance pas la même requête
    #expect(api.queries.count == 2)
    #expect(api.queries.last?.queryItems == [
        URLQueryItem(name: "q", value: "jeux"), URLQueryItem(name: "category", value: "musique"),
    ])
    #expect(viewModel.events == [afterwork])
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test(.timeLimit(.minutes(1))) func homeSearchStillLoadsWhenRefreshDuringDebounceIsCancelled() async {
    // Arrange : liste chargée, une frappe attend, puis un rafraîchissement lancé pendant l'attente est annulé
    let entered = Gate()
    let release = Gate()
    let scripted = ScriptedEventsAPI([.success([nuitFluo]), .failure(URLError(.cancelled)), .success([afterwork])])
    let api = RecordingEventsAPI { try await scripted.fetchEvents($0) }
    let viewModel = HomeViewModel(api: api, sleep: gatedSleep(entered: entered, release: release))
    await viewModel.search("")
    let typing = Task { await viewModel.search("jeux") }
    await entered.wait()
    await viewModel.load()

    // Act : le délai se termine
    await release.open()
    await typing.value

    // Assert : la recherche est quand même envoyée, la liste correspond au mot-clé affiché
    #expect(api.queries.map(\.q) == ["", "jeux", "jeux"])
    #expect(viewModel.keyword == "jeux")
    #expect(viewModel.events == [afterwork])
    #expect(viewModel.isLoading == false)
}
