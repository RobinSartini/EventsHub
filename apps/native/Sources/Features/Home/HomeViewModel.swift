import Foundation
import Observation

@MainActor
@Observable
final class HomeViewModel {
    private(set) var events: [Event] = []
    private(set) var isLoading = false
    private(set) var error: String?

    private var hasStartedInitialLoad = false

    private let api: EventsAPI

    init(api: EventsAPI) {
        self.api = api
    }

    /// Chargement initial, une seule fois : revenir de la fiche ne recharge pas la liste.
    func loadIfNeeded() async {
        guard !hasStartedInitialLoad else { return }
        hasStartedInitialLoad = true
        await load()
    }

    func load() async {
        isLoading = true
        error = nil
        defer { isLoading = false }
        do {
            events = try await api.fetchEvents()
        } catch {
            events = []
            self.error = error.localizedDescription
        }
    }
}
