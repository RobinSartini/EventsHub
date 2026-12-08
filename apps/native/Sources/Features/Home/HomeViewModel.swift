import Foundation
import Observation

/// Filtres de l'accueil (US-06). `from` et `to` désignent des journées locales.
struct EventFilters: Equatable, Sendable {
    var category: EventCategory?
    var from: Date?
    var to: Date?
    var city: String?

    var isEmpty: Bool { self == EventFilters() }

    /// Déplace la borne basse ; une borne haute dépassée la suit, pour ne jamais inverser la période.
    mutating func moveFrom(to day: Date?) {
        from = day
        if let day, let to, day > to { self.to = day }
    }

    /// Déplace la borne haute ; une borne basse dépassée recule avec elle.
    mutating func moveTo(to day: Date?) {
        to = day
        if let day, let from, day < from { self.from = day }
    }
}

@MainActor
@Observable
final class HomeViewModel {
    private(set) var events: [Event] = []
    private(set) var isLoading = false
    private(set) var error: String?
    /// Mot-clé de la recherche en cours, tel qu'envoyé au serveur ; vide = liste complète.
    private(set) var keyword = ""
    /// Au lancement : la journée locale en cours, un filtre comme un autre que l'utilisateur peut retirer.
    private(set) var filters: EventFilters
    /// Vrai tant que les dates sont celles du lancement, jamais modifiées ni retirées par l'utilisateur :
    /// elles suivent alors le jour courant (passage de minuit, changement de fuseau).
    private var followsToday = true
    /// Choix proposés par `GET /categories` et `GET /cities` ; vides tant qu'ils n'ont pas répondu.
    private(set) var categories: [EventCategory] = []
    private(set) var cities: [String] = []

    var emptyMessage: String {
        // Aujourd'hui seul : la liste (et la recherche) reste limitée à la journée, le message le dit.
        if dayLabels.isOnlyToday(filters) {
            let nothing = keyword.isEmpty ? "Rien de prévu aujourd'hui" : "Aucun résultat pour « \(keyword) » aujourd'hui"
            return "\(nothing). Change les dates dans les filtres."
        }
        return switch (keyword.isEmpty, filters.isEmpty) {
        case (true, true): "Aucun événement"
        case (false, true): "Aucun résultat pour « \(keyword) »"
        case (true, false): "Aucun événement ne correspond à ces filtres"
        case (false, false): "Aucun résultat pour « \(keyword) » avec ces filtres"
        }
    }

    private let api: EventsAPI
    private let debounce: Duration
    /// Numéro du dernier chargement demandé : une réponse plus ancienne est ignorée.
    private var generation = 0
    /// Requête dont `events` contient les résultats ; `nil` tant que rien n'est chargé.
    private var loadedQuery: EventsQuery?
    /// Requête du chargement en vol dont la réponse sera encore acceptée.
    private var inFlightQuery: EventsQuery?

    private let calendar: Calendar
    private let locale: Locale
    private let now: @Sendable () -> Date
    private let sleep: @Sendable (Duration) async throws -> Void

    /// Libellés de dates calculés pour l'instant présent : « aujourd'hui » suit l'horloge.
    var dayLabels: HomeDayLabels { HomeDayLabels(now: now(), calendar: calendar, locale: locale) }
    /// Titre de la liste d'événements, selon les dates filtrées.
    var sectionTitle: String { dayLabels.sectionTitle(for: filters) }

    init(
        api: EventsAPI, debounce: Duration = .milliseconds(300), calendar: Calendar = .autoupdatingCurrent,
        locale: Locale = .autoupdatingCurrent, now: @escaping @Sendable () -> Date = { .now },
        sleep: @escaping @Sendable (Duration) async throws -> Void = { try await Task.sleep(for: $0) }
    ) {
        self.api = api
        self.debounce = debounce
        self.calendar = calendar
        self.locale = locale
        self.now = now
        self.sleep = sleep
        let today = EventsQuery.startOfDay(now(), calendar: calendar)
        filters = EventFilters(from: today, to: today)
    }

