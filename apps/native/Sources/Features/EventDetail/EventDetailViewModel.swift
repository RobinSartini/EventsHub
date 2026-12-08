import Foundation
import Observation

@MainActor
@Observable
final class EventDetailViewModel {
    enum State: Equatable {
        case loading
        case loaded(Event)
        case notFound
        case failed(String)
    }

    private(set) var state: State = .loading
    /// Nom de la catégorie de l'événement ; `nil` tant qu'il n'est pas résolu ou s'il est introuvable.
    private(set) var categoryName: String?
    /// Ligne de date de l'événement chargé, calculée une fois par chargement.
    private(set) var dateLine: String?

    private let eventId: String
    private let api: EventsAPI

    private let calendar: Calendar
    private let locale: Locale
    private let now: @Sendable () -> Date

    init(
        eventId: String, api: EventsAPI, calendar: Calendar = .autoupdatingCurrent,
        locale: Locale = .autoupdatingCurrent, now: @escaping @Sendable () -> Date = { .now }
    ) {
        self.eventId = eventId
        self.api = api
        self.calendar = calendar
        self.locale = locale
        self.now = now
    }

    /// L'événement et les catégories partent ensemble. `GET /categories` ne sert qu'au libellé : un échec
    /// ou une catégorie inconnue l'omet, sans toucher à `state`.
    func load() async {
        state = .loading
        categoryName = nil
        dateLine = nil
        do {
            async let categories = try? api.fetchCategories()
            let event = try await api.fetchEvent(id: eventId)
            dateLine = EventDetailFormat.dateLine(
                start: event.startDate, end: event.endDate, now: now(), calendar: calendar, locale: locale
            )
            state = .loaded(event)
            guard let categoryId = event.categoryId else { return }
            categoryName = await categories?.first { $0.id == categoryId }?.name
        } catch APIError.notFound {
            state = .notFound
        } catch is CancellationError {
            return
        } catch let error as URLError where error.code == .cancelled {
            return
        } catch {
            state = .failed(error.localizedDescription)
        }
    }
}

/// Mise en forme des champs de la fiche (`priceCents` du contrat est en centimes d'euro).
enum EventDetailFormat {
    /// « Sam. 28 nov. · 21:00 – 03:00 ». La date de fin n'est répétée que si l'heure seule serait ambiguë :
    /// une soirée qui finit le lendemain avant son heure de début reste sur une ligne courte. La règle compare
    /// les jours et les heures du calendrier, pas la durée écoulée (journées de 23 h ou 25 h aux changements
    /// d'heure). L'année s'ajoute hors année en cours.
    static func dateLine(
        start: Date, end: Date?, now: Date = .now, calendar: Calendar = .current, locale: Locale = .current
    ) -> String {
        let style = Date.FormatStyle(locale: locale, calendar: calendar, timeZone: calendar.timeZone)
        func day(_ date: Date) -> String {
            let dayAndMonth = style.weekday(.abbreviated).day().month(.abbreviated)
            let thisYear = calendar.isDate(date, equalTo: now, toGranularity: .year)
            let label = date.formatted(thisYear ? dayAndMonth : dayAndMonth.year())
            return label.prefix(1).capitalized(with: locale) + label.dropFirst()
        }
        func time(_ date: Date) -> String { date.formatted(style.hour().minute()) }

        let startLabel = "\(day(start)) · \(time(start))"
        guard let end, end > start else { return startLabel }
        guard endsWithinTheSameEvening(start: start, end: end, calendar: calendar) else {
            return "\(startLabel) – \(day(end)) · \(time(end))"
        }
        return "\(startLabel) – \(time(end))"
    }

