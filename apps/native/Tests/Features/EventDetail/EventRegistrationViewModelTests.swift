import Foundation
import Testing
@testable import EventsHub

/// Événements renvoyés dans l'ordre, un par `fetchEvent`.
@MainActor
private final class QueuedEventsAPI: EventsAPI {
    private var events: [Result<Event, Error>]
    private(set) var eventCallCount = 0

    init(_ events: [Result<Event, Error>]) { self.events = events }

    func fetchEvents(_ query: EventsQuery) async throws -> [Event] { [] }
    func fetchCategories() async throws -> [EventCategory] { [] }
    func fetchCities() async throws -> [String] { [] }

    func fetchEvent(id: String) async throws -> Event {
        eventCallCount += 1
        guard !events.isEmpty else {
            Issue.record("fetchEvent appelé plus de fois que prévu")
            throw URLError(.unknown)
        }
        return try events.removeFirst().get()
    }
}

/// Inscriptions scriptées : résultats dans l'ordre, appels comptés, réponses retenables par une porte.
@MainActor
private final class ScriptedRegistrationsAPI: RegistrationsAPI {
    private var registerResults: [Result<Registration, Error>]
    private var mine: [Result<[Registration], Error>]
    private(set) var registeredEventIds: [String] = []
    private(set) var mineCallCount = 0
    /// Message affiché par le view model au moment où chaque `POST` part.
    private(set) var messagesDuringRegister: [String?] = []
    var messageProbe: (() -> String?)?
    /// `true` : la réponse attend `release…()`, ou l'annulation de la tâche comme une vraie requête.
    var holdsRegister = false
    var holdsMine = false

    init(register: [Result<Registration, Error>] = [], mine: [Result<[Registration], Error>] = [.success([])]) {
        self.registerResults = register
        self.mine = mine
    }

    func releaseRegister() { holdsRegister = false }
    func releaseMine() { holdsMine = false }

    private func hold(while isHeld: () -> Bool) async throws {
        while isHeld() {
            try Task.checkCancellation()
            await Task.yield()
        }
    }

    func register(eventId: String) async throws -> Registration {
        registeredEventIds.append(eventId)
        if let messageProbe { messagesDuringRegister.append(messageProbe()) }
        try await hold { holdsRegister }
        guard !registerResults.isEmpty else {
            Issue.record("register appelé plus de fois que prévu")
            throw URLError(.unknown)
        }
        return try registerResults.removeFirst().get()
    }

    func fetchMyRegistrations() async throws -> [Registration] {
        mineCallCount += 1
        try await hold { holdsMine }
        guard !mine.isEmpty else {
            Issue.record("fetchMyRegistrations appelé plus de fois que prévu")
            throw URLError(.unknown)
        }
        return try mine.removeFirst().get()
    }
}

/// Horloge réglable : l'heure peut avancer entre l'affichage et l'appui.
private final class TestClock: @unchecked Sendable {
    private let lock = NSLock()
    private var date: Date

    init(_ date: Date) { self.date = date }

    var now: Date {
        get { lock.withLock { date } }
        set { lock.withLock { date = newValue } }
    }
}

@MainActor
private final class SessionExpiry {
    private(set) var count = 0
    func record() { count += 1 }
}

/// « Maintenant » précède le début de l'événement (1 800 000 000).
private let beforeStart = Date(timeIntervalSince1970: 1_799_000_000)
private let created = Registration(id: "r1", eventId: "e1")

private func makeEvent(remainingSeats: Int? = 12, status: EventStatus? = .published) -> Event {
    Event(
        id: "e1", name: "Nuit Fluo", organizerId: "org_1", startDate: Date(timeIntervalSince1970: 1_800_000_000),
        location: "Le Comptoir", capacity: 40, status: status, priceCents: 1250, remainingSeats: remainingSeats
    )
}

