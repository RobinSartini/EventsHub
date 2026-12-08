import Foundation
import Observation

@MainActor
@Observable
final class ProfileViewModel {
    private(set) var profile: MeProfile?
    private(set) var isLoading = false
    private(set) var error: String?

    private let api: ProfileAPI
    private let onSessionExpired: @MainActor () async -> Void

    /// `onSessionExpired` est appelé sur un 401 : l'appelant y branche `AuthStore.signOut()`,
    /// qui vide les cookies et renvoie vers Login.
    init(api: ProfileAPI, onSessionExpired: @escaping @MainActor () async -> Void) {
        self.api = api
        self.onSessionExpired = onSessionExpired
    }

    func load() async {
        isLoading = true
        error = nil
        defer { isLoading = false }
        do {
            profile = try await api.fetchProfile()
        } catch APIError.unauthorized {
            profile = nil
            await onSessionExpired()
        } catch is CancellationError {
            return
        } catch let error as URLError where error.code == .cancelled {
            return
        } catch {
            // Un rafraîchissement raté garde le profil déjà affiché.
            guard profile == nil else { return }
            self.error = error.localizedDescription
        }
    }
}
