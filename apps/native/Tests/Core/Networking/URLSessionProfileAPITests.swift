import Foundation
import Testing
@testable import EventsHub

extension Networking {
@Suite struct URLSessionProfileAPITests {
    /// Corps conforme au schéma `MeProfile` de contrat/openapi.yaml.
    private let profileJSON = """
    {"id":"cuid_abc123","name":"Alice Martin","email":"alice@example.com","emailVerified":true,
     "image":"https://cdn.example.com/a.png","role":"user","status":"active",
     "createdAt":"2026-01-15T09:30:00.000Z","updatedAt":"2026-11-16T10:00:00Z",
     "city":"Valence","publicProfile":true,
     "stats":{"outingsCount":14,"favoritesCount":5,"upcomingReservationsCount":3,"organizedEventsCount":0}}
    """

    @Test func fetchProfileHitsMePathAndDecodesContractFields() async throws {
        let api = URLSessionProfileAPI(client: makeStubClient(body: profileJSON, origin: "http://localhost:3000"))
        let profile = try await api.fetchProfile()
        #expect(StubURLProtocol.lastRequest?.url?.path == "/me")
        #expect(StubURLProtocol.lastRequest?.httpMethod == "GET")
        #expect(StubURLProtocol.lastRequest?.value(forHTTPHeaderField: "Origin") == "http://localhost:3000")
        #expect(profile == MeProfile(
            id: "cuid_abc123", name: "Alice Martin", email: "alice@example.com", emailVerified: true,
            image: "https://cdn.example.com/a.png", role: .user, status: .active,
            createdAt: Date(timeIntervalSince1970: 1_768_469_400), updatedAt: Date(timeIntervalSince1970: 1_794_823_200),
            city: "Valence", publicProfile: true,
            stats: ProfileStats(outingsCount: 14, favoritesCount: 5, upcomingReservationsCount: 3, organizedEventsCount: 0)
        ))
    }

    @Test func fetchProfileDecodesNullCityAndImage() async throws {
        let json = """
        {"id":"u2","name":"Bob","email":"bob@example.com","emailVerified":false,"image":null,"role":"admin",
         "status":"active","createdAt":"2026-01-15T09:30:00Z","updatedAt":"2026-01-15T09:30:00Z",
         "city":null,"publicProfile":false,
         "stats":{"outingsCount":0,"favoritesCount":0,"upcomingReservationsCount":0,"organizedEventsCount":2}}
        """
        let profile = try await URLSessionProfileAPI(client: makeStubClient(body: json)).fetchProfile()
        #expect(profile.city == nil)
        #expect(profile.image == nil)
        #expect(profile.role == .admin)
        #expect(profile.publicProfile == false)
        #expect(profile.stats.organizedEventsCount == 2)
    }

    @Test func unauthorizedIsAPIErrorUnauthorized() async {
        let body = #"{"success":false,"status":401,"error":"Unauthorized"}"#
        await expectFailure(.unauthorized, client: makeStubClient(status: 401, body: body))
    }

    @Test func serverErrorIsAPIErrorServer() async {
        await expectFailure(.server, client: makeStubClient(status: 500))
    }

    @Test func bodyMissingRequiredStatsIsAPIErrorDecoding() async {
        let json = """
        {"id":"u2","name":"Bob","email":"bob@example.com","emailVerified":false,"role":"user","status":"active",
         "createdAt":"2026-01-15T09:30:00Z","updatedAt":"2026-01-15T09:30:00Z","city":null,"publicProfile":false}
        """
        await expectFailure(.decoding, client: makeStubClient(body: json))
    }

    private func expectFailure(_ expected: APIError, client: APIClient) async {
        do {
            _ = try await URLSessionProfileAPI(client: client).fetchProfile()
            Issue.record("Aucune erreur levée")
        } catch {
            #expect(error as? APIError == expected)
        }
    }
}
}
