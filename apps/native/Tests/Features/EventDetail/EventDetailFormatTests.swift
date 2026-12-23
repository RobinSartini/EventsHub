import Foundation
import Testing
@testable import EventsHub

/// Tokyo en 2031 : loin de la date et du fuseau de la machine.
private let tokyo: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Asia/Tokyo")!
    return calendar
}()

private let french = Locale(identifier: "fr_FR")

private func date(_ month: Int, _ day: Int, _ hour: Int, _ minute: Int = 0, year: Int = 2031) -> Date {
    tokyo.date(from: DateComponents(year: year, month: month, day: day, hour: hour, minute: minute))!
}

/// « Maintenant » = lundi 10 novembre 2031, heure de Tokyo.
private func dateLine(start: Date, end: Date?, locale: Locale = french) -> String {
    EventDetailFormat.dateLine(start: start, end: end, now: date(11, 10, 12), calendar: tokyo, locale: locale)
}

private func makeEvent(
    capacity: Int? = nil, status: EventStatus? = .published, priceCents: Int? = nil, remainingSeats: Int? = nil,
    isAccessible: Bool? = nil, isKidFriendly: Bool? = nil, latitude: Double? = nil, longitude: Double? = nil
) -> Event {
    Event(
        id: "e1", name: "Nuit Fluo", organizerId: "org_1", startDate: date(11, 29, 21), location: nil,
        capacity: capacity, status: status, priceCents: priceCents, remainingSeats: remainingSeats,
        isAccessible: isAccessible, isKidFriendly: isKidFriendly, latitude: latitude, longitude: longitude
    )
}

// MARK: - Ligne de date

@Test func dateLineShowsDayAndTimeRangeOnTheSameDay() {
    #expect(dateLine(start: date(11, 29, 18), end: date(11, 29, 23, 30)) == "Sam. 29 nov. · 18:00 – 23:30")
}

@Test func dateLineShowsOnlyTheStartWithoutEndDate() {
    #expect(dateLine(start: date(11, 29, 21), end: nil) == "Sam. 29 nov. · 21:00")
}

/// Une soirée qui finit le lendemain, avant l'heure à laquelle elle a commencé, garde la forme courte.
@Test func dateLineKeepsTheShortFormForAnOvernightEvent() {
    #expect(dateLine(start: date(11, 29, 21), end: date(11, 30, 3)) == "Sam. 29 nov. · 21:00 – 03:00")
}

@Test func dateLineShowsBothDatesWhenTheEventEndsAnotherDay() {
    #expect(dateLine(start: date(11, 29, 21), end: date(12, 2, 18)) == "Sam. 29 nov. · 21:00 – Mar. 2 déc. · 18:00")
    // Pile 24 h plus tard : les deux heures seraient identiques, il faut les deux dates.
    #expect(dateLine(start: date(11, 29, 21), end: date(11, 30, 21)) == "Sam. 29 nov. · 21:00 – Dim. 30 nov. · 21:00")
}

@Test func dateLineAddsTheYearOutsideTheCurrentYear() {
    #expect(dateLine(start: date(1, 3, 20, year: 2032), end: nil) == "Sam. 3 janv. 2032 · 20:00")
    #expect(dateLine(start: date(1, 3, 20, year: 2032), end: date(1, 3, 23, year: 2032)) == "Sam. 3 janv. 2032 · 20:00 – 23:00")
    #expect(
        dateLine(start: date(12, 30, 20), end: date(1, 2, 18, year: 2032)) == "Mar. 30 déc. · 20:00 – Ven. 2 janv. 2032 · 18:00"
    )
}

@Test func dateLineIgnoresAnEndDateThatIsNotAfterTheStart() {
    #expect(dateLine(start: date(11, 29, 21), end: date(11, 29, 20)) == "Sam. 29 nov. · 21:00")
    #expect(dateLine(start: date(11, 29, 21), end: date(11, 29, 21)) == "Sam. 29 nov. · 21:00")
}

