import Foundation
import Testing
@testable import EventsHub

private let alice = MeProfile(
    id: "u1", name: "Alice Martin", email: "alice@example.com", emailVerified: true, image: nil,
    role: .user, status: .active, createdAt: Date(timeIntervalSince1970: 1_768_469_400),
    updatedAt: Date(timeIntervalSince1970: 1_768_469_400), city: "Valence", publicProfile: true,
    stats: ProfileStats(outingsCount: 14, favoritesCount: 5, upcomingReservationsCount: 3, organizedEventsCount: 0)
)

/// API scriptée : renvoie ses résultats dans l'ordre, un par appel.
private final class ScriptedProfileAPI: ProfileAPI, @unchecked Sendable {
    private var results: [Result<MeProfile, Error>]

    init(_ results: [Result<MeProfile, Error>]) { self.results = results }

    func fetchProfile() async throws -> MeProfile {
        guard !results.isEmpty else {
            Issue.record("fetchProfile appelé plus de fois que prévu")
            throw URLError(.unknown)
        }
        return try results.removeFirst().get()
    }
}

/// Session déjà ouverte côté serveur d'auth, pour observer le retour à Login.
private struct SignedInAuthAPI: AuthAPI {
    let user = AuthUser(id: "u1", name: "Alice Martin", email: "alice@example.com")
    func signUp(name: String, email: String, password: String) async throws -> AuthUser { user }
    func signIn(email: String, password: String) async throws -> AuthUser { user }
    func signOut() async throws {}
    func currentSession() async throws -> AuthUser? { user }
}

@MainActor
private func makeViewModel(_ results: [Result<MeProfile, Error>], auth: AuthStore? = nil) -> ProfileViewModel {
    ProfileViewModel(api: ScriptedProfileAPI(results)) {
        guard let auth else {
            Issue.record("Session signalée expirée à tort")
            return
        }
        await auth.signOut()
    }
}

@MainActor
@Test func profileLoadsProfile() async {
    let viewModel = makeViewModel([.success(alice)])
    #expect(viewModel.profile == nil)

    await viewModel.load()

    #expect(viewModel.profile == alice)
    #expect(viewModel.error == nil)
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func profileExposesErrorWhenServerFails() async {
    let viewModel = makeViewModel([.failure(APIError.server)])

    await viewModel.load()

    #expect(viewModel.profile == nil)
    #expect(viewModel.error == APIError.server.errorDescription)
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func profileClearsErrorWhenRetrySucceeds() async {
    let viewModel = makeViewModel([.failure(APIError.network), .success(alice)])
    await viewModel.load()
    #expect(viewModel.error == APIError.network.errorDescription)

    await viewModel.load()

    #expect(viewModel.error == nil)
    #expect(viewModel.profile == alice)
}

@MainActor
@Test func profileUnauthorizedSignsOutAndReturnsToLogin() async {
    let auth = AuthStore(api: SignedInAuthAPI())
    await auth.restore()
    #expect(auth.state != .signedOut)
    let viewModel = makeViewModel([.failure(APIError.unauthorized)], auth: auth)

    await viewModel.load()

    #expect(auth.state == .signedOut)
    #expect(viewModel.profile == nil)
    #expect(viewModel.error == nil)
    #expect(viewModel.isLoading == false)
}

@MainActor
@Test func profileKeepsLoadedProfileWhenRefreshFails() async {
    let viewModel = makeViewModel([.success(alice), .failure(APIError.network)])
    await viewModel.load()

    await viewModel.load()

    #expect(viewModel.profile == alice)
    #expect(viewModel.error == nil)
}

@MainActor
@Test(arguments: [true, false])
func profileIgnoresCancelledLoad(urlSessionCancellation: Bool) async {
    let cancellation: Error = urlSessionCancellation ? URLError(.cancelled) : CancellationError()
    let viewModel = makeViewModel([.failure(cancellation)])

    await viewModel.load()

    #expect(viewModel.profile == nil)
    #expect(viewModel.error == nil)
}
