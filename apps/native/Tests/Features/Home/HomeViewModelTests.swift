import Foundation
import Testing
@testable import EventsHub

/// Faux serveur : renvoie ce qu'on lui donne, sans réseau ni session.
private struct MockEventsAPI: EventsAPI {
    let events: [Event]
    func fetchEvents(_ query: EventsQuery) async throws -> [Event] { events }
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

    init(respond: @escaping @Sendable (EventsQuery) async throws -> [Event]) { self.respond = respond }

    var queries: [EventsQuery] { lock.withLock { recorded } }

    func fetchEvents(_ query: EventsQuery) async throws -> [Event] {
        lock.withLock { recorded.append(query) }
        return try await respond(query)
    }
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
@Test func homeNewerSearchSupersedesSlowerOlderOne() async {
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
@Test func homeSupersededSearchFailureDoesNotReplaceNewerResults() async {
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
@Test func homeSearchCancelledInFlightKeepsListAndShowsNoError() async {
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