/// Changements d'heure à Paris en 2031 : 30 mars (journée de 23 h) et 26 octobre (journée de 25 h).
/// La règle suit les heures affichées, pas la durée écoulée.
@Test func dateLineFollowsWallClockAcrossDaylightSavingChanges() throws {
    var paris = Calendar(identifier: .gregorian)
    paris.timeZone = try #require(TimeZone(identifier: "Europe/Paris"))
    func parisDate(_ month: Int, _ day: Int, _ hour: Int, _ minute: Int = 0) throws -> Date {
        try #require(paris.date(from: DateComponents(year: 2031, month: month, day: day, hour: hour, minute: minute)))
    }
    func line(_ start: Date, _ end: Date) throws -> String {
        try EventDetailFormat.dateLine(start: start, end: end, now: parisDate(1, 10, 12), calendar: paris, locale: french)
    }

    // 23 h écoulées mais la même heure le lendemain : les deux dates sont nécessaires.
    #expect(try line(parisDate(3, 29, 21), parisDate(3, 30, 21)) == "Sam. 29 mars · 21:00 – Dim. 30 mars · 21:00")
    // 24 h 30 écoulées mais fin le lendemain avant l'heure de début : forme courte.
    #expect(try line(parisDate(10, 25, 21), parisDate(10, 26, 20, 30)) == "Sam. 25 oct. · 21:00 – 20:30")
}

/// À Santiago le passage à l'heure d'été a lieu à minuit : ce jour-là commence à 1 h et dure 23 h.
@Test func dateLineShowsBothDatesWhenTheStartDayBeginsAtOneOClock() throws {
    var santiago = Calendar(identifier: .gregorian)
    let zone = try #require(TimeZone(identifier: "America/Santiago"))
    santiago.timeZone = zone
    let winter = try #require(santiago.date(from: DateComponents(year: 2031, month: 8, day: 1)))
    let jump = try #require(zone.nextDaylightSavingTimeTransition(after: winter))
    #expect(santiago.component(.hour, from: santiago.startOfDay(for: jump)) == 1)
    let start = try #require(santiago.date(bySettingHour: 10, minute: 0, second: 0, of: jump))
    let nextDay = try #require(santiago.date(byAdding: .day, value: 1, to: start))
    let end = try #require(santiago.date(bySettingHour: 18, minute: 0, second: 0, of: nextDay))

    let line = EventDetailFormat.dateLine(start: start, end: end, now: winter, calendar: santiago, locale: french)

    #expect(line.components(separatedBy: " · ").count == 3)
    #expect(line.hasSuffix("· 18:00"))
}

/// 16 h UTC le 28 : déjà le 29 à 1 h à Tokyo.
@Test func dateLineUsesTheCalendarTimeZoneNotUTC() throws {
    var utc = Calendar(identifier: .gregorian)
    utc.timeZone = try #require(TimeZone(identifier: "UTC"))
    let lateUTC = try #require(utc.date(from: DateComponents(year: 2031, month: 11, day: 28, hour: 16)))

    #expect(dateLine(start: lateUTC, end: nil) == "Sam. 29 nov. · 01:00")
}

@Test func dateLineFollowsTheLocale() {
    let line = dateLine(start: date(11, 29, 21), end: date(11, 30, 3), locale: Locale(identifier: "en_US"))
    #expect(line.replacingOccurrences(of: "\u{202F}", with: " ") == "Sat, Nov 29 · 9:00 PM – 3:00 AM")
}

// MARK: - Lieu et ligne « catégorie · lieu »

@Test(arguments: [
    ("Les Docks", "Valence", "Les Docks, Valence"),
    ("Les Docks", nil, "Les Docks"),
    (nil, "Valence", "Valence"),
    ("", "Valence", "Valence"),
    ("Valence", "Valence", "Valence"),
    (nil, nil, nil),
    ("", "", nil),
] as [(String?, String?, String?)])
func placeLineJoinsLocationAndCity(location: String?, city: String?, expected: String?) {
    #expect(EventDetailFormat.placeLine(location: location, city: city) == expected)
}

@Test(arguments: [
    ("Musique", "Les Docks", "Valence", "Musique · Les Docks, Valence"),
    ("Musique", "Les Docks", nil, "Musique · Les Docks"),
    ("Musique", nil, "Valence", "Musique · Valence"),
    ("Musique", nil, nil, "Musique"),
    (nil, "Les Docks", "Valence", "Les Docks, Valence"),
    (nil, "Les Docks", nil, "Les Docks"),
    (nil, nil, "Valence", "Valence"),
    ("", "Les Docks", "", "Les Docks"),
    (nil, nil, nil, nil),
    ("", "", "", nil),
] as [(String?, String?, String?, String?)])
func subtitleJoinsCategoryAndPlace(category: String?, location: String?, city: String?, expected: String?) {
    #expect(EventDetailFormat.subtitle(category: category, location: location, city: city) == expected)
}

// MARK: - Coordonnées

@Test func coordinateIsReadWhenLatitudeAndLongitudeAreValid() {
    #expect(makeEvent(latitude: 44.93, longitude: 4.89).coordinate == EventCoordinate(latitude: 44.93, longitude: 4.89))
    #expect(makeEvent(latitude: -90, longitude: 180).coordinate == EventCoordinate(latitude: -90, longitude: 180))
    #expect(makeEvent(latitude: 0, longitude: 4.89).coordinate == EventCoordinate(latitude: 0, longitude: 4.89))
}

