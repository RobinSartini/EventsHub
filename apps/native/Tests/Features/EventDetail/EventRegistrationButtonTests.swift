import Foundation
import Testing
@testable import EventsHub

private let now = Date(timeIntervalSince1970: 1_800_000_000)

private func makeEvent(
    status: EventStatus? = .published, startsIn seconds: TimeInterval = 3600, remainingSeats: Int? = 5
) -> Event {
    Event(
        id: "e1", name: "Nuit Fluo", organizerId: "org_1", startDate: now.addingTimeInterval(seconds), location: nil,
        capacity: remainingSeats.map { _ in 40 }, status: status, remainingSeats: remainingSeats
    )
}

private func button(
    _ event: Event = makeEvent(), isSignedIn: Bool = true, isRegistered: Bool = false, isSending: Bool = false
) -> EventRegistrationButton? {
    EventRegistrationButton.state(
        for: event, isSignedIn: isSignedIn, isRegistered: isRegistered, isSending: isSending, now: now
    )
}

@Test func registrationButtonIsBookableForASignedInUserOnAnOpenEvent() {
    #expect(button() == .bookable)
}

@Test(arguments: [EventStatus.published, nil])
func registrationButtonIsBookableUnlessStatusIsCancelled(status: EventStatus?) {
    #expect(button(makeEvent(status: status)) == .bookable)
}

@Test func registrationButtonIsBookableWithUnlimitedCapacity() {
    #expect(button(makeEvent(remainingSeats: nil)) == .bookable)
}

@Test func registrationButtonIsBlockedWhenSignedOut() {
    #expect(button(isSignedIn: false) == .signedOut)
}

@Test func registrationButtonShowsSendingWhileTheRequestIsInFlight() {
    #expect(button(isSending: true) == .sending)
}

@Test func registrationButtonShowsRegisteredOnceRegistered() {
    #expect(button(isRegistered: true) == .registered)
}

@Test(arguments: [(1, EventRegistrationButton.bookable), (0, .full), (-1, .full)])
func registrationButtonIsFullWithoutRemainingSeats(remainingSeats: Int, expected: EventRegistrationButton) {
    #expect(button(makeEvent(remainingSeats: remainingSeats)) == expected)
}

/// Même règle que le serveur : l'heure de début elle-même est déjà trop tard.
@Test(arguments: [(1.0, EventRegistrationButton.bookable), (0, .started), (-1, .started)])
func registrationButtonIsStartedFromTheStartDate(startsIn: TimeInterval, expected: EventRegistrationButton) {
    #expect(button(makeEvent(startsIn: startsIn)) == expected)
}

@Test func registrationButtonIsAbsentForACancelledEvent() {
    #expect(button(makeEvent(status: .cancelled)) == nil)
}

// MARK: - Priorité : annulé > inscrit > envoi > commencé > complet > non connecté

@Test func cancelledWinsOverEveryOtherState() {
    let event = makeEvent(status: .cancelled, startsIn: -60, remainingSeats: 0)
    #expect(button(event, isSignedIn: false, isRegistered: true, isSending: true) == nil)
}

@Test func registeredWinsOverStartedFullAndSignedOut() {
    let event = makeEvent(startsIn: -60, remainingSeats: 0)
    #expect(button(event, isSignedIn: false, isRegistered: true, isSending: true) == .registered)
}

@Test func sendingWinsOverStartedFullAndSignedOut() {
    let event = makeEvent(startsIn: -60, remainingSeats: 0)
    #expect(button(event, isSignedIn: false, isSending: true) == .sending)
}

@Test func startedWinsOverFullAndSignedOut() {
    #expect(button(makeEvent(startsIn: -60, remainingSeats: 0), isSignedIn: false) == .started)
}

@Test func fullWinsOverSignedOut() {
    #expect(button(makeEvent(remainingSeats: 0), isSignedIn: false) == .full)
}

// MARK: - Libellés

@Test(arguments: [
    (EventRegistrationButton.signedOut, "Connecte-toi pour réserver"), (.bookable, "Réserver"),
    (.sending, "Réservation…"), (.registered, "Réservé"), (.full, "Complet"), (.started, "Déjà commencé"),
])
func registrationButtonTitle(state: EventRegistrationButton, title: String) {
    #expect(state.title == title)
}

@Test func onlyTheBookableButtonIsEnabled() {
    #expect(EventRegistrationButton.allCases.filter(\.isEnabled) == [.bookable])
}
