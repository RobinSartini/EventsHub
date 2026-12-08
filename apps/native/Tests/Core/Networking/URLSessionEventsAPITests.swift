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
        let events = try await api.fetchEvents()
        #expect(StubURLProtocol.lastRequest?.url?.path == "/events")
        #expect(StubURLProtocol.lastRequest?.httpMethod == "GET")
        #expect(events.map(\.id) == ["e1", "e2"])
        #expect(events[0].startDate.timeIntervalSince(events[1].startDate) == 0.5)
        #expect(events[0].status == .published)
    }

    @Test func fetchEventsForwardsClientOrigin() async throws {
        let api = URLSessionEventsAPI(client: makeStubClient(body: "[]", origin: "http://localhost:3000"))
        _ = try await api.fetchEvents()
        #expect(StubURLProtocol.lastRequest?.value(forHTTPHeaderField: "Origin") == "http://localhost:3000")
    }

    @Test func serverErrorIsAPIErrorServer() async {
        let api = URLSessionEventsAPI(client: makeStubClient(status: 500))
        do {
            _ = try await api.fetchEvents()
            Issue.record("Aucune erreur levée")
        } catch {
            #expect(error as? APIError == .server)
        }
    }

    private let detailJSON = """
    {"id":"e1","name":"Nuit Fluo","description":"Soirée néon","categoryId":"cat_1","organizerId":"o1",
     "startDate":"2026-11-16T20:00:00.000Z","endDate":"2026-11-16T23:30:00.000Z","location":"Le Comptoir",
     "city":"Valence","priceCents":1250,"isAccessible":true,"isKidFriendly":false,"latitude":44.93,
     "longitude":4.89,"capacity":40,"status":"cancelled","createdAt":"2026-10-01T08:00:00.000Z",
     "updatedAt":"2026-10-02T08:00:00.000Z","remainingSeats":12}
    """

    @Test func fetchEventHitsEventIdPathAndDecodesDetail() async throws {
        let api = URLSessionEventsAPI(client: makeStubClient(body: detailJSON))
        let event = try await api.fetchEvent(id: "e1")
        #expect(StubURLProtocol.lastRequest?.url?.path == "/events/e1")
        #expect(StubURLProtocol.lastRequest?.httpMethod == "GET")
        #expect(event.id == "e1")
        #expect(event.name == "Nuit Fluo")
        #expect(event.description == "Soirée néon")
        #expect(event.categoryId == "cat_1")
        #expect(event.endDate?.timeIntervalSince(event.startDate) == 12_600)
        #expect(event.location == "Le Comptoir")
        #expect(event.city == "Valence")
        #expect(event.priceCents == 1250)
        #expect(event.capacity == 40)
        #expect(event.remainingSeats == 12)
        #expect(event.status == .cancelled)
    }

    @Test func fetchEventPercentEscapesIdAsSinglePathComponent() async throws {
        let api = URLSessionEventsAPI(client: makeStubClient(body: detailJSON))
        _ = try await api.fetchEvent(id: "a/b c")
        #expect(StubURLProtocol.lastRequest?.url?.absoluteString == "http://test.local/events/a%2Fb%20c")
    }

    @Test func fetchEventDecodesPayloadWithOnlyRequiredFields() async throws {
        let json = """
        {"id":"e2","name":"B","organizerId":"o1","startDate":"2026-11-16T10:00:00Z",
         "description":null,"endDate":null,"capacity":null,"remainingSeats":null}
        """
        let api = URLSessionEventsAPI(client: makeStubClient(body: json))
        let event = try await api.fetchEvent(id: "e2")
        #expect(event.id == "e2")
        #expect(event.description == nil)
        #expect(event.endDate == nil)
        #expect(event.city == nil)
        #expect(event.priceCents == nil)
        #expect(event.capacity == nil)
        #expect(event.remainingSeats == nil)
        #expect(event.status == nil)
    }

    @Test func fetchEventMissingRequiredFieldIsDecodingError() async {
        let api = URLSessionEventsAPI(client: makeStubClient(body: #"{"id":"e3","organizerId":"o1","startDate":"2026-11-16T10:00:00Z"}"#))
        do {
            _ = try await api.fetchEvent(id: "e3")
            Issue.record("Aucune erreur levée")
        } catch {
            #expect(error as? APIError == .decoding)
        }
    }

    @Test func fetchEventUnknownIdIsAPIErrorNotFound() async {
        let body = #"{"success":false,"status":404,"error":"Event not found"}"#
        let api = URLSessionEventsAPI(client: makeStubClient(status: 404, body: body))
        do {
            _ = try await api.fetchEvent(id: "inconnu")
            Issue.record("Aucune erreur levée")
        } catch {
            #expect(error as? APIError == .notFound)
        }
    }

    @Test func fetchEventServerErrorIsAPIErrorServer() async {
        let api = URLSessionEventsAPI(client: makeStubClient(status: 500))
        do {
            _ = try await api.fetchEvent(id: "e1")
            Issue.record("Aucune erreur levée")
        } catch {
            #expect(error as? APIError == .server)
        }
    }
}
}