@Test(arguments: [
    (nil, nil),
    (44.93, nil),
    (nil, 4.89),
    (0, 0),
    (90.1, 4.89),
    (-90.1, 4.89),
    (44.93, 180.1),
    (44.93, -180.1),
    (.nan, 4.89),
    (44.93, .nan),
    (.infinity, 4.89),
] as [(Double?, Double?)])
func coordinateIsAbsentWhenIncompleteOrInvalid(latitude: Double?, longitude: Double?) {
    #expect(makeEvent(latitude: latitude, longitude: longitude).coordinate == nil)
}

// MARK: - Hauteur de l'en-tête

@Test(arguments: [(1000, 380), (874, 380), (800, 360), (400, 180), (0, 0)] as [(CGFloat, CGFloat)])
func heroHeightIsCappedAndFollowsTheContainer(containerHeight: CGFloat, expected: CGFloat) {
    #expect(abs(EventDetailLayout.heroHeight(containerHeight: containerHeight) - expected) < 0.001)
}

// MARK: - Capacité et places restantes

@Test(arguments: [
    (nil, "Places illimitées"),
    (40, "40 places"),
    (1, "1 place"),
    (1250, "1\u{202F}250 places"),
] as [(Int?, String)])
func capacityLabelHandlesPluralUnlimitedAndGrouping(capacity: Int?, expected: String) {
    #expect(EventDetailFormat.capacity(capacity, locale: french) == expected)
}

@Test(arguments: [
    (18, 40, "Plus que 18 places"),
    (2, 40, "Plus que 2 places"),
    (1, 40, "Plus qu'1 place"),
    (1250, 2000, "Plus que 1\u{202F}250 places"),
    // Aucune place prise : « plus que » serait faux.
    (40, 40, "40 places disponibles"),
    (1, 1, "1 place disponible"),
    (2000, 2000, "2\u{202F}000 places disponibles"),
    (50, nil, "50 places disponibles"),
    (0, 40, "Complet"),
    (-3, 40, "Complet"),
    (nil, 40, nil),
    (nil, nil, nil),
] as [(Int?, Int?, String?)])
func remainingSeatsLabel(remainingSeats: Int?, capacity: Int?, expected: String?) {
    #expect(EventDetailFormat.remainingSeats(remainingSeats, capacity: capacity, locale: french) == expected)
}

@Test func seatCountsFollowTheLocaleGrouping() {
    let american = Locale(identifier: "en_US")
    #expect(EventDetailFormat.remainingSeats(1250, capacity: 2000, locale: american) == "Plus que 1,250 places")
    #expect(EventDetailFormat.capacity(1250, locale: american) == "1,250 places")
}

// MARK: - Barre du bas

@Test func bottomBarShowsPriceAndRemainingSeats() {
    let bar = EventDetailFormat.bottomBar(for: makeEvent(capacity: 40, priceCents: 1250, remainingSeats: 18), locale: french)
    #expect(bar == EventDetailBottomBar(price: "12,50\u{a0}€", status: "Plus que 18 places"))
}

@Test func bottomBarShowsOnlyWhatIsKnown() {
    #expect(
        EventDetailFormat.bottomBar(for: makeEvent(priceCents: 0), locale: french)
            == EventDetailBottomBar(price: "Gratuit", status: nil)
    )
    #expect(
        EventDetailFormat.bottomBar(for: makeEvent(capacity: 40, remainingSeats: 0), locale: french)
            == EventDetailBottomBar(price: nil, status: "Complet")
    )
    #expect(
        EventDetailFormat.bottomBar(for: makeEvent(capacity: 2000, remainingSeats: 2000), locale: french)
            == EventDetailBottomBar(price: nil, status: "2\u{202F}000 places disponibles")
    )
}

@Test func bottomBarIsHiddenWithoutPriceNorRemainingSeats() {
    #expect(EventDetailFormat.bottomBar(for: makeEvent(capacity: 40), locale: french) == nil)
}

@Test func bottomBarReplacesSeatsWithCancellationForACancelledEvent() {
    let cancelled = makeEvent(capacity: 40, status: .cancelled, priceCents: 1250, remainingSeats: 18)
    #expect(
        EventDetailFormat.bottomBar(for: cancelled, locale: french)
            == EventDetailBottomBar(price: "12,50\u{a0}€", status: "Événement annulé")
    )
    #expect(
        EventDetailFormat.bottomBar(for: makeEvent(status: .cancelled), locale: french)
            == EventDetailBottomBar(price: nil, status: "Événement annulé")
    )
}

