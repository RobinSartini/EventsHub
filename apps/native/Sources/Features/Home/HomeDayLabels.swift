import Foundation

/// Pastille d'un filtre actif ; `remaining` = les filtres une fois la pastille retirée.
struct FilterChip: Equatable, Identifiable, Sendable {
    let id: String
    let label: String
    let remaining: EventFilters
}

/// Libellés de dates de l'accueil pour un « maintenant », un calendrier et une langue donnés.
struct HomeDayLabels {
    let now: Date
    let calendar: Calendar
    let locale: Locale

    private var style: Date.FormatStyle {
        Date.FormatStyle(locale: locale, calendar: calendar, timeZone: calendar.timeZone)
    }

    private func isToday(_ date: Date) -> Bool { calendar.isDate(date, inSameDayAs: now) }

    private func isThisYear(_ date: Date) -> Bool { calendar.isDate(date, equalTo: now, toGranularity: .year) }

    /// « 10 déc. », avec l'année quand ce n'est pas l'année en cours.
    private func dayAndMonth(_ date: Date) -> String {
        let dayAndMonth = style.day().month(.abbreviated)
        return date.formatted(isThisYear(date) ? dayAndMonth : dayAndMonth.year())
    }

    /// Journée unique visée par les filtres : `from` et `to` le même jour.
    private func singleDay(of filters: EventFilters) -> Date? {
        guard let from = filters.from, let to = filters.to, calendar.isDate(from, inSameDayAs: to) else { return nil }
        return from
    }

    /// Filtres réduits à la seule journée d'aujourd'hui, ceux du premier affichage.
    func isOnlyToday(_ filters: EventFilters) -> Bool {
        guard let day = singleDay(of: filters), isToday(day) else { return false }
        return filters.category == nil && filters.city == nil
    }

    /// Heure de l'événement, précédée de sa date quand il n'a pas lieu aujourd'hui.
    func timeBadge(for date: Date) -> String {
        let time = date.formatted(style.hour().minute())
        return isToday(date) ? time : "\(dayAndMonth(date)) · \(time)"
    }

    /// Titre de la liste : « Ce soir » pour aujourd'hui seul, sinon la journée ou la période filtrée.
    func sectionTitle(for filters: EventFilters) -> String {
        if let day = singleDay(of: filters) {
            if isToday(day) { return "Ce soir" }
            let wide = style.weekday(.wide).day().month(.wide)
            let label = day.formatted(isThisYear(day) ? wide : wide.year())
            return label.prefix(1).capitalized(with: locale) + label.dropFirst()
        }
        switch (filters.from, filters.to) {
        case let (from?, to?):
            let sameMonth = calendar.isDate(from, equalTo: to, toGranularity: .month)
            let start = sameMonth ? from.formatted(style.day()) : dayAndMonth(from)
            return "Du \(start) au \(dayAndMonth(to))"
        case let (from?, nil): return "Dès le \(dayAndMonth(from))"
        case let (nil, to?): return "Jusqu'au \(dayAndMonth(to))"
        case (nil, nil): return "À venir"
        }
    }

    /// Une pastille par filtre actif ; une journée unique tient en une seule pastille.
    func chips(for filters: EventFilters) -> [FilterChip] {
        var chips: [FilterChip] = []
        func add(_ id: String, _ label: String, _ remove: (inout EventFilters) -> Void) {
            var remaining = filters
            remove(&remaining)
            chips.append(FilterChip(id: id, label: label, remaining: remaining))
        }
        if let category = filters.category { add("category", category.name) { $0.category = nil } }
        if let day = singleDay(of: filters) {
            add("day", isToday(day) ? "Aujourd'hui" : dayAndMonth(day)) {
                $0.from = nil
                $0.to = nil
            }
        } else {
            if let from = filters.from { add("from", "Dès le \(dayAndMonth(from))") { $0.from = nil } }
            if let to = filters.to { add("to", "Jusqu'au \(dayAndMonth(to))") { $0.to = nil } }
        }
        if let city = filters.city { add("city", city) { $0.city = nil } }
        return chips
    }
}