@MainActor
private func makeViewModel(
    events: QueuedEventsAPI, registrations: ScriptedRegistrationsAPI, isSignedIn: Bool = true,
    expiry: SessionExpiry = SessionExpiry(), clock: TestClock = TestClock(beforeStart)
) -> EventDetailViewModel {
    EventDetailViewModel(
        eventId: "e1", api: events, registrations: registrations, isSignedIn: { isSignedIn },
        onSessionExpired: { expiry.record() }, now: { clock.now }
    )
}

@MainActor
private func waitUntil(_ condition: () -> Bool) async {
    var spins = 0
    while !condition(), spins < 10_000 {
        await Task.yield()
        spins += 1
    }
}

// MARK: - Chargement

@MainActor
@Test func signedInUserSeesABookableButtonOnceLoaded() async {
    let registrations = ScriptedRegistrationsAPI()
    let viewModel = makeViewModel(events: QueuedEventsAPI([.success(makeEvent())]), registrations: registrations)
    #expect(viewModel.registrationButton == nil)

    await viewModel.load()

    #expect(viewModel.registrationButton == .bookable)
    #expect(registrations.mineCallCount == 1)
}

@MainActor
@Test func loadDetectsAnExistingRegistrationForThisEvent() async {
    let mine = [Registration(id: "r0", eventId: "autre"), Registration(id: "r1", eventId: "e1")]
    let viewModel = makeViewModel(
        events: QueuedEventsAPI([.success(makeEvent())]), registrations: ScriptedRegistrationsAPI(mine: [.success(mine)])
    )

    await viewModel.load()

    #expect(viewModel.isRegistered)
    #expect(viewModel.registrationButton == .registered)
    // Déjà inscrit avant d'ouvrir la fiche : rien à confirmer.
    #expect(viewModel.registrationConfirmed == false)
}

@MainActor
@Test func registrationsForOtherEventsLeaveTheButtonBookable() async {
    let mine = [Registration(id: "r0", eventId: "autre")]
    let viewModel = makeViewModel(
        events: QueuedEventsAPI([.success(makeEvent())]), registrations: ScriptedRegistrationsAPI(mine: [.success(mine)])
    )

    await viewModel.load()

    #expect(viewModel.isRegistered == false)
    #expect(viewModel.registrationButton == .bookable)
}

/// Un échec de `GET /me/registrations` (401 compris) ne touche ni la fiche ni la session.
@MainActor
@Test(arguments: [APIError.unauthorized, .server, .network])
func registrationsFetchFailureLeavesTheScreenUntouched(error: APIError) async {
    let event = makeEvent()
    let expiry = SessionExpiry()
    let viewModel = makeViewModel(
        events: QueuedEventsAPI([.success(event)]), registrations: ScriptedRegistrationsAPI(mine: [.failure(error)]),
        expiry: expiry
    )

    await viewModel.load()

    #expect(viewModel.state == .loaded(event))
    #expect(viewModel.registrationButton == .bookable)
    #expect(viewModel.registrationMessage == nil)
    #expect(expiry.count == 0)
}

/// La fiche s'affiche dès que l'événement répond, sans attendre des inscriptions lentes.
@MainActor
@Test func slowRegistrationsDoNotDelayTheScreen() async {
    let event = makeEvent()
    let registrations = ScriptedRegistrationsAPI(mine: [.success([created])])
    registrations.holdsMine = true
    let viewModel = makeViewModel(events: QueuedEventsAPI([.success(event)]), registrations: registrations)

    let loading = Task { await viewModel.load() }
    await waitUntil { viewModel.state != .loading }

    #expect(viewModel.state == .loaded(event))
    #expect(viewModel.registrationButton == .bookable)

    registrations.releaseMine()
    await loading.value

    #expect(viewModel.registrationButton == .registered)
}

// MARK: - Non connecté

@MainActor
@Test func signedOutUserNeverReachesTheRegistrationsAPI() async {
    let registrations = ScriptedRegistrationsAPI(register: [.success(created)])
    let viewModel = makeViewModel(
        events: QueuedEventsAPI([.success(makeEvent())]), registrations: registrations, isSignedIn: false
    )

    await viewModel.load()
    #expect(viewModel.registrationButton == .signedOut)

    await viewModel.register()

    #expect(registrations.registeredEventIds.isEmpty)
    #expect(registrations.mineCallCount == 0)
    #expect(viewModel.isRegistered == false)
    #expect(viewModel.registrationButton == .signedOut)
}