    /// Charge les choix de filtres. Un échec laisse les choix précédents et ne touche pas aux événements.
    func loadFilterOptions() async {
        async let loadedCategories = try? api.fetchCategories()
        async let loadedCities = try? api.fetchCities()
        if let loaded = await loadedCategories { categories = loaded }
        if let loaded = await loadedCities { cities = loaded }
    }

    /// Remplace les filtres et recharge aussitôt, sans délai. Les dates sont ramenées au début de
    /// leur journée ; le contrat refuse `from` postérieur à `to` (400) : `to` est alors aligné sur `from`.
    func apply(_ newFilters: EventFilters) async {
        var normalized = newFilters
        normalized.from = newFilters.from.map { EventsQuery.startOfDay($0, calendar: calendar) }
        normalized.to = newFilters.to.map { EventsQuery.startOfDay($0, calendar: calendar) }
        if let from = normalized.from, let to = normalized.to, from > to { normalized.to = from }
        if normalized.from != filters.from || normalized.to != filters.to { followsToday = false }
        guard normalized != filters else { return }
        filters = normalized
        await load()
    }

    /// Sélectionne la catégorie, ou la retire si elle est déjà active.
    func toggleCategory(_ category: EventCategory) async {
        var updated = filters
        updated.category = filters.category?.id == category.id ? nil : category
        await apply(updated)
    }

    /// Ramène la journée par défaut sur aujourd'hui si le jour a changé depuis le dernier chargement.
    @discardableResult
    private func anchorDefaultDay() -> Bool {
        guard followsToday else { return false }
        let today = EventsQuery.startOfDay(now(), calendar: calendar)
        guard filters.from != today || filters.to != today else { return false }
        filters.from = today
        filters.to = today
        return true
    }

    /// Au retour au premier plan : recharge seulement si la journée par défaut n'est plus aujourd'hui.
    func reloadIfDayChanged() async {
        guard anchorDefaultDay() else { return }
        await load()
    }

    func clearFilters() async {
        await apply(EventFilters())
    }

    private func query(keyword: String) -> EventsQuery {
        EventsQuery(
            q: keyword, category: filters.category?.slug, from: filters.from,
            to: filters.to.map { EventsQuery.endOfDay($0, calendar: calendar) }, city: filters.city,
            timeZone: calendar.timeZone
        )
    }

    /// Recherche par mot-clé côté serveur. La tâche appelante est annulée à chaque nouvelle frappe
    /// (`.task(id:)`) : l'attente, puis la requête en vol, s'arrêtent avec elle.
    func search(_ text: String) async {
        anchorDefaultDay()
        let normalized = EventsQuery.normalizedKeyword(text)
        let isNewKeyword = normalized != keyword
        if query(keyword: normalized) == loadedQuery {
            guard isNewKeyword else { return }
            keyword = normalized
            generation += 1
            inFlightQuery = nil
            isLoading = false
            return
        }
        keyword = normalized
        generation += 1
        inFlightQuery = nil
        let current = generation
        isLoading = true
        if isNewKeyword {
            do {
                try await sleep(debounce)
            } catch {
                if current == generation { isLoading = false }
                return
            }
            // Un chargement lancé pendant l'attente (filtre, rafraîchissement) a déjà pris ce mot-clé :
            // inutile de le refaire s'il est en vol ou abouti. Annulé ou en échec, la recherche part.
            let wanted = query(keyword: keyword)
            if current != generation, wanted == inFlightQuery || wanted == loadedQuery { return }
        }
        await load()
    }

    func load() async {
        anchorDefaultDay()
        generation += 1
        let current = generation
        isLoading = true
        error = nil
        let requested = query(keyword: keyword)
        inFlightQuery = requested
        do {
            let loaded = try await api.fetchEvents(requested)
            guard current == generation else { return }
            events = loaded
            loadedQuery = requested
        } catch {
            guard current == generation else { return }
            if !Self.isCancellation(error) {
                events = []
                loadedQuery = nil
                self.error = error.localizedDescription
            }
        }
        inFlightQuery = nil
        isLoading = false
    }

    /// Annulation de la tâche ou de la requête URLSession : ni erreur affichée ni liste vidée.
    private static func isCancellation(_ error: Error) -> Bool {
        error is CancellationError || (error as? URLError)?.code == .cancelled
    }
}
