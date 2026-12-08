import Foundation
import Testing
@testable import EventsHub

/// Tokyo en 2031 : loin de la date et du fuseau de la machine.
private let tokyo: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Asia/Tokyo")!
    return calendar
}()

private func december(_ day: Int, hour: Int = 0, minute: Int = 0, year: Int = 2031) -> Date {
    tokyo.date(from: DateComponents(year: year, month: 12, day: day, hour: hour, minute: minute))!
}

/// Lundi 8 décembre 2031 à 18 h 30, heure de Tokyo, en français.
private let labels = HomeDayLabels(now: december(8, hour: 18, minute: 30), calendar: tokyo, locale: Locale(identifier: "fr_FR"))

private let musique = EventCategory(id: "c1", name: "Musique", slug: "musique")

// MARK: - Pastille horaire de la carte

@Test func timeBadgeShowsOnlyTheTimeForToday() {
    #expect(labels.timeBadge(for: december(8, hour: 9, minute: 36)) == "09:36")
    #expect(labels.timeBadge(for: december(8, hour: 23, minute: 59)) == "23:59")
}

@Test func timeBadgeAddsTheDateForAnotherDay() {
    #expect(labels.timeBadge(for: december(10, hour: 9, minute: 36)) == "10 déc. · 09:36")
    #expect(labels.timeBadge(for: december(7, hour: 20)) == "7 déc. · 20:00")
}

/// 16 h UTC le 8 : déjà le 9 à Tokyo, donc un autre jour que « aujourd'hui ».
@Test func timeBadgeUsesTheLocalDayNotTheUTCDay() throws {
    var utc = Calendar(identifier: .gregorian)
    utc.timeZone = try #require(TimeZone(identifier: "UTC"))
    let lateUTC = try #require(utc.date(from: DateComponents(year: 2031, month: 12, day: 8, hour: 16)))

    #expect(labels.timeBadge(for: lateUTC) == "9 déc. · 01:00")
}

// MARK: - Titre de section

@Test func sectionTitleIsTonightOnlyForExactlyToday() {
    #expect(labels.sectionTitle(for: EventFilters(from: december(8), to: december(8))) == "Ce soir")
    #expect(labels.sectionTitle(for: EventFilters(category: musique, from: december(8), to: december(8), city: "Lyon")) == "Ce soir")
}

@Test func sectionTitleNamesAnotherDay() {
    #expect(labels.sectionTitle(for: EventFilters(from: december(10), to: december(10))) == "Mercredi 10 décembre")
}

@Test func sectionTitleDescribesARange() {
    #expect(labels.sectionTitle(for: EventFilters(from: december(8), to: december(20))) == "Du 8 au 20 déc.")
    let november28 = tokyo.date(from: DateComponents(year: 2031, month: 11, day: 28))!
    #expect(labels.sectionTitle(for: EventFilters(from: november28, to: december(3))) == "Du 28 nov. au 3 déc.")
    #expect(labels.sectionTitle(for: EventFilters(from: december(8))) == "Dès le 8 déc.")
    #expect(labels.sectionTitle(for: EventFilters(to: december(20))) == "Jusqu'au 20 déc.")
}

@Test func sectionTitleWithoutDatesIsUpcoming() {
    #expect(labels.sectionTitle(for: EventFilters()) == "À venir")
    #expect(labels.sectionTitle(for: EventFilters(category: musique, city: "Lyon")) == "À venir")
}

// MARK: - Pastilles de filtres

@Test func chipsMergeAOneDayRangeAndItsRemovalClearsBothBounds() {
    let today = EventFilters(category: musique, from: december(8), to: december(8), city: "Lyon")
    #expect(labels.chips(for: today) == [
        FilterChip(id: "category", label: "Musique", remaining: EventFilters(from: december(8), to: december(8), city: "Lyon")),
        FilterChip(id: "day", label: "Aujourd'hui", remaining: EventFilters(category: musique, city: "Lyon")),
        FilterChip(id: "city", label: "Lyon", remaining: EventFilters(category: musique, from: december(8), to: december(8))),
    ])

    let otherDay = EventFilters(from: december(10), to: december(10))
    #expect(labels.chips(for: otherDay) == [FilterChip(id: "day", label: "10 déc.", remaining: EventFilters())])
}

@Test func chipsKeepOnePerBoundForARange() {
    let range = EventFilters(from: december(8), to: december(20))
    #expect(labels.chips(for: range) == [
        FilterChip(id: "from", label: "Dès le 8 déc.", remaining: EventFilters(to: december(20))),
        FilterChip(id: "to", label: "Jusqu'au 20 déc.", remaining: EventFilters(from: december(8))),
    ])
    #expect(labels.chips(for: EventFilters()).isEmpty)
}

// MARK: - Autre année

@Test func labelsNameTheYearWhenItIsNotTheCurrentOne() {
    let nextYear = december(10, hour: 9, minute: 36, year: 2032)
    let january3 = tokyo.date(from: DateComponents(year: 2032, month: 1, day: 3))!

    #expect(labels.timeBadge(for: nextYear) == "10 déc. 2032 · 09:36")
    #expect(labels.sectionTitle(for: EventFilters(from: nextYear, to: nextYear)) == "Vendredi 10 décembre 2032")
    #expect(labels.sectionTitle(for: EventFilters(from: december(28), to: january3)) == "Du 28 déc. au 3 janv. 2032")
    #expect(labels.sectionTitle(for: EventFilters(from: december(8, year: 2032), to: december(20, year: 2032))) == "Du 8 au 20 déc. 2032")
    #expect(labels.sectionTitle(for: EventFilters(from: december(8, year: 2030))) == "Dès le 8 déc. 2030")
    #expect(labels.chips(for: EventFilters(from: nextYear, to: nextYear)).map(\.label) == ["10 déc. 2032"])
    #expect(labels.chips(for: EventFilters(from: december(28), to: january3)).map(\.label) == ["Dès le 28 déc.", "Jusqu'au 3 janv. 2032"])
}