// MARK: - Inscription

@MainActor
@Test func registerPostsOnceThenShowsRegisteredAndRefreshesSeats() async {
    let refreshed = makeEvent(remainingSeats: 11)
    let events = QueuedEventsAPI([.success(makeEvent(remainingSeats: 12)), .success(refreshed)])
    let registrations = ScriptedRegistrationsAPI(register: [.success(created)])
    let expiry = SessionExpiry()
    let viewModel = makeViewModel(events: events, registrations: registrations, expiry: expiry)
    await viewModel.load()

    await viewModel.register()

    #expect(registrations.registeredEventIds == ["e1"])
    #expect(viewModel.isRegistered)
    #expect(viewModel.registrationButton == .registered)
    #expect(viewModel.registrationMessage == nil)
    #expect(viewModel.registrationConfirmed)
    #expect(viewModel.state == .loaded(refreshed))
    #expect(events.eventCallCount == 2)
    #expect(expiry.count == 0)
}

@MainActor
@Test func failedReloadAfterRegisteringKeepsTheRegisteredState() async {
    let event = makeEvent()
    let events = QueuedEventsAPI([.success(event), .failure(APIError.network)])
    let viewModel = makeViewModel(events: events, registrations: ScriptedRegistrationsAPI(register: [.success(created)]))
    await viewModel.load()

    await viewModel.register()

    #expect(events.eventCallCount == 2)
    #expect(viewModel.state == .loaded(event))
    #expect(viewModel.registrationButton == .registered)
    #expect(viewModel.registrationMessage == nil)
}

@MainActor
@Test func unauthorizedRegisterReportsTheExpiredSessionWithoutRegistering() async {
    let event = makeEvent()
    let events = QueuedEventsAPI([.success(event)])
    let registrations = ScriptedRegistrationsAPI(register: [.failure(APIError.unauthorized)])
    let expiry = SessionExpiry()
    let viewModel = makeViewModel(events: events, registrations: registrations, expiry: expiry)
    await viewModel.load()

    await viewModel.register()

    #expect(registrations.registeredEventIds == ["e1"])
    #expect(expiry.count == 1)
    #expect(viewModel.isRegistered == false)
    #expect(viewModel.isRegistering == false)
    #expect(viewModel.registrationMessage == nil)
    #expect(viewModel.state == .loaded(event))
}

/// 409 expliqué par l'événement rechargé : le bouton « Complet » suffit, pas de message.
@MainActor
@Test func conflictExplainedByAFullEventShowsFullWithoutMessage() async {
    let full = makeEvent(remainingSeats: 0)
    let events = QueuedEventsAPI([.success(makeEvent(remainingSeats: 1)), .success(full)])
    let registrations = ScriptedRegistrationsAPI(register: [.failure(APIError.conflict)], mine: [.success([]), .success([])])
    let viewModel = makeViewModel(events: events, registrations: registrations)
    await viewModel.load()

    await viewModel.register()

    #expect(viewModel.state == .loaded(full))
    #expect(viewModel.registrationButton == .full)
    #expect(viewModel.registrationMessage == nil)
    #expect(viewModel.isRegistered == false)
}

/// 409 expliqué par mes inscriptions rechargées : l'utilisateur était déjà inscrit.
@MainActor
@Test func conflictExplainedByAnExistingRegistrationShowsRegistered() async {
    let events = QueuedEventsAPI([.success(makeEvent()), .success(makeEvent())])
    let registrations = ScriptedRegistrationsAPI(
        register: [.failure(APIError.conflict)], mine: [.failure(APIError.server), .success([created])]
    )
    let viewModel = makeViewModel(events: events, registrations: registrations)
    await viewModel.load()
    #expect(viewModel.registrationButton == .bookable)

    await viewModel.register()

    #expect(registrations.mineCallCount == 2)
    #expect(viewModel.registrationButton == .registered)
    #expect(viewModel.registrationMessage == nil)
    #expect(viewModel.registrationConfirmed == false)
}

