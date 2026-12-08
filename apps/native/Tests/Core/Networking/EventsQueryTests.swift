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
}
