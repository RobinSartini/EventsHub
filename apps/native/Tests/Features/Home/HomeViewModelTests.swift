import Foundation
import Testing
@testable import EventsHub

/// Faux serveur : renvoie ce qu'on lui donne, sans réseau ni session.
private struct MockEventsAPI: EventsAPI {
    let events: [Event]
    func fetchEvents(_ query: EventsQuery) async throws -> [Event] { events }
    func fetchCategories() async throws -> [EventCategory] { [] }
    func fetchCities() async throws -> [String] { [] }
    func fetchEvent(id: String) async throws -> Event { throw APIError.notFound }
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
    func fetchEvent(id: String) async throws -> Event { throw APIError.notFound }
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

/// Compte les appels reçus, à l'abri des accès concurrents.
private actor Counter {
    private var value = 0

    func next() -> Int {
        value += 1
        return value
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
    func fetchEvent(id: String) async throws -> Event { throw APIError.notFound }
}

private let afterwork = Event(
    id: "2", name: "Afterwork jeux", organizerId: "org_1", startDate: Date(timeIntervalSince1970: 1_800_003_600),
    location: "Le Comptoir", capacity: nil, status: .published
)

@MainActor
@Test func homeSearchShowsServerResultsForTrimmedKeyword() async {
    // Arrange : le serveur ne renvoie « Afterwork jeux » que pour le mot-clé « jeux »
    let api = RecordingEventsAPI { $0.q == "jeux" ? [afterwork] : [nuitFluo, afterwork] }
    let viewModel = todayViewModel(api)
    await viewModel.load()

    // Act
    await viewModel.search("  jeux ")

    // Assert
    #expect(api.queries == [todayQuery(), todayQuery(q: "jeux")])
    #expect(viewModel.events == [afterwork])
    #expect(viewModel.keyword == "jeux")
    #expect(viewModel.error == nil)
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func homeSearchWithEmptyKeywordReloadsUnfilteredList() async {
    // Arrange
    let api = RecordingEventsAPI { $0.q == "jeux" ? [afterwork] : [nuitFluo, afterwork] }
    let viewModel = todayViewModel(api)
    await viewModel.search("jeux")

    // Act
    await viewModel.search("")

    // Assert
    #expect(api.queries.last == todayQuery())
    #expect(viewModel.events == [nuitFluo, afterwork])
    #expect(viewModel.emptyMessage == "Rien de prévu aujourd'hui. Change les dates dans les filtres.")
}

@MainActor
@Test func homeSearchWithoutResultNamesTheKeyword() async {
    // Arrange
    let viewModel = HomeViewModel(api: RecordingEventsAPI { _ in [] }, debounce: .zero)

    await viewModel.clearFilters()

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
    let viewModel = todayViewModel(api)

    // Act
    await viewModel.search("jeux")

    // Assert
    #expect(viewModel.error == offline.localizedDescription)
    #expect(viewModel.events.isEmpty)
    #expect(viewModel.isLoading == false)

    // Act : « Réessayer » relance la même recherche
    await viewModel.load()

    // Assert
    #expect(api.queries == [todayQuery(q: "jeux"), todayQuery(q: "jeux")])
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
    let viewModel = todayViewModel(api, debounce: .seconds(60))

    // Act
    await viewModel.search("")

    // Assert
    #expect(api.queries == [todayQuery()])
    #expect(viewModel.events == [nuitFluo])
}

@MainActor
@Test func homeRerunningTheViewTaskWithAnUnchangedQuerySendsNoRequest() async {
    // Arrange : la liste est chargée, un second appel réseau échouerait et la viderait
    let calls = Counter()
    let api = RecordingEventsAPI { _ in
        if await calls.next() > 1 { throw URLError(.notConnectedToInternet) }
        return [nuitFluo]
    }
    let viewModel = todayViewModel(api, debounce: .seconds(60))
    await viewModel.search("")

    // Act : retour depuis la fiche, la tâche de la vue repart avec la même saisie
    await viewModel.search("")

    // Assert : aucune requête, la liste reste en place
    #expect(api.queries == [todayQuery()])
    #expect(viewModel.events == [nuitFluo])
    #expect(viewModel.error == nil)
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func homeRefreshKeepsTheKeyword() async {
    // Arrange
    let api = RecordingEventsAPI { _ in [afterwork] }
    let viewModel = todayViewModel(api)
    await viewModel.search("jeux")

    // Act : tirer pour rafraîchir
    await viewModel.load()

    // Assert
    #expect(api.queries == [todayQuery(q: "jeux"), todayQuery(q: "jeux")])
    #expect(viewModel.keyword == "jeux")
    #expect(viewModel.events == [afterwork])
}

@MainActor
@Test func homeSearchIgnoresWhitespaceOnlyChanges() async {
    // Arrange
    let api = RecordingEventsAPI { _ in [afterwork] }
    let viewModel = todayViewModel(api)
    await viewModel.search("jeux")

    // Act : seules des espaces changent
    await viewModel.search("jeux ")
    await viewModel.search("  jeux")

    // Assert : aucune requête en double
    #expect(api.queries == [todayQuery(q: "jeux")])
    #expect(viewModel.events == [afterwork])
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func homeSearchBackToLoadedKeywordDoesNotRefetch() async {
    // Arrange : liste chargée, puis une frappe annulée pendant le délai
    let api = RecordingEventsAPI { _ in [nuitFluo] }
    let viewModel = todayViewModel(api, debounce: .milliseconds(50))
    await viewModel.search("")
    let typing = Task { await viewModel.search("je") }
    await Task.yield()
    typing.cancel()
    await typing.value

    // Act : le champ est vidé avant la fin du délai
    await viewModel.search("")

    // Assert
    #expect(api.queries == [todayQuery()])
    #expect(viewModel.keyword == "")
    #expect(viewModel.events == [nuitFluo])
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func homeEmptyMessageNamesTheKeywordActuallySent() async {
    // Arrange : mot-clé plus long que la limite du contrat
    let api = RecordingEventsAPI { _ in [] }
    let viewModel = todayViewModel(api)

    // Act
    await viewModel.search(String(repeating: "a", count: 150))

    // Assert
    let sent = String(repeating: "a", count: 100)
    #expect(itemsWithoutDates(api.queries.last) == [URLQueryItem(name: "q", value: sent)])
    #expect(viewModel.keyword == sent)
    #expect(viewModel.emptyMessage == "Aucun résultat pour « \(sent) » aujourd'hui. Change les dates dans les filtres.")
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

/// Paramètres hors dates : la journée par défaut (aujourd'hui) est vérifiée à part.
private func itemsWithoutDates(_ query: EventsQuery?) -> [URLQueryItem]? {
    query?.queryItems.filter { $0.name != "from" && $0.name != "to" }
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
        func fetchEvent(id: String) async throws -> Event { throw APIError.notFound }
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
    #expect(itemsWithoutDates(api.queries.last) == [URLQueryItem(name: "category", value: "musique")])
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
    #expect(itemsWithoutDates(api.queries.last)?.isEmpty == true)
    #expect(viewModel.filters.category == nil)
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
    #expect(itemsWithoutDates(api.queries.last) == [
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
    let viewModel = HomeViewModel(
        api: api, calendar: tokyo, now: { mondayEvening }, sleep: gatedSleep(entered: entered, release: release)
    )
    await viewModel.search("")
    let typing = Task { await viewModel.search("jeux") }
    await entered.wait()
    await viewModel.load()

    // Act : le délai se termine
    await release.open()
    await typing.value

    // Assert : la recherche est quand même envoyée, la liste correspond au mot-clé affiché
    #expect(api.queries == [todayQuery(), todayQuery(q: "jeux"), todayQuery(q: "jeux")])
    #expect(viewModel.keyword == "jeux")
    #expect(viewModel.events == [afterwork])
    #expect(viewModel.isLoading == false)
}

// MARK: - Journée par défaut (#209)

private let french = Locale(identifier: "fr_FR")

private func calendar(_ timeZone: String) -> Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: timeZone)!
    return calendar
}

/// Horloge des tests : Tokyo en 2031, loin de la date et du fuseau de la machine.
private let tokyo = calendar("Asia/Tokyo")

private func december(_ day: Int, hour: Int = 0, minute: Int = 0, year: Int = 2031) -> Date {
    tokyo.date(from: DateComponents(year: year, month: 12, day: day, hour: hour, minute: minute))!
}

/// Lundi 8 décembre 2031 à 18 h 30, heure de Tokyo.
private let mondayEvening = december(8, hour: 18, minute: 30)

/// Requête de la journée par défaut pour `mondayEvening` : le 8 décembre 2031 entier, à Tokyo.
private func todayQuery(q: String = "", day: Int = 8) -> EventsQuery {
    EventsQuery(
        q: q, from: december(day), to: EventsQuery.endOfDay(december(day), calendar: tokyo), timeZone: tokyo.timeZone
    )
}

@MainActor
private func todayViewModel(_ api: EventsAPI, debounce: Duration = .zero) -> HomeViewModel {
    HomeViewModel(api: api, debounce: debounce, calendar: tokyo, locale: french, now: { mondayEvening })
}

/// Horloge réglable, lue par le modèle à chaque chargement.
private final class TestClock: @unchecked Sendable {
    private let lock = NSLock()
    private var current: Date

    init(_ now: Date) { current = now }

    var now: Date {
        get { lock.withLock { current } }
        set { lock.withLock { current = newValue } }
    }
}

@MainActor
@Test(arguments: [
    ("Europe/Paris", "2031-12-08T00:00:00.000+01:00", "2031-12-08T23:59:59.999+01:00"),
    // 23 h 59 à Los Angeles : déjà le 9 en UTC, la journée locale reste le 8.
    ("America/Los_Angeles", "2031-12-08T00:00:00.000-08:00", "2031-12-08T23:59:59.999-08:00"),
    ("Pacific/Auckland", "2031-12-08T00:00:00.000+13:00", "2031-12-08T23:59:59.999+13:00"),
])
func homeFirstLoadAsksForTheLocalDay(timeZone: String, from: String, to: String) async {
    // Arrange : une demi-minute avant minuit, heure locale
    let local = calendar(timeZone)
    let beforeMidnight = local.date(from: DateComponents(year: 2031, month: 12, day: 8, hour: 23, minute: 59, second: 30))!
    let api = RecordingEventsAPI { _ in [nuitFluo] }
    let viewModel = HomeViewModel(api: api, calendar: local, now: { beforeMidnight })

    // Act : premier chargement de l'écran
    await viewModel.search("")

    // Assert
    #expect(api.queries.map(\.queryItems) == [[URLQueryItem(name: "from", value: from), URLQueryItem(name: "to", value: to)]])
    #expect(viewModel.filters == EventFilters(from: local.startOfDay(for: beforeMidnight), to: local.startOfDay(for: beforeMidnight)))
    #expect(viewModel.events == [nuitFluo])
}

@MainActor
@Test func homeRefreshKeepsTheDefaultDay() async {
    // Arrange
    let api = RecordingEventsAPI { _ in [nuitFluo] }
    let viewModel = todayViewModel(api)
    await viewModel.search("")

    // Act : tirer pour rafraîchir
    await viewModel.load()

    // Assert
    #expect(api.queries == [todayQuery(), todayQuery()])
    #expect(value("from", in: api.queries.last) == "2031-12-08T00:00:00.000+09:00")
    #expect(value("to", in: api.queries.last) == "2031-12-08T23:59:59.999+09:00")
}

@MainActor
@Test func homeDefaultDayIsOneChipWhoseRemovalClearsBothBounds() async throws {
    // Arrange
    let api = RecordingEventsAPI { _ in [nuitFluo] }
    let viewModel = todayViewModel(api)
    await viewModel.search("")

    // Act
    let chips = viewModel.dayLabels.chips(for: viewModel.filters)

    // Assert : une seule pastille pour la journée
    #expect(chips.map(\.id) == ["day"])
    #expect(chips.map(\.label) == ["Aujourd'hui"])

    // Act : toucher la pastille
    await viewModel.apply(try #require(chips.first).remaining)

    // Assert : plus aucune borne
    #expect(viewModel.filters.isEmpty)
    #expect(api.queries.count == 2)
    #expect(api.queries.last?.queryItems.isEmpty == true)
}

@MainActor
@Test func homeClearFiltersRemovesTheDefaultDayUntilRelaunch() async {
    // Arrange
    let api = RecordingEventsAPI { _ in [] }
    let viewModel = todayViewModel(api)
    await viewModel.search("")

    // Act : « Tout effacer »
    await viewModel.clearFilters()

    // Assert : tous les événements à venir
    #expect(viewModel.filters.isEmpty)
    #expect(api.queries.last?.queryItems.isEmpty == true)
    #expect(viewModel.sectionTitle == "À venir")
    #expect(viewModel.emptyMessage == "Aucun événement")

    // Act : relance de l'app
    let relaunched = todayViewModel(api)

    // Assert
    #expect(relaunched.filters == EventFilters(from: december(8), to: december(8)))
}

@MainActor
@Test func homeSectionTitleFollowsTheDates() async {
    // Arrange
    let viewModel = todayViewModel(RecordingEventsAPI { _ in [] })

    // Assert : journée par défaut
    #expect(viewModel.sectionTitle == "Ce soir")

    // Act + Assert : une autre journée
    await viewModel.apply(EventFilters(from: december(10), to: december(10, hour: 21)))
    #expect(viewModel.sectionTitle == "Mercredi 10 décembre")

    // Act + Assert : une période
    await viewModel.apply(EventFilters(from: december(8), to: december(20)))
    #expect(viewModel.sectionTitle == "Du 8 au 20 déc.")

    // Act + Assert : aucun filtre de date
    await viewModel.apply(EventFilters(category: musique))
    #expect(viewModel.sectionTitle == "À venir")
}

@MainActor
@Test func homeEmptyMessageForTheDefaultDayPointsToTheFilters() async {
    // Arrange
    let viewModel = todayViewModel(RecordingEventsAPI { _ in [] })

    // Act
    await viewModel.search("")

    // Assert
    #expect(viewModel.events.isEmpty)
    #expect(viewModel.emptyMessage == "Rien de prévu aujourd'hui. Change les dates dans les filtres.")

    // Act : un mot-clé garde son message
    await viewModel.search("licorne")

    // Assert : la recherche reste limitée à aujourd'hui, le message le dit
    #expect(viewModel.emptyMessage == "Aucun résultat pour « licorne » aujourd'hui. Change les dates dans les filtres.")

    // Act : avec un autre filtre, le message renvoie aux filtres
    await viewModel.toggleCategory(musique)

    // Assert
    #expect(viewModel.emptyMessage == "Aucun résultat pour « licorne » avec ces filtres")

    // Act : une autre journée n'est plus « aujourd'hui »
    await viewModel.toggleCategory(musique)
    await viewModel.search("")
    await viewModel.apply(EventFilters(from: december(10), to: december(10)))

    // Assert
    #expect(viewModel.emptyMessage == "Aucun événement ne correspond à ces filtres")
}

@MainActor
@Test func homeFailedFirstLoadThenRetryKeepsTheDefaultDay() async {
    // Arrange : le premier chargement échoue
    let scripted = ScriptedEventsAPI([.failure(URLError(.notConnectedToInternet)), .success([nuitFluo])])
    let api = RecordingEventsAPI { try await scripted.fetchEvents($0) }
    let viewModel = todayViewModel(api)
    await viewModel.search("")
    #expect(viewModel.error != nil)

    // Act : « Réessayer »
    await viewModel.load()

    // Assert : les bornes de la journée sont renvoyées
    #expect(api.queries == [todayQuery(), todayQuery()])
    #expect(viewModel.events == [nuitFluo])
    #expect(viewModel.error == nil)
}

@MainActor
@Test func homeReloadAfterMidnightMovesTheUntouchedDefaultDay() async {
    // Arrange : chargé le 8 un peu avant minuit, catégorie choisie (les dates restent celles par défaut)
    let clock = TestClock(december(8, hour: 23, minute: 50))
    let api = RecordingEventsAPI { _ in [nuitFluo] }
    let viewModel = HomeViewModel(api: api, debounce: .zero, calendar: tokyo, locale: french, now: { clock.now })
    await viewModel.search("")
    await viewModel.toggleCategory(musique)
    await viewModel.toggleCategory(musique)

    // Act : tirer pour rafraîchir après minuit
    clock.now = december(9, hour: 0, minute: 10)
    await viewModel.load()

    // Assert : la journée demandée est le 9
    #expect(api.queries.last == todayQuery(day: 9))
    #expect(viewModel.filters == EventFilters(from: december(9), to: december(9)))
    #expect(viewModel.sectionTitle == "Ce soir")
    #expect(viewModel.dayLabels.chips(for: viewModel.filters).map(\.label) == ["Aujourd'hui"])
}

@MainActor
@Test func homeBecomingActiveReloadsOnlyWhenTheDayChanged() async {
    // Arrange
    let clock = TestClock(december(8, hour: 18))
    let api = RecordingEventsAPI { _ in [nuitFluo] }
    let viewModel = HomeViewModel(api: api, debounce: .zero, calendar: tokyo, locale: french, now: { clock.now })
    await viewModel.search("jeux")

    // Act : retour au premier plan le même jour
    clock.now = december(8, hour: 22)
    await viewModel.reloadIfDayChanged()

    // Assert : aucune requête de plus
    #expect(api.queries == [todayQuery(q: "jeux")])

    // Act : retour au premier plan le lendemain
    clock.now = december(9, hour: 7)
    await viewModel.reloadIfDayChanged()

    // Assert : une requête pour la nouvelle journée, mot-clé gardé
    #expect(api.queries == [todayQuery(q: "jeux"), todayQuery(q: "jeux", day: 9)])
    #expect(viewModel.filters == EventFilters(from: december(9), to: december(9)))
}

@MainActor
@Test func homeDatesChosenByTheUserNeverFollowTheClock() async {
    // Arrange : l'utilisateur choisit le 10, puis revient sur le 8 (aujourd'hui)
    let clock = TestClock(december(8, hour: 18))
    let api = RecordingEventsAPI { _ in [] }
    let viewModel = HomeViewModel(api: api, debounce: .zero, calendar: tokyo, locale: french, now: { clock.now })
    await viewModel.apply(EventFilters(from: december(10), to: december(10)))
    await viewModel.apply(EventFilters(from: december(8), to: december(8)))

    // Act : le lendemain
    clock.now = december(9, hour: 7)
    await viewModel.reloadIfDayChanged()
    await viewModel.load()

    // Assert : la journée choisie reste le 8
    #expect(api.queries.count == 3)
    #expect(api.queries.last == todayQuery())
    #expect(viewModel.sectionTitle == "Lundi 8 décembre")
}

@MainActor
@Test func homeRemovedDatesNeverComeBackWithTheClock() async {
    // Arrange : « Tout effacer »
    let clock = TestClock(december(8, hour: 18))
    let api = RecordingEventsAPI { _ in [] }
    let viewModel = HomeViewModel(api: api, debounce: .zero, calendar: tokyo, locale: french, now: { clock.now })
    await viewModel.clearFilters()

    // Act : le lendemain
    clock.now = december(9, hour: 7)
    await viewModel.reloadIfDayChanged()
    await viewModel.load()

    // Assert : toujours aucun filtre de date
    #expect(api.queries.map(\.queryItems) == [[], []])
    #expect(viewModel.filters.isEmpty)
}

// MARK: - Bornes de dates de la feuille de filtres

@Test func movingFromPastToPushesToAlong() {
    var filters = EventFilters(from: december(8), to: december(8), city: "Lyon")

    filters.moveFrom(to: december(12))

    #expect(filters == EventFilters(from: december(12), to: december(12), city: "Lyon"))
}

@Test func movingToBeforeFromPullsFromBack() {
    var filters = EventFilters(from: december(8), to: december(8))

    filters.moveTo(to: december(5))

    #expect(filters == EventFilters(from: december(5), to: december(5)))
}

@Test func movingABoundInsideTheRangeLeavesTheOtherAlone() {
    var filters = EventFilters(from: december(8), to: december(20))

    filters.moveFrom(to: december(10))
    filters.moveTo(to: december(15))
    #expect(filters == EventFilters(from: december(10), to: december(15)))

    filters.moveFrom(to: nil)
    #expect(filters == EventFilters(to: december(15)))
    filters.moveTo(to: nil)
    filters.moveFrom(to: december(25))
    #expect(filters == EventFilters(from: december(25)))
}
