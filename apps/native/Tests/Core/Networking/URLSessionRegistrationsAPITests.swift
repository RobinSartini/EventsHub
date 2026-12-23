import Foundation
import Testing
@testable import EventsHub

extension Networking {
@Suite struct URLSessionRegistrationsAPITests {
    /// Corps conforme au schéma `Registration` de contrat/openapi.yaml, événement embarqué compris.
    private let registrationJSON = """
    {"id":"cuid_reg123","eventId":"e1","userId":"u1","createdAt":"2026-11-16T10:00:00.000Z",
     "event":{"id":"e1","name":"Nuit Fluo","organizerId":"org_1","startDate":"2027-01-15T20:00:00.000Z",
              "status":"published","capacity":40}}
    """

    @Test func registerPostsToTheEventRegistrationsWithoutBody() async throws {
        let client = makeStubClient(status: 201, body: registrationJSON, origin: "http://localhost:3000")
        _ = try await URLSessionRegistrationsAPI(client: client).register(eventId: "e1")
        let request = try #require(StubURLProtocol.lastRequest)
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == "/events/e1/registrations")
        #expect(request.url?.query == nil)
        #expect(request.value(forHTTPHeaderField: "Origin") == "http://localhost:3000")
        #expect(request.httpBody == nil)
        #expect(request.httpBodyStream == nil)
        #expect(request.value(forHTTPHeaderField: "Content-Type") == nil)
    }

    /// Un id n'ajoute jamais de segment à l'URL, ni requête, ni fragment.
    @Test(arguments: [("a/b", "a%2Fb"), ("a?b", "a%3Fb"), ("a#b", "a%23b"), ("a b", "a%20b"), ("a..b", "a..b")])
    func registerEscapesTheEventIdAsASingleSegment(id: String, escaped: String) async throws {
        let client = makeStubClient(status: 201, body: registrationJSON)
        _ = try await URLSessionRegistrationsAPI(client: client).register(eventId: id)
        let url = try #require(StubURLProtocol.lastRequest?.url)
        #expect(url.path(percentEncoded: true) == "/events/\(escaped)/registrations")
        #expect(url.query == nil)
        #expect(url.fragment == nil)
    }

    /// Un id vide ou relatif viserait une autre route (`/events/registrations`, `/registrations`) : aucune requête ne part.
    @Test(arguments: ["", ".", ".."])
    func registerRejectsAnIdThatIsNotASegment(id: String) async {
        let client = makeStubClient(status: 201, body: registrationJSON)
        StubURLProtocol.lastRequest = nil
        await expectFailure(.invalidURL) { _ = try await URLSessionRegistrationsAPI(client: client).register(eventId: id) }
        #expect(StubURLProtocol.lastRequest == nil)
    }

    @Test func registerDecodesTheCreatedRegistration() async throws {
        let client = makeStubClient(status: 201, body: registrationJSON)
        let registration = try await URLSessionRegistrationsAPI(client: client).register(eventId: "e1")
        #expect(registration == Registration(id: "cuid_reg123", eventId: "e1"))
    }

    @Test(arguments: [(401, APIError.unauthorized), (404, .notFound), (409, .conflict), (500, .server)])
    func registerMapsErrorStatuses(status: Int, expected: APIError) async {
        let body = #"{"success":false,"status":\#(status),"error":"Event is full"}"#
        let api = URLSessionRegistrationsAPI(client: makeStubClient(status: status, body: body))
        await expectFailure(expected) { _ = try await api.register(eventId: "e1") }
    }

    @Test func registerNetworkFailureIsAPIErrorNetwork() async {
        let api = URLSessionRegistrationsAPI(client: makeStubClient(error: URLError(.notConnectedToInternet)))
        await expectFailure(.network) { _ = try await api.register(eventId: "e1") }
    }

    @Test func registerBodyWithoutEventIdIsAPIErrorDecoding() async {
        let api = URLSessionRegistrationsAPI(client: makeStubClient(status: 201, body: #"{"id":"r1"}"#))
        await expectFailure(.decoding) { _ = try await api.register(eventId: "e1") }
    }

    @Test func fetchMyRegistrationsGetsMeRegistrationsAndDecodesTheList() async throws {
        let client = makeStubClient(body: "[\(registrationJSON)]", origin: "http://localhost:3000")
        let mine = try await URLSessionRegistrationsAPI(client: client).fetchMyRegistrations()
        let request = try #require(StubURLProtocol.lastRequest)
        #expect(request.httpMethod == "GET")
        #expect(request.url?.path == "/me/registrations")
        #expect(request.value(forHTTPHeaderField: "Origin") == "http://localhost:3000")
        #expect(mine == [Registration(id: "cuid_reg123", eventId: "e1")])
    }

    @Test func fetchMyRegistrationsDecodesAnEmptyList() async throws {
        let mine = try await URLSessionRegistrationsAPI(client: makeStubClient(body: "[]")).fetchMyRegistrations()
        #expect(mine.isEmpty)
    }

    @Test func fetchMyRegistrationsUnauthorizedIsAPIErrorUnauthorized() async {
        let body = #"{"success":false,"status":401,"error":"Unauthorized"}"#
        let api = URLSessionRegistrationsAPI(client: makeStubClient(status: 401, body: body))
        await expectFailure(.unauthorized) { _ = try await api.fetchMyRegistrations() }
    }

    private func expectFailure(_ expected: APIError, _ call: () async throws -> Void) async {
        do {
            try await call()
            Issue.record("Aucune erreur levée, attendu \(expected)")
        } catch {
            #expect(error as? APIError == expected)
        }
    }
}
}
