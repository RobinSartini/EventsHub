import Foundation
import Testing
@testable import EventsHub

extension Networking {
@Suite struct URLSessionEventsAPITests {
    private let eventsJSON = """
    [{"id":"e1","name":"A","organizerId":"o1","startDate":"2026-11-16T10:00:00.500Z","location":null,"capacity":10,"status":"published"},
     {"id":"e2","name":"B","organizerId":"o1","startDate":"2026-11-16T10:00:00Z"}]
    """

    @Test func fetchEventsHitsEventsPathAndDecodes() async throws {
        let api = URLSessionEventsAPI(client: makeStubClient(body: eventsJSON))
        let events = try await api.fetchEvents(EventsQuery())
        #expect(StubURLProtocol.lastRequest?.url?.path == "/events")
        #expect(StubURLProtocol.lastRequest?.httpMethod == "GET")
        #expect(events.map(\.id) == ["e1", "e2"])
        #expect(events[0].startDate.timeIntervalSince(events[1].startDate) == 0.5)
        #expect(events[0].status == .published)
    }

    @Test func fetchEventsWithoutKeywordSendsNoQuery() async throws {
        let api = URLSessionEventsAPI(client: makeStubClient(body: "[]"))
        _ = try await api.fetchEvents(EventsQuery(q: "   "))
        #expect(StubURLProtocol.lastRequest?.url?.absoluteString == "http://test.local/events")
    }

    @Test func fetchEventsSendsPercentEncodedKeyword() async throws {
        let api = URLSessionEventsAPI(client: makeStubClient(body: "[]"))
        _ = try await api.fetchEvents(EventsQuery(q: " soirée jazz "))
        #expect(StubURLProtocol.lastRequest?.url?.absoluteString == "http://test.local/events?q=soir%C3%A9e%20jazz")
    }

    /// Contrat : le `+` du décalage doit être encodé en `%2B`.
    @Test func fetchEventsSendsAllFiltersPercentEncoded() async throws {
        let paris = try #require(TimeZone(identifier: "Europe/Paris"))
        let from = try Date("2027-01-09T23:00:00Z", strategy: .iso8601)
        let api = URLSessionEventsAPI(client: makeStubClient(body: "[]"))
        _ = try await api.fetchEvents(
            EventsQuery(q: "jazz", category: "musique", from: from, to: from.addingTimeInterval(3600), city: "Saint-Étienne", timeZone: paris)
        )
        #expect(StubURLProtocol.lastRequest?.url?.absoluteString == "http://test.local/events?q=jazz&category=musique"
            + "&from=2027-01-10T00:00:00.000%2B01:00&to=2027-01-10T01:00:00.000%2B01:00&city=Saint-%C3%89tienne")
    }

    @Test func fetchCategoriesHitsCategoriesPathAndDecodes() async throws {
        let json = #"[{"id":"c1","name":"Musique","slug":"musique"},{"id":"c2","name":"Sport","slug":"sport"}]"#
        let api = URLSessionEventsAPI(client: makeStubClient(body: json))
        let categories = try await api.fetchCategories()
        #expect(StubURLProtocol.lastRequest?.url?.absoluteString == "http://test.local/categories")
        #expect(StubURLProtocol.lastRequest?.httpMethod == "GET")
        #expect(categories == [
            EventCategory(id: "c1", name: "Musique", slug: "musique"), EventCategory(id: "c2", name: "Sport", slug: "sport"),
        ])
    }

    @Test func fetchCategoriesWithoutSlugIsDecodingError() async {
        let api = URLSessionEventsAPI(client: makeStubClient(body: #"[{"id":"c1","name":"Musique"}]"#))
        do {
            _ = try await api.fetchCategories()
            Issue.record("Aucune erreur levée")
        } catch {
            #expect(error as? APIError == .decoding)
        }
    }

    @Test func fetchCategoriesServerErrorIsAPIErrorServer() async {
        let api = URLSessionEventsAPI(client: makeStubClient(status: 500))
        do {
            _ = try await api.fetchCategories()
            Issue.record("Aucune erreur levée")
        } catch {
            #expect(error as? APIError == .server)
        }
    }

    @Test func fetchCitiesHitsCitiesPathAndDecodes() async throws {
        let api = URLSessionEventsAPI(client: makeStubClient(body: #"["Lyon","Paris","Valence"]"#))
        let cities = try await api.fetchCities()
        #expect(StubURLProtocol.lastRequest?.url?.absoluteString == "http://test.local/cities")
        #expect(StubURLProtocol.lastRequest?.httpMethod == "GET")
        #expect(cities == ["Lyon", "Paris", "Valence"])
    }

    @Test func fetchCitiesNetworkFailureIsAPIErrorNetwork() async {
        let api = URLSessionEventsAPI(client: makeStubClient(error: URLError(.notConnectedToInternet)))
        do {
            _ = try await api.fetchCities()
            Issue.record("Aucune erreur levée")
        } catch {
            #expect(error as? APIError == .network)
        }
    }

    @Test func fetchEventsForwardsClientOrigin() async throws {
        let api = URLSessionEventsAPI(client: makeStubClient(body: "[]", origin: "http://localhost:3000"))
        _ = try await api.fetchEvents(EventsQuery())
        #expect(StubURLProtocol.lastRequest?.value(forHTTPHeaderField: "Origin") == "http://localhost:3000")
    }

    @Test func serverErrorIsAPIErrorServer() async {
        let api = URLSessionEventsAPI(client: makeStubClient(status: 500))
        do {
            _ = try await api.fetchEvents(EventsQuery())
            Issue.record("Aucune erreur levée")
        } catch {
            #expect(error as? APIError == .server)
        }
    }
}
}
