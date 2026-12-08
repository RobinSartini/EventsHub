import Foundation

/// Erreurs réseau communes à tous les clients d'API de l'app.
enum APIError: LocalizedError, Equatable {
    case invalidURL
    case network
    case badRequest
    case unauthorized
    case forbidden
    case notFound
    case conflict
    case unprocessable
    case server
    case decoding

    var errorDescription: String? {
        switch self {
        case .invalidURL: "L'adresse du serveur est invalide."
        case .network: "Connexion impossible. Vérifie ton réseau."
        case .badRequest: "Les informations envoyées sont invalides."
        case .unauthorized: "Authentification requise."
        case .forbidden: "Action non autorisée."
        case .notFound: "Ressource introuvable."
        case .conflict: "Cette action n'est plus possible."
        case .unprocessable: "Les informations envoyées ont été refusées."
        case .server: "Le serveur a rencontré une erreur. Réessaie plus tard."
        case .decoding: "La réponse du serveur est illisible."
        }
    }
}

/// Client HTTP global : URL de base, session, vérification du statut et décodage JSON.
///
/// L'URL de base vient de la clé Info.plist `EventsAPIBaseURL`, alimentée par le build setting
/// `EVENTS_API_BASE_URL` (project.yml, surchargeable dans Config/Local.xcconfig). Aucun repli dans
/// le code : sans valeur, la requête échoue avec `APIError.invalidURL` au lieu de viser `localhost`.
///
/// Better Auth refuse (403) toute requête avec cookie de session sans en-tête `Origin`. `origin`
/// vient de la clé Info.plist `EventsAPIOrigin` (build setting `EVENTS_API_ORIGIN`, même mécanisme
/// et mêmes surcharges) et doit égaler le `CORS_ORIGIN` du serveur ; vide, aucun en-tête n'est envoyé.
struct APIClient: Sendable {
    var baseURL: URL? = Self.configuredBaseURL
    var origin: String? = Self.configuredOrigin
    var session: URLSession = .shared

    static var configuredBaseURL: URL? {
        let raw = Bundle.main.object(forInfoDictionaryKey: "EventsAPIBaseURL") as? String
        guard let raw, !raw.isEmpty else { return nil }
        return URL(string: raw)
    }

    static var configuredOrigin: String? {
        let raw = Bundle.main.object(forInfoDictionaryKey: "EventsAPIOrigin") as? String
        guard let raw, !raw.isEmpty else { return nil }
        return raw
    }

    /// Supprime les cookies de la session du client pour `baseURL` (déconnexion locale).
    func clearCookies() {
        guard let baseURL, let storage = session.configuration.httpCookieStorage else { return }
        for cookie in storage.cookies(for: baseURL) ?? [] { storage.deleteCookie(cookie) }
    }

    /// Exécute la requête, vérifie le statut et renvoie le corps brut.
    /// `component` est une valeur dynamique (un id) ajoutée après `path` comme un seul segment échappé ;
    /// `suffix` est le chemin fixe qui la suit (`events/{id}/registrations`).
    @discardableResult
    func sendRaw(
        _ method: String, path: String, component: String? = nil, suffix: String? = nil,
        query: [URLQueryItem] = [], body: (any Encodable)? = nil
    ) async throws -> Data {
        guard let baseURL else { throw APIError.invalidURL }
        var resource = baseURL.appending(path: path)
        if let component {
            // Vide, `.` ou `..` ne forment pas un segment : la requête viserait une autre route.
            guard !component.isEmpty, component != ".", component != ".." else { throw APIError.invalidURL }
            resource.append(component: component)
        }
        if let suffix { resource.append(path: suffix) }
        guard let url = Self.url(resource, query: query) else { throw APIError.invalidURL }
        var request = URLRequest(url: url)
        request.httpMethod = method
        if let origin, !origin.isEmpty { request.setValue(origin, forHTTPHeaderField: "Origin") }
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            do {
                request.httpBody = try Self.encoder.encode(body)
            } catch {
                throw APIError.badRequest
            }
        }
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch let error as URLError where error.code == .cancelled {
            throw error
        } catch is CancellationError {
            throw CancellationError()
        } catch {
            throw APIError.network
        }
        guard let http = response as? HTTPURLResponse else { throw APIError.server }
        switch http.statusCode {
        case 200..<300: return data
        case 400: throw APIError.badRequest
        case 401: throw APIError.unauthorized
        case 403: throw APIError.forbidden
        case 404: throw APIError.notFound
        case 409: throw APIError.conflict
        case 422: throw APIError.unprocessable
        default: throw APIError.server
        }
    }

    /// Exécute la requête et décode la réponse JSON.
    func send<T: Decodable>(
        _ method: String, path: String, component: String? = nil, suffix: String? = nil,
        query: [URLQueryItem] = [], body: (any Encodable)? = nil
    ) async throws -> T {
        let data = try await sendRaw(
            method, path: path, component: component, suffix: suffix, query: query, body: body
        )
        do {
            return try Self.decoder.decode(T.self, from: data)
        } catch {
            throw APIError.decoding
        }
    }

    /// Ajoute les paramètres encodés. `URLComponents` laisse `+` tel quel, que le serveur lirait
    /// comme une espace : il est encodé à la main.
    private static func url(_ url: URL, query: [URLQueryItem]) -> URL? {
        guard !query.isEmpty else { return url }
        guard var components = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return nil }
        components.queryItems = query
        components.percentEncodedQuery = components.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        return components.url
    }

    private static let encoder = JSONEncoder()

    private static let decoder: JSONDecoder = {
        let withFraction = Date.ISO8601FormatStyle(includingFractionalSeconds: true)
        let plain = Date.ISO8601FormatStyle()
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let raw = try decoder.singleValueContainer().decode(String.self)
            if let date = try? withFraction.parse(raw) { return date }
            if let date = try? plain.parse(raw) { return date }
            throw DecodingError.dataCorrupted(
                .init(codingPath: decoder.codingPath, debugDescription: "Date invalide : \(raw)")
            )
        }
        return decoder
    }()
}