@MainActor
@Test func unexplainedConflictShowsAMessageAndKeepsTheButtonBookable() async {
    let events = QueuedEventsAPI([.success(makeEvent()), .success(makeEvent())])
    let registrations = ScriptedRegistrationsAPI(register: [.failure(APIError.conflict)], mine: [.success([]), .success([])])
    let viewModel = makeViewModel(events: events, registrations: registrations)
    await viewModel.load()

    await viewModel.register()

    #expect(events.eventCallCount == 2)
    #expect(registrations.mineCallCount == 2)
    #expect(viewModel.registrationMessage == "Réservation impossible pour cet événement.")
    #expect(viewModel.registrationButton == .bookable)
    #expect(viewModel.isRegistered == false)
}

@MainActor
@Test func notFoundRegisterSwitchesTheScreenToNotFound() async {
    let registrations = ScriptedRegistrationsAPI(register: [.failure(APIError.notFound)])
    let viewModel = makeViewModel(events: QueuedEventsAPI([.success(makeEvent())]), registrations: registrations)
    await viewModel.load()

    await viewModel.register()

    #expect(viewModel.state == .notFound)
    #expect(viewModel.registrationButton == nil)
    #expect(viewModel.registrationMessage == nil)
    #expect(viewModel.isRegistered == false)
    #expect(viewModel.isRegistering == false)
}

@MainActor
@Test func networkFailureAsksToCheckTheConnectionAndReenablesTheButton() async {
    let viewModel = makeViewModel(
        events: QueuedEventsAPI([.success(makeEvent())]),
        registrations: ScriptedRegistrationsAPI(register: [.failure(APIError.network)])
    )
    await viewModel.load()

    await viewModel.register()

    #expect(viewModel.registrationMessage == "Réservation impossible. Vérifie ta connexion et réessaie.")
    #expect(viewModel.registrationButton == .bookable)
    #expect(viewModel.isRegistered == false)
    #expect(viewModel.registrationConfirmed == false)
}

/// Hors réseau, la connexion n'est pas en cause : 403 (compte suspendu), 500, 400…
@MainActor
@Test(arguments: [APIError.forbidden, .server, .badRequest, .unprocessable, .invalidURL])
func otherRegisterFailuresAskToRetryLaterAndReenableTheButton(error: APIError) async {
    let expiry = SessionExpiry()
    let viewModel = makeViewModel(
        events: QueuedEventsAPI([.success(makeEvent())]),
        registrations: ScriptedRegistrationsAPI(register: [.failure(error)]), expiry: expiry
    )
    await viewModel.load()

    await viewModel.register()

    #expect(viewModel.registrationMessage == "Réservation impossible pour le moment. Réessaie plus tard.")
    #expect(viewModel.registrationButton == .bookable)
    #expect(viewModel.isRegistered == false)
    #expect(expiry.count == 0)
}

/// Réponse 2xx illisible : l'inscription existe sans doute, mes inscriptions tranchent.
@MainActor
@Test func unreadableSuccessConfirmedByMyRegistrationsShowsRegistered() async {
    let refreshed = makeEvent(remainingSeats: 11)
    let events = QueuedEventsAPI([.success(makeEvent()), .success(refreshed)])
    let registrations = ScriptedRegistrationsAPI(
        register: [.failure(APIError.decoding)], mine: [.success([]), .success([created])]
    )
    let viewModel = makeViewModel(events: events, registrations: registrations)
    await viewModel.load()

    await viewModel.register()

    #expect(registrations.mineCallCount == 2)
    #expect(viewModel.registrationButton == .registered)
    #expect(viewModel.registrationConfirmed)
    #expect(viewModel.registrationMessage == nil)
    #expect(viewModel.state == .loaded(refreshed))
}

