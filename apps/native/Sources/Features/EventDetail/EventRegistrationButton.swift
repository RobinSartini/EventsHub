import Foundation

/// État du bouton « Réserver » de la fiche (US-18). Seul `.bookable` accepte un appui.
enum EventRegistrationButton: Equatable, CaseIterable {
    case signedOut
    case bookable
    case sending
    case registered
    case full
    case started

    var title: String {
        switch self {
        case .signedOut: "Connecte-toi pour réserver"
        case .bookable: "Réserver"
        case .sending: "Réservation…"
        case .registered: "Réservé"
        case .full: "Complet"
        case .started: "Déjà commencé"
        }
    }

    var isEnabled: Bool { self == .bookable }

    /// `nil` pour un événement annulé : la barre l'annonce déjà, aucun bouton.
    /// Priorité : annulé > inscrit > envoi en cours > commencé > complet > non connecté > réservable.
    /// Une place déjà prise prime sur « commencé » et « complet », qui ne concernent que les nouveaux inscrits.
    static func state(
        for event: Event, isSignedIn: Bool, isRegistered: Bool, isSending: Bool, now: Date
    ) -> EventRegistrationButton? {
        if event.isCancelled { return nil }
        if isRegistered { return .registered }
        if isSending { return .sending }
        if event.startDate <= now { return .started }
        if let remainingSeats = event.remainingSeats, remainingSeats <= 0 { return .full }
        return isSignedIn ? .bookable : .signedOut
    }
}
