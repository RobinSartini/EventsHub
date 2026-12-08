import Foundation
import Testing
@testable import EventsHub

@Suite struct EventsQueryTests {
    @Test func emptyQueryHasNoItems() {
        #expect(EventsQuery().queryItems.isEmpty)
    }

    @Test(arguments: ["", "   ", "\n\t "])
    func blankKeywordIsOmitted(keyword: String) {
        #expect(EventsQuery(q: keyword).queryItems.isEmpty)
    }

    @Test func keywordIsTrimmed() {
        #expect(EventsQuery(q: "  soirée jazz \n").queryItems == [URLQueryItem(name: "q", value: "soirée jazz")])
    }

    @Test func keywordIsCappedToContractMaxLength() {
        let items = EventsQuery(q: String(repeating: "a", count: 150)).queryItems
        #expect(items == [URLQueryItem(name: "q", value: String(repeating: "a", count: 100))])
    }

    /// Le serveur compte en unités UTF-16 (Zod `.max(100)`) : un emoji en vaut deux.
    @Test func keywordCapCountsUTF16Units() {
        let items = EventsQuery(q: String(repeating: "🎉", count: 60)).queryItems
        #expect(items == [URLQueryItem(name: "q", value: String(repeating: "🎉", count: 50))])
    }

    @Test func keywordCapNeverSplitsACharacter() {
        let items = EventsQuery(q: String(repeating: "a", count: 99) + "👨‍👩‍👧 jazz").queryItems
        #expect(items == [URLQueryItem(name: "q", value: String(repeating: "a", count: 99))])
        #expect((items.first?.value ?? "").utf16.count <= 100)
    }

    // MARK: Filtres (US-06)

    private static let paris: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Europe/Paris")!
        return calendar
    }()

    private static func parisDate(month: Int = 1, day: Int, hour: Int = 0) -> Date {
        paris.date(from: DateComponents(year: 2027, month: month, day: day, hour: hour))!
    }

    @Test func categoryIsSentTrimmed() {
        #expect(EventsQuery(category: " musique ").queryItems == [URLQueryItem(name: "category", value: "musique")])
    }

    @Test func cityIsSentTrimmed() {
        #expect(EventsQuery(city: " Valence\n").queryItems == [URLQueryItem(name: "city", value: "Valence")])
    }

    @Test func blankOrMissingFiltersAreOmitted() {
        #expect(EventsQuery(category: "  ", city: "").queryItems.isEmpty)
        #expect(EventsQuery(q: "jazz", category: nil, from: nil, to: nil, city: nil).queryItems.map(\.name) == ["q"])
    }

    /// Contrat : date-heure RFC 3339 avec décalage, prise telle quelle ; sans décalage, 400.
    @Test func fromIsRFC3339WithTimeZoneOffset() {
        let query = EventsQuery(from: Self.parisDate(day: 10), timeZone: Self.paris.timeZone)
        #expect(query.queryItems == [URLQueryItem(name: "from", value: "2027-01-10T00:00:00.000+01:00")])
    }

    @Test func toIsRFC3339WithTimeZoneOffset() {
        let end = EventsQuery.endOfDay(Self.parisDate(day: 10), calendar: Self.paris)
        let query = EventsQuery(to: end, timeZone: Self.paris.timeZone)
        #expect(query.queryItems == [URLQueryItem(name: "to", value: "2027-01-10T23:59:59.999+01:00")])
    }

    @Test func utcOffsetIsWrittenAsZ() throws {
        let utc = try #require(TimeZone(identifier: "UTC"))
        let query = EventsQuery(from: Self.parisDate(day: 10), timeZone: utc)
        #expect(query.queryItems == [URLQueryItem(name: "from", value: "2027-01-09T23:00:00.000Z")])
    }

    @Test func negativeAndSummerOffsetsAreWritten() throws {
        let newYork = try #require(TimeZone(identifier: "America/New_York"))
        let winter = EventsQuery(from: Self.parisDate(day: 10), timeZone: newYork)
        #expect(winter.queryItems.first?.value == "2027-01-09T18:00:00.000-05:00")
        let summer = EventsQuery(from: Self.parisDate(month: 7, day: 10), timeZone: Self.paris.timeZone)
        #expect(summer.queryItems.first?.value == "2027-07-10T00:00:00.000+02:00")
    }

    @Test func startOfDayIsLocalMidnight() {
        #expect(EventsQuery.startOfDay(Self.parisDate(day: 10, hour: 15), calendar: Self.paris) == Self.parisDate(day: 10))
    }

    /// `to` est une borne haute incluse : la fin de journée reste avant minuit du lendemain.
    @Test func endOfDayIsLastMillisecondOfLocalDay() {
        let end = EventsQuery.endOfDay(Self.parisDate(day: 10, hour: 15), calendar: Self.paris)
        let nextMidnight = Self.parisDate(day: 11)
        #expect(end < nextMidnight)
        #expect(nextMidnight.timeIntervalSince(end) <= 0.001)
    }

    /// Jour de 23 h (passage à l'heure d'été, 28 mars 2027) : la fin reste dans la même journée.
    @Test func endOfDayFollowsDaylightSavingChange() {
        let end = EventsQuery.endOfDay(Self.parisDate(month: 3, day: 28, hour: 12), calendar: Self.paris)
        let query = EventsQuery(to: end, timeZone: Self.paris.timeZone)
        #expect(query.queryItems.first?.value == "2027-03-28T23:59:59.999+02:00")
    }

    /// À La Havane l'heure d'été commence à minuit : le 8 mars 2026 débute à 01:00 et dure 23 h.
    @Test func endOfDayStaysInTheDayWhenDaylightSavingStartsAtMidnight() throws {
        var havana = Calendar(identifier: .gregorian)
        havana.timeZone = try #require(TimeZone(identifier: "America/Havana"))
        let day = try #require(havana.date(from: DateComponents(year: 2026, month: 3, day: 8, hour: 12)))
        let query = EventsQuery(to: EventsQuery.endOfDay(day, calendar: havana), timeZone: havana.timeZone)
        #expect(query.queryItems.first?.value == "2026-03-08T23:59:59.999-04:00")
    }

    @Test func allFiltersCombineInContractOrder() {
        let query = EventsQuery(
            q: " jazz ", category: "musique", from: Self.parisDate(day: 10),
            to: EventsQuery.endOfDay(Self.parisDate(day: 12), calendar: Self.paris), city: "Valence",
            timeZone: Self.paris.timeZone
        )
        #expect(query.queryItems == [
            URLQueryItem(name: "q", value: "jazz"),
            URLQueryItem(name: "category", value: "musique"),
            URLQueryItem(name: "from", value: "2027-01-10T00:00:00.000+01:00"),
            URLQueryItem(name: "to", value: "2027-01-12T23:59:59.999+01:00"),
            URLQueryItem(name: "city", value: "Valence"),
        ])
    }
}