@MainActor
@Test(arguments: [Result<[Registration], APIError>.success([]), .failure(.server)])
func unreadableSuccessNotConfirmedAsksToRetryLater(mine: Result<[Registration], APIError>) async {
    let registrations = ScriptedRegistrationsAPI(
        register: [.failure(APIError.decoding)], mine: [.success([]), mine.mapError { $0 }]
    )
    let viewModel = makeViewModel(events: QueuedEventsAPI([.success(makeEvent())]), registrations: registrations)
    await viewModel.load()

    await viewModel.register()

    #expect(registrations.mineCallCount == 2)
    #expect(viewModel.registrationMessage == "Réservation impossible pour le moment. Réessaie plus tard.")
    #expect(viewModel.registrationButton == .bookable)
    #expect(viewModel.registrationConfirmed == false)
}

@MainActor
@Test func nextAttemptClearsTheMessageBeforeSending() async {
    let events = QueuedEventsAPI([.success(makeEvent()), .success(makeEvent(remainingSeats: 11))])
    let registrations = ScriptedRegistrationsAPI(register: [.failure(APIError.network), .success(created)])
    let viewModel = makeViewModel(events: events, registrations: registrations)
    registrations.messageProbe = { viewModel.registrationMessage }
    await viewModel.load()
    await viewModel.register()
    #expect(viewModel.registrationMessage != nil)

    await viewModel.register()

    #expect(registrations.messagesDuringRegister == [nil, nil])
    #expect(viewModel.registrationMessage == nil)
    #expect(viewModel.registrationButton == .registered)
}

/// Si le second appui partait, il resterait retenu comme le premier : le test échoue, sans attendre indéfiniment.
@MainActor
@Test(.timeLimit(.minutes(1)))
func secondTapWhileSendingDoesNotPostAgain() async {
    let events = QueuedEventsAPI([.success(makeEvent()), .success(makeEvent(remainingSeats: 11))])
    let registrations = ScriptedRegistrationsAPI(register: [.success(created)])
    registrations.holdsRegister = true
    let viewModel = makeViewModel(events: events, registrations: registrations)
    await viewModel.load()

    let first = Task { await viewModel.register() }
    await waitUntil { !registrations.registeredEventIds.isEmpty }
    #expect(viewModel.registrationButton == .sending)

    var secondTapReturned = false
    let second = Task {
        await viewModel.register()
        secondTapReturned = true
    }
    await waitUntil { secondTapReturned }
    #expect(secondTapReturned)
    #expect(registrations.registeredEventIds == ["e1"])

    registrations.releaseRegister()
    await first.value
    await second.value

    #expect(registrations.registeredEventIds == ["e1"])
    #expect(viewModel.registrationButton == .registered)
}

/// Une liste lue avant l'inscription, arrivée après, n'efface pas « Réservé ».
@MainActor
@Test func staleRegistrationsListDoesNotUndoAFreshRegistration() async {
    let events = QueuedEventsAPI([.success(makeEvent()), .success(makeEvent(remainingSeats: 11))])
    let registrations = ScriptedRegistrationsAPI(register: [.success(created)], mine: [.success([])])
    registrations.holdsMine = true
    let viewModel = makeViewModel(events: events, registrations: registrations)
    let loading = Task { await viewModel.load() }
    await waitUntil { viewModel.state != .loading }

    await viewModel.register()
    registrations.releaseMine()
    await loading.value

    #expect(viewModel.registrationButton == .registered)
}

// MARK: - Relecture à froid

/// Fiche ouverte avant le début, appui après : l'appui part quand même, le 409 et le rechargement expliquent.
@MainActor
@Test func tapAfterTheEventStartedStillPostsAndEndsOnStarted() async {
    let clock = TestClock(beforeStart)
    let events = QueuedEventsAPI([.success(makeEvent()), .success(makeEvent())])
    let registrations = ScriptedRegistrationsAPI(register: [.failure(APIError.conflict)], mine: [.success([]), .success([])])
    let viewModel = makeViewModel(events: events, registrations: registrations, clock: clock)
    await viewModel.load()
    #expect(viewModel.registrationButton == .bookable)

    clock.now = Date(timeIntervalSince1970: 1_800_000_060)
    await viewModel.register()

    #expect(registrations.registeredEventIds == ["e1"])
    #expect(viewModel.registrationButton == .started)
    #expect(viewModel.registrationMessage == nil)
}