    /// Fin le même jour, ou le lendemain à une heure d'horloge antérieure à celle du début.
    private static func endsWithinTheSameEvening(start: Date, end: Date, calendar: Calendar) -> Bool {
        if calendar.isDate(end, inSameDayAs: start) { return true }
        guard let nextDay = calendar.date(byAdding: .day, value: 1, to: start),
            calendar.isDate(end, inSameDayAs: nextDay)
        else { return false }
        func minuteOfDay(_ date: Date) -> Int {
            let parts = calendar.dateComponents([.hour, .minute], from: date)
            return (parts.hour ?? 0) * 60 + (parts.minute ?? 0)
        }
        return minuteOfDay(end) < minuteOfDay(start)
    }

    /// « Les Docks, Valence » ; `nil` quand ni le lieu ni la ville ne sont renseignés.
    static func placeLine(location: String?, city: String?) -> String? {
        var parts = [location, city].compactMap { $0 }.filter { !$0.isEmpty }
        if parts.count == 2, parts[0] == parts[1] { parts.removeLast() }
        return parts.isEmpty ? nil : parts.joined(separator: ", ")
    }

    /// « Musique · Les Docks, Valence », réduit aux parties connues.
    static func subtitle(category: String?, location: String?, city: String?) -> String? {
        let parts = [category, placeLine(location: location, city: city)].compactMap { $0 }.filter { !$0.isEmpty }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    /// `nil` quand la capacité est illimitée ou inconnue. « Plus que » seulement si des places sont déjà prises.
    static func remainingSeats(_ remainingSeats: Int?, capacity: Int?, locale: Locale = .current) -> String? {
        guard let remainingSeats else { return nil }
        guard remainingSeats > 0 else { return "Complet" }
        let count = remainingSeats.formatted(.number.locale(locale))
        guard let capacity, remainingSeats < capacity else {
            return remainingSeats == 1 ? "1 place disponible" : "\(count) places disponibles"
        }
        return remainingSeats == 1 ? "Plus qu'1 place" : "Plus que \(count) places"
    }

    static func bottomBar(for event: Event, locale: Locale = .current) -> EventDetailBottomBar? {
        let price = event.priceCents.map { price(cents: $0, locale: locale) }
        let status = event.isCancelled ? "Événement annulé" : remainingSeats(event.remainingSeats, capacity: event.capacity, locale: locale)
        guard price != nil || status != nil else { return nil }
        return EventDetailBottomBar(price: price, status: status)
    }

    static func goodToKnow(for event: Event, locale: Locale = .current) -> [EventDetailFact] {
        var facts = [EventDetailFact(symbol: "person.2", text: capacity(event.capacity, locale: locale))]
        if event.isAccessible == true { facts.append(EventDetailFact(symbol: "figure.roll", text: "Accès PMR")) }
        if event.isKidFriendly == true {
            facts.append(EventDetailFact(symbol: "figure.and.child.holdinghands", text: "Adapté aux enfants"))
        }
        return facts
    }

    static func capacity(_ capacity: Int?, locale: Locale = .current) -> String {
        guard let capacity else { return "Places illimitées" }
        return "\(capacity.formatted(.number.locale(locale))) \(capacity > 1 ? "places" : "place")"
    }

    static func price(cents: Int, locale: Locale = .current) -> String {
        guard cents > 0 else { return "Gratuit" }
        return (Decimal(cents) / 100).formatted(.currency(code: "EUR").locale(locale))
    }
}

/// Contenu de la barre fixe du bas ; absente quand ni le prix ni les places ne sont connus.
struct EventDetailBottomBar: Equatable {
    let price: String?
    let status: String?
}

/// Ligne de la section « Bon à savoir ».
struct EventDetailFact: Equatable, Identifiable {
    let symbol: String
    let text: String

    var id: String { text }
}

enum EventDetailLayout {
    /// Hauteur de l'en-tête : celle de la maquette en portrait, bornée à 45 % de l'écran (paysage, petits écrans).
    static func heroHeight(containerHeight: CGFloat) -> CGFloat {
        min(380, max(0, containerHeight) * 0.45)
    }
}