// MARK: - Barre du bas avec le bouton « Réserver »

/// « Complet » est déjà écrit sur le bouton : le statut de gauche ne le répète pas, le prix reste.
@Test func bottomBarDropsTheStatusTheButtonAlreadySays() {
    let full = makeEvent(capacity: 40, priceCents: 1250, remainingSeats: 0)
    #expect(
        EventDetailFormat.bottomBar(for: full, registration: .full, locale: french)
            == EventDetailBottomBar(price: "12,50\u{a0}€", status: nil)
    )
    #expect(
        EventDetailFormat.bottomBar(for: makeEvent(capacity: 40, remainingSeats: 0), registration: .full, locale: french)
            == EventDetailBottomBar(price: nil, status: nil)
    )
}

/// Aucun autre état du bouton ne masque le statut, « Complet » compris quand le bouton dit autre chose.
@Test(arguments: [EventRegistrationButton.signedOut, .bookable, .sending, .registered])
func bottomBarKeepsTheStatusTheButtonDoesNotSay(registration: EventRegistrationButton) {
    let open = makeEvent(capacity: 40, priceCents: 1250, remainingSeats: 18)
    #expect(
        EventDetailFormat.bottomBar(for: open, registration: registration, locale: french)
            == EventDetailBottomBar(price: "12,50\u{a0}€", status: "Plus que 18 places")
    )
    let full = makeEvent(capacity: 40, remainingSeats: 0)
    #expect(
        EventDetailFormat.bottomBar(for: full, registration: registration, locale: french)
            == EventDetailBottomBar(price: nil, status: "Complet")
    )
}

/// Événement commencé : le serveur refuse les inscriptions, la barre n'annonce plus de places. Le prix reste.
@Test func bottomBarStopsAdvertisingSeatsOnceTheEventHasStarted() {
    let partlyTaken = makeEvent(capacity: 40, priceCents: 1250, remainingSeats: 18)
    let untouched = makeEvent(capacity: 40, remainingSeats: 40)
    let full = makeEvent(capacity: 40, priceCents: 0, remainingSeats: 0)
    #expect(
        EventDetailFormat.bottomBar(for: partlyTaken, registration: .started, locale: french)
            == EventDetailBottomBar(price: "12,50\u{a0}€", status: nil)
    )
    #expect(
        EventDetailFormat.bottomBar(for: untouched, registration: .started, locale: french)
            == EventDetailBottomBar(price: nil, status: nil)
    )
    #expect(
        EventDetailFormat.bottomBar(for: full, registration: .started, locale: french)
            == EventDetailBottomBar(price: "Gratuit", status: nil)
    )
    // Contrôle positif : le même événement, pas encore commencé, annonce ses places.
    #expect(
        EventDetailFormat.bottomBar(for: partlyTaken, registration: .bookable, locale: french)
            == EventDetailBottomBar(price: "12,50\u{a0}€", status: "Plus que 18 places")
    )
    #expect(
        EventDetailFormat.bottomBar(for: untouched, registration: .bookable, locale: french)
            == EventDetailBottomBar(price: nil, status: "40 places disponibles")
    )
}

@Test func bottomBarStaysVisibleForTheButtonWithoutPriceNorSeats() {
    #expect(
        EventDetailFormat.bottomBar(for: makeEvent(capacity: 40), registration: .bookable, locale: french)
            == EventDetailBottomBar(price: nil, status: nil)
    )
}

// MARK: - Bon à savoir

@Test func goodToKnowListsCapacityAccessibilityAndKids() {
    let event = makeEvent(capacity: 40, remainingSeats: 12, isAccessible: true, isKidFriendly: true)
    #expect(EventDetailFormat.goodToKnow(for: event, locale: french).map(\.text) == ["40 places", "Accès PMR", "Adapté aux enfants"])
}

@Test(arguments: [nil, false] as [Bool?])
func goodToKnowKeepsOnlyCapacityWhenFlagsAreFalseOrAbsent(flag: Bool?) {
    let event = makeEvent(capacity: 1, isAccessible: flag, isKidFriendly: flag)
    #expect(EventDetailFormat.goodToKnow(for: event, locale: french).map(\.text) == ["1 place"])
}

@Test func goodToKnowShowsUnlimitedCapacity() {
    #expect(EventDetailFormat.goodToKnow(for: makeEvent(isKidFriendly: true), locale: french).map(\.text) == ["Places illimitées", "Adapté aux enfants"])
}