/// L'heure n'est relue qu'aux moments où l'état observé change, pas à chaque lecture du bouton.
@MainActor
@Test func buttonKeepsTheTimeOfTheLastRefreshUntilTheNextOne() async {
    let clock = TestClock(beforeStart)
    let events = QueuedEventsAPI([.success(makeEvent()), .success(makeEvent())])
    let viewModel = makeViewModel(events: events, registrations: ScriptedRegistrationsAPI(mine: [.success([]), .success([])]), clock: clock)
    await viewModel.load()

    clock.now = Date(timeIntervalSince1970: 1_800_000_060)
    #expect(viewModel.registrationButton == .bookable)

    await viewModel.load()
    #expect(viewModel.registrationButton == .started)
}

@MainActor
@Test func conflictExplainedByANowCancelledEventRemovesTheButtonWithoutMessage() async {
    let cancelled = makeEvent(status: .cancelled)
    let events = QueuedEventsAPI([.success(makeEvent()), .success(cancelled)])
    let registrations = ScriptedRegistrationsAPI(register: [.failure(APIError.conflict)], mine: [.success([]), .success([])])
    let viewModel = makeViewModel(events: events, registrations: registrations)
    await viewModel.load()

    await viewModel.register()

    #expect(viewModel.state == .loaded(cancelled))
    #expect(viewModel.registrationButton == nil)
    #expect(viewModel.registrationMessage == nil)
}

@MainActor
@Test func conflictWithBothReloadsFailingShowsAMessageAndReenablesTheButton() async {
    let event = makeEvent()
    let events = QueuedEventsAPI([.success(event), .failure(APIError.network)])
    let registrations = ScriptedRegistrationsAPI(
        register: [.failure(APIError.conflict)], mine: [.success([]), .failure(APIError.network)]
    )
    let viewModel = makeViewModel(events: events, registrations: registrations)
    await viewModel.load()

    await viewModel.register()

    #expect(events.eventCallCount == 2)
    #expect(registrations.mineCallCount == 2)
    #expect(viewModel.state == .loaded(event))
    #expect(viewModel.registrationMessage == "Réservation impossible pour cet événement.")
    #expect(viewModel.registrationButton == .bookable)
    #expect(viewModel.isRegistering == false)
}

/// Le rechargement de l'événement échoue, mais l'heure relue après le 409 suffit à l'expliquer.
@MainActor
@Test func conflictAfterTheStartIsExplainedEvenWhenTheEventReloadFails() async {
    let clock = TestClock(beforeStart)
    let event = makeEvent()
    let events = QueuedEventsAPI([.success(event), .failure(APIError.network)])
    let registrations = ScriptedRegistrationsAPI(register: [.failure(APIError.conflict)], mine: [.success([]), .success([])])
    let viewModel = makeViewModel(events: events, registrations: registrations, clock: clock)
    await viewModel.load()

    clock.now = Date(timeIntervalSince1970: 1_800_000_060)
    await viewModel.register()

    #expect(events.eventCallCount == 2)
    #expect(viewModel.state == .loaded(event))
    #expect(viewModel.registrationButton == .started)
    #expect(viewModel.registrationMessage == nil)
}

@MainActor
@Test func reloadClearsTheRegistrationMessage() async {
    let events = QueuedEventsAPI([.success(makeEvent()), .success(makeEvent())])
    let registrations = ScriptedRegistrationsAPI(register: [.failure(APIError.network)], mine: [.success([]), .success([])])
    let viewModel = makeViewModel(events: events, registrations: registrations)
    await viewModel.load()
    await viewModel.register()
    #expect(viewModel.registrationMessage != nil)

    await viewModel.load()

    #expect(viewModel.registrationMessage == nil)
}

