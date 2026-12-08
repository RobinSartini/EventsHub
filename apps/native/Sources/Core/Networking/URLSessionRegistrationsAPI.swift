import Foundation

/// Implémentation réseau de `POST /events/{id}/registrations` et `GET /me/registrations`
/// (contrat/openapi.yaml), couche fine sur `APIClient`.
struct URLSessionRegistrationsAPI: RegistrationsAPI {
    var client: APIClient

    init(client: APIClient = APIClient()) {
        self.client = client
    }

    func register(eventId: String) async throws -> Registration {
        try await client.send("POST", path: "events", component: eventId, suffix: "registrations")
    }

    func fetchMyRegistrations() async throws -> [Registration] {
        try await client.send("GET", path: "me/registrations")
    }
}
