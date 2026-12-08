import Foundation

/// Implémentation réseau de `GET /events`, `GET /categories`, `GET /cities` et `GET /events/{id}`
/// (contrat/openapi.yaml), couche fine sur `APIClient`.
struct URLSessionEventsAPI: EventsAPI {
    var client: APIClient

    init(client: APIClient = APIClient()) {
        self.client = client
    }

    init(baseURL: URL?, session: URLSession = .shared) {
        self.client = APIClient(baseURL: baseURL, session: session)
    }

    func fetchEvents(_ query: EventsQuery) async throws -> [Event] {
        try await client.send("GET", path: "events", query: query.queryItems)
    }

    func fetchCategories() async throws -> [EventCategory] {
        try await client.send("GET", path: "categories")
    }

    func fetchCities() async throws -> [String] {
        try await client.send("GET", path: "cities")
    }

    func fetchEvent(id: String) async throws -> Event {
        try await client.send("GET", path: "events", component: id)
    }
}