/// Une erreur de l'événement n'attend pas des inscriptions lentes : leur requête est annulée.
@MainActor
@Test(.timeLimit(.minutes(1)))
func eventErrorDoesNotWaitForSlowRegistrations() async {
    let registrations = ScriptedRegistrationsAPI(mine: [.success([created])])
    registrations.holdsMine = true
    let viewModel = makeViewModel(events: QueuedEventsAPI([.failure(APIError.notFound)]), registrations: registrations)

    await viewModel.load()

    #expect(viewModel.state == .notFound)
    #expect(registrations.holdsMine)
    #expect(viewModel.isRegistered == false)
}

// MARK: - Branchement sur la session (`AuthStore`)

private let alice = AuthUser(id: "u1", name: "Alice", email: "alice@example.com")

/// Faux serveur d'auth : session fixée, déconnexions comptées.
private final class FakeAuthAPI: AuthAPI, @unchecked Sendable {
    private let lock = NSLock()
    private let session: AuthUser?
    private var signOuts = 0

    init(session: AuthUser?) { self.session = session }

    var signOutCount: Int { lock.withLock { signOuts } }

    func signUp(name: String, email: String, password: String) async throws -> AuthUser { alice }
    func signIn(email: String, password: String) async throws -> AuthUser { alice }
    func signOut() async throws { lock.withLock { signOuts += 1 } }
    func currentSession() async throws -> AuthUser? { session }
}

@MainActor
@Test func authStoreIsSignedInOnlyInTheSignedInState() async {
    let unknown = AuthStore(api: FakeAuthAPI(session: alice))
    #expect(unknown.state == .unknown)
    #expect(unknown.isSignedIn == false)

    let signedOut = AuthStore(api: FakeAuthAPI(session: nil))
    await signedOut.restore()
    #expect(signedOut.state == .signedOut)
    #expect(signedOut.isSignedIn == false)

    let signedIn = AuthStore(api: FakeAuthAPI(session: alice))
    await signedIn.restore()
    #expect(signedIn.state == .signedIn(alice))
    #expect(signedIn.isSignedIn)
}

@MainActor
@Test func detailBuiltFromTheStoreReadsTheSessionLive() async {
    let auth = AuthStore(api: FakeAuthAPI(session: alice))
    await auth.restore()
    let registrations = ScriptedRegistrationsAPI(register: [.success(created)])
    let viewModel = EventDetailViewModel(
        eventId: "e1", api: QueuedEventsAPI([.success(makeEvent(remainingSeats: nil))]), registrations: registrations, auth: auth,
        now: { beforeStart }
    )
    await viewModel.load()
    #expect(viewModel.registrationButton == .bookable)
    #expect(registrations.mineCallCount == 1)

    await auth.signOut()

    #expect(viewModel.registrationButton == .signedOut)
    await viewModel.register()
    #expect(registrations.registeredEventIds.isEmpty)
}

@MainActor
@Test func detailBuiltWithoutAStoreIsSignedOut() async {
    let registrations = ScriptedRegistrationsAPI()
    let viewModel = EventDetailViewModel(
        eventId: "e1", api: QueuedEventsAPI([.success(makeEvent(remainingSeats: nil))]), registrations: registrations, auth: nil,
        now: { beforeStart }
    )

    await viewModel.load()

    #expect(viewModel.registrationButton == .signedOut)
    #expect(registrations.mineCallCount == 0)
}

@MainActor
@Test func unauthorizedTapSignsOutThroughTheStore() async {
    let api = FakeAuthAPI(session: alice)
    let auth = AuthStore(api: api)
    await auth.restore()
    let registrations = ScriptedRegistrationsAPI(register: [.failure(APIError.unauthorized)])
    let viewModel = EventDetailViewModel(
        eventId: "e1", api: QueuedEventsAPI([.success(makeEvent(remainingSeats: nil))]), registrations: registrations, auth: auth,
        now: { beforeStart }
    )
    await viewModel.load()
    #expect(api.signOutCount == 0)

    await viewModel.register()

    #expect(registrations.registeredEventIds == ["e1"])
    #expect(api.signOutCount == 1)
    #expect(auth.state == .signedOut)
    #expect(viewModel.isRegistered == false)
}
