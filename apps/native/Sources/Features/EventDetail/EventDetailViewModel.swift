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

    /// L'utilisateur est inscrit : appris par `GET /me/registrations` ou par un `201`. Jamais remis à
    /// `false` (la désinscription n'existe pas ici), une liste lue avant l'inscription ne l'efface donc pas.
    private(set) var isRegistered = false
    private(set) var isRegistering = false
    /// Message de la dernière tentative d'inscription, effacé à la suivante.
    private(set) var registrationMessage: String?
    /// `true` quand l'inscription vient d'être créée depuis cette fiche (pas quand elle existait déjà).
    private(set) var registrationConfirmed = false

    private let eventId: String
    private let api: EventsAPI
    private let registrations: RegistrationsAPI
    private let isSignedIn: @MainActor () -> Bool
    private let onSessionExpired: @MainActor () async -> Void

    private let calendar: Calendar
    private let locale: Locale
    private let now: @Sendable () -> Date
    /// Heure à laquelle « déjà commencé » a été évalué pour la dernière fois. Stockée, donc observée :
    /// la relire après un rechargement fait changer le bouton même si l'événement reçu est identique.
    private var checkedAt: Date

    /// `onSessionExpired` est appelé sur un 401 à l'inscription : l'appelant y branche `AuthStore.signOut()`,
    /// qui renvoie vers Login.
    init(
        eventId: String, api: EventsAPI, registrations: RegistrationsAPI,
        isSignedIn: @escaping @MainActor () -> Bool, onSessionExpired: @escaping @MainActor () async -> Void,
        calendar: Calendar = .autoupdatingCurrent, locale: Locale = .autoupdatingCurrent,
        now: @escaping @Sendable () -> Date = { .now }
    ) {
        self.eventId = eventId
        self.api = api
        self.registrations = registrations
        self.isSignedIn = isSignedIn
        self.onSessionExpired = onSessionExpired
        self.calendar = calendar
        self.locale = locale
        self.now = now
        self.checkedAt = now()
    }

    /// Bouton « Réserver » de l'événement chargé ; `nil` hors de l'état chargé ou pour un événement annulé.
    var registrationButton: EventRegistrationButton? { button(isSending: isRegistering) }

    private func button(isSending: Bool) -> EventRegistrationButton? {
        guard case .loaded(let event) = state else { return nil }
        return EventRegistrationButton.state(
            for: event, isSignedIn: isSignedIn(), isRegistered: isRegistered, isSending: isSending, now: checkedAt
        )
    }

    /// `POST /events/{id}/registrations` : jamais sans session, jamais deux fois. Le reste (commencé,
    /// complet, annulé) est laissé au serveur : l'heure affichée peut dater, son 409 fait foi.
    func register() async {
        guard !isRegistering, !isRegistered, isSignedIn() else { return }
        isRegistering = true
        registrationMessage = nil
        defer { isRegistering = false }
        do {
            _ = try await registrations.register(eventId: eventId)
            await confirmRegistration()
        } catch APIError.unauthorized {
            await onSessionExpired()
        } catch APIError.conflict {
            // Le contrat ne distingue pas les causes d'un 409 : l'état rechargé les explique (complet,
            // commencé, annulé, déjà inscrit) ; sinon, un message.
            async let event: Void = refreshEvent()
            await refreshRegistration()
            await event
            checkedAt = now()
            if button(isSending: false) == .bookable {
                registrationMessage = "Réservation impossible pour cet événement."
            }
        } catch APIError.notFound {
            state = .notFound
        } catch APIError.network {
            registrationMessage = "Réservation impossible. Vérifie ta connexion et réessaie."
        } catch APIError.decoding {
            // Réponse 2xx illisible : l'inscription existe sans doute, mes inscriptions tranchent.
            await refreshRegistration()
            guard isRegistered else { return registrationMessage = Self.retryLater }
            await confirmRegistration()
        } catch {
            registrationMessage = Self.retryLater
        }
    }

    private static let retryLater = "Réservation impossible pour le moment. Réessaie plus tard."

    /// Un rechargement raté de l'événement (places restantes) ne défait pas l'inscription.
    private func confirmRegistration() async {
        isRegistered = true
        registrationConfirmed = true
        await refreshEvent()
    }

    /// Recharge l'événement sans repasser par `.loading` ; un échec garde la fiche affichée.
    private func refreshEvent() async {
        guard let event = try? await api.fetchEvent(id: eventId) else { return }
        show(event)
    }

    /// `GET /me/registrations` ne sert qu'au bouton : un échec (401 compris) laisse « Réserver »,
    /// et c'est l'appui qui tranchera.
    private func refreshRegistration() async {
        guard isSignedIn(), let mine = try? await registrations.fetchMyRegistrations() else { return }
        if mine.contains(where: { $0.eventId == eventId }) { isRegistered = true }
    }

    private func show(_ event: Event) {
        checkedAt = now()
        dateLine = EventDetailFormat.dateLine(
            start: event.startDate, end: event.endDate, now: checkedAt, calendar: calendar, locale: locale
        )
        state = .loaded(event)
    }

    /// L'événement, les catégories et mes inscriptions partent ensemble. `GET /categories` ne sert qu'au
    /// libellé : un échec ou une catégorie inconnue l'omet, sans toucher à `state`. Même règle pour mes inscriptions.
    func load() async {
        state = .loading
        categoryName = nil
        dateLine = nil
        registrationMessage = nil
        do {
            async let categories = try? api.fetchCategories()
            async let registration: Void = refreshRegistration()
            let event = try await api.fetchEvent(id: eventId)
            show(event)
            if let categoryId = event.categoryId {
                categoryName = await categories?.first { $0.id == categoryId }?.name
            }
            await registration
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

extension EventDetailViewModel {
    /// Branche la fiche sur la session : l'état connecté est lu à chaque usage, et un 401 à l'inscription
    /// déconnecte (retour à Login). Sans `auth` (aperçus), la personne est considérée comme non connectée.
    convenience init(
        eventId: String, api: EventsAPI, registrations: RegistrationsAPI, auth: AuthStore?,
        now: @escaping @Sendable () -> Date = { .now }
    ) {
        self.init(
            eventId: eventId, api: api, registrations: registrations,
            isSignedIn: { auth?.isSignedIn ?? false }, onSessionExpired: { await auth?.signOut() }, now: now
        )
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

    static func bottomBar(
        for event: Event, registration: EventRegistrationButton? = nil, locale: Locale = .current
    ) -> EventDetailBottomBar? {
        let price = event.priceCents.map { price(cents: $0, locale: locale) }
        var status = event.isCancelled ? "Événement annulé" : remainingSeats(event.remainingSeats, capacity: event.capacity, locale: locale)
        // Le bouton l'écrit déjà (« Complet ») : pas de doublon, ni à l'écran ni pour VoiceOver.
        if status == registration?.title { status = nil }
        // Commencé : le serveur refuse les inscriptions, annoncer des places serait trompeur.
        if registration == .started { status = nil }
        // Le bouton garde la barre visible, même sans prix ni places à afficher.
        guard price != nil || status != nil || registration != nil else { return nil }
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

/// Contenu de la barre fixe du bas ; absente quand ni le prix ni les places ne sont connus et qu'il n'y a pas de bouton.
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
