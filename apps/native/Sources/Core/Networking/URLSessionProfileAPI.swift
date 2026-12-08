import Foundation

/// Implémentation réseau de `GET /me` (contrat/openapi.yaml), couche fine sur `APIClient`.
struct URLSessionProfileAPI: ProfileAPI {
    var client: APIClient

    init(client: APIClient = APIClient()) {
        self.client = client
    }

    func fetchProfile() async throws -> MeProfile {
        try await client.send("GET", path: "me")
    }
}
