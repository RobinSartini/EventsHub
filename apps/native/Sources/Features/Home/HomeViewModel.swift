import Foundation
import Observation

@MainActor
@Observable
final class HomeViewModel {
    private(set) var events: [Event] = []
    private(set) var isLoading = false
    private(set) var error: String?
    /// Mot-clé de la recherche en cours, tel qu'envoyé au serveur ; vide = liste complète.
    private(set) var keyword = ""

    var emptyMessage: String {
        keyword.isEmpty ? "Aucun événement" : "Aucun résultat pour « \(keyword) »"
    }

    private let api: EventsAPI
    private let debounce: Duration
    /// Numéro du dernier chargement demandé : une réponse plus ancienne est ignorée.
    private var generation = 0
    /// Mot-clé dont `events` contient les résultats ; `nil` tant que rien n'est chargé.
    private var loadedKeyword: String?

    init(api: EventsAPI, debounce: Duration = .milliseconds(300)) {
        self.api = api
        self.debounce = debounce
    }

    /// Recherche par mot-clé côté serveur. La tâche appelante est annulée à chaque nouvelle frappe
    /// (`.task(id:)`) : l'attente, puis la requête en vol, s'arrêtent avec elle.
    func search(_ text: String) async {
        let normalized = EventsQuery.normalizedKeyword(text)
        let isNewKeyword = normalized != keyword
        if normalized == loadedKeyword {
            guard isNewKeyword else { return }
            keyword = normalized
            generation += 1
            isLoading = false
            return
        }
        keyword = normalized
        generation += 1
        let current = generation
        isLoading = true
        if isNewKeyword {
            do {
                try await Task.sleep(for: debounce)
            } catch {
                if current == generation { isLoading = false }
                return
            }
        }
        await load()
    }

    func load() async {
        generation += 1
        let current = generation
        isLoading = true
        error = nil
        let requested = keyword
        do {
            let loaded = try await api.fetchEvents(EventsQuery(q: requested))
            guard current == generation else { return }
            events = loaded
            loadedKeyword = requested
        } catch {
            guard current == generation else { return }
            if !Self.isCancellation(error) {
                events = []
                loadedKeyword = nil
                self.error = error.localizedDescription
            }
        }
        isLoading = false
    }

    /// Annulation de la tâche ou de la requête URLSession : ni erreur affichée ni liste vidée.
    private static func isCancellation(_ error: Error) -> Bool {
        error is CancellationError || (error as? URLError)?.code == .cancelled
    }
}
